import {
  Injectable,
  BadRequestException,
  UnauthorizedException,
  ServiceUnavailableException,
  ConflictException,
  Logger,
} from '@nestjs/common';

import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';

import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';

import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { REFRESH_TOKEN_TTL_MS } from './auth-cookie.util';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private mailService: MailService,
  ) {}

  // =====================================
  // REGISTER
  // =====================================

  async register(dto: RegisterDto) {
    /*
      1. Check verified email
    */

    const existingUserByEmail = await this.prisma.user.findUnique({
      where: {
        email: dto.email,
      },
    });

    if (existingUserByEmail) {
      throw new ConflictException('An account with this email already exists.');
    }

    /*
      2. Check verified username
    */

    const existingUsername = await this.prisma.user.findUnique({
      where: {
        username: dto.username,
      },
    });

    if (existingUsername) {
      throw new ConflictException('Username already taken.');
    }

    /*
      3. Check pending registration
    */

    const pendingUser = await this.prisma.pendingUser.findUnique({
      where: {
        email: dto.email,
      },
    });

    const token = this.generateVerificationToken();

    const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24);

    /*
      Existing pending account
      --------------------------------
      regenerate verification
    */

    if (pendingUser) {
      const updatedPending = await this.prisma.pendingUser.update({
        where: {
          id: pendingUser.id,
        },

        data: {
          username: dto.username,

          token,

          expiresAt,
        },
      });

      try {
        await this.mailService.sendVerificationEmail(
          updatedPending.email,
          updatedPending.token,
        );
      } catch (error) {
        console.error('EMAIL SEND ERROR:', error);

        throw new ServiceUnavailableException(
          'Your registration was created but verification email could not be sent.',
        );
      }

      return {
        message: 'A verification email has been sent. Please check your inbox.',
      };
    }

    /*
      New registration
    */

    const hashedPassword = await bcrypt.hash(dto.password, 10);

    const pending = await this.prisma.pendingUser.create({
      data: {
        username: dto.username,

        email: dto.email,

        password: hashedPassword,

        token,

        expiresAt,
      },
    });

    try {
      await this.mailService.sendVerificationEmail(
        pending.email,
        pending.token,
      );
    } catch (error) {
      this.logger.error('Verification email failed', error);

      throw new ServiceUnavailableException(
        'Your registration was created but verification email could not be sent. Please try again later.',
      );
    }

    return {
      message: 'A verification email has been sent. Please check your inbox.',
    };
  }

  // =====================================
  // VERIFY EMAIL
  // =====================================

  async verifyEmail(token: string) {
    const pending = await this.prisma.pendingUser.findUnique({
      where: {
        token,
      },
    });

    if (!pending) {
      throw new BadRequestException('Invalid verification token.');
    }

    if (pending.expiresAt < new Date()) {
      throw new BadRequestException(
        'Verification token expired. Please request a new verification email.',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: {
          username: pending.username,

          email: pending.email,

          password: pending.password,

          emailVerified: true,
          isVerified: false,
        },
      });

      // Create default Clone for the user
      await tx.clone.create({
        data: {
          userId: newUser.id,
          name: pending.username + "'s Clone",
          traits: {
            create: [
              { name: 'Humor', value: 50 },
              { name: 'Empathy', value: 50 },
              { name: 'Creativity', value: 50 },
              { name: 'Logic', value: 50 },
              { name: 'Curiosity', value: 50 },
            ],
          },
        },
      });

      await tx.pendingUser.delete({
        where: {
          id: pending.id,
        },
      });
    });

    return {
      message: 'Email verified. Account created successfully.',
    };
  }

  // =====================================
  // RESEND VERIFICATION
  // =====================================

  async resendVerification(email: string) {
    const pending = await this.prisma.pendingUser.findUnique({
      where: {
        email,
      },
    });

    if (!pending) {
      return {
        message:
          'If an account is waiting for verification, a new email has been sent.',
      };
    }

    const token = this.generateVerificationToken();

    const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24);

    const updated = await this.prisma.pendingUser.update({
      where: {
        id: pending.id,
      },

      data: {
        token,

        expiresAt,
      },
    });

    try {
      await this.mailService.sendVerificationEmail(
        updated.email,
        updated.token,
      );
    } catch (error) {
      this.logger.error('Verification resend failed', error);

      throw new ServiceUnavailableException(
        'Unable to send verification email. Please try again later.',
      );
    }

    return {
      message: 'A verification email has been sent. Please check your inbox.',
    };
  }

  // =====================================
  // LOGIN
  // =====================================

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: {
        email: dto.email,
      },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const match = await bcrypt.compare(dto.password, user.password);

    if (!match) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const now = new Date();
    await this.prisma.session.deleteMany({
      where: {
        userId: user.id,
        expiresAt: { lte: now },
      },
    });

    const refreshToken = crypto.randomBytes(32).toString('base64url');
    const session = await this.prisma.session.create({
      data: {
        userId: user.id,
        refreshToken: this.hashRefreshToken(refreshToken),
        expiresAt: new Date(now.getTime() + REFRESH_TOKEN_TTL_MS),
      },
    });

    return {
      accessToken: this.createAccessToken(user, session.id),
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        displayName: user.displayName || user.username,
        avatarUrl: user.avatarUrl || null,
      },
    };
  }

  async refresh(refreshToken: string | undefined) {
    if (!refreshToken) {
      throw new UnauthorizedException('Refresh session is missing or expired.');
    }

    const now = new Date();
    const tokenHash = this.hashRefreshToken(refreshToken);
    const session = await this.prisma.session.findUnique({
      where: { refreshToken: tokenHash },
      include: { user: true },
    });

    if (!session || session.expiresAt <= now) {
      throw new UnauthorizedException('Refresh session is missing or expired.');
    }

    const updated = await this.prisma.session.updateMany({
      where: {
        id: session.id,
        refreshToken: tokenHash,
        expiresAt: { gt: now },
      },
      data: {
        expiresAt: new Date(now.getTime() + REFRESH_TOKEN_TTL_MS),
      },
    });

    if (updated.count !== 1) {
      throw new UnauthorizedException('Refresh session is missing or expired.');
    }

    return {
      accessToken: this.createAccessToken(session.user, session.id),
      refreshToken,
    };
  }

  async logout(refreshToken: string | undefined) {
    if (!refreshToken) return;

    await this.prisma.session.deleteMany({
      where: { refreshToken: this.hashRefreshToken(refreshToken) },
    });
  }

  async deleteAccount(userId: string, password: unknown) {
    if (typeof password !== 'string' || password.length === 0) {
      throw new BadRequestException('Enter your password to confirm deletion.');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, password: true },
    });

    if (!user || !(await bcrypt.compare(password, user.password))) {
      throw new UnauthorizedException('Password is incorrect.');
    }

    await this.prisma.user.delete({ where: { id: userId } });
    return { message: 'Your account has been deleted.' };
  }

  // =====================================
  // TOKEN GENERATOR
  // =====================================

  private generateVerificationToken() {
    return crypto.randomBytes(32).toString('hex');
  }

  // =====================================
  // JWT
  // =====================================

  private hashRefreshToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  private createAccessToken(
    user: {
      id: string;
      email: string;
      username: string;
    },
    sessionId: string,
  ): string {
    return this.jwtService.sign({
      sub: user.id,
      email: user.email,
      username: user.username,
      sid: sessionId,
    });
  }
}
