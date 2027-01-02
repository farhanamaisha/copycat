import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { AuthService } from './auth.service';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';

jest.mock('bcrypt', () => ({
  compare: jest.fn(),
  hash: jest.fn(),
}));

describe('AuthService sessions', () => {
  let service: AuthService;
  let prisma: any;
  let sessions: Array<{
    id: string;
    userId: string;
    refreshToken: string;
    expiresAt: Date;
  }>;
  let deleteUser: jest.Mock;
  let resetToken: {
    id: string;
    userId: string;
    token: string;
    expiresAt: Date;
  } | null;
  let sendPasswordResetEmail: jest.Mock;
  const user = {
    id: 'user-1',
    email: 'cat@example.com',
    username: 'cat',
    password: 'hashed-password',
    displayName: null,
    avatarUrl: null,
  };

  function hashToken(token: string) {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  beforeEach(() => {
    sessions = [];
    deleteUser = jest.fn().mockResolvedValue(user);
    prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue(user),
        create: jest.fn().mockResolvedValue(user),
        update: jest.fn().mockResolvedValue(user),
        delete: deleteUser,
      },
      passwordResetToken: {
        findUnique: jest.fn().mockImplementation(() => resetToken),
        create: jest.fn(),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      pendingUser: {
        deleteMany: jest.fn(),
      },
      session: {
        create: jest.fn().mockImplementation(({ data }) => {
          const session = {
            id: `session-${sessions.length + 1}`,
            ...data,
          };
          sessions.push(session);
          return Promise.resolve(session);
        }),
        deleteMany: jest.fn().mockImplementation(({ where }) => {
          if (where.refreshToken) {
            const index = sessions.findIndex(
              (session) => session.refreshToken === where.refreshToken,
            );
            if (index >= 0) sessions.splice(index, 1);
            return Promise.resolve({ count: index >= 0 ? 1 : 0 });
          }
          return Promise.resolve({ count: 0 });
        }),
        findUnique: jest.fn().mockImplementation(({ where, include }) => {
          const session = sessions.find(
            (item) => item.refreshToken === where.refreshToken,
          );
          if (!session) return Promise.resolve(null);
          return Promise.resolve({
            ...session,
            ...(include?.user ? { user } : {}),
          });
        }),
        updateMany: jest.fn().mockImplementation(({ where, data }) => {
          const session = sessions.find(
            (item) =>
              item.id === where.id &&
              item.refreshToken === where.refreshToken &&
              item.expiresAt > where.expiresAt.gt,
          );
          if (!session) return Promise.resolve({ count: 0 });
          Object.assign(session, data);
          return Promise.resolve({ count: 1 });
        }),
      },
      $transaction: jest.fn((callback) => callback(prisma)),
    };

    const jwt = {
      sign: jest.fn((payload: { sid: string }) => `access-${payload.sid}`),
    };
    (bcrypt.compare as jest.Mock).mockResolvedValue(true);
    (bcrypt.hash as jest.Mock).mockResolvedValue('hashed-new-password');
    resetToken = null;
    sendPasswordResetEmail = jest.fn().mockResolvedValue(undefined);
    service = new AuthService(
      prisma as PrismaService,
      jwt as unknown as JwtService,
      { sendPasswordResetEmail } as unknown as MailService,
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('creates a persistent session but stores only a hash of the refresh token', async () => {
    const result = await service.login({
      email: user.email,
      password: 'password',
    });

    expect(result.refreshToken).toBeTruthy();
    expect(sessions).toHaveLength(1);
    expect(sessions[0].refreshToken).toBe(hashToken(result.refreshToken));
    expect(sessions[0].refreshToken).not.toBe(result.refreshToken);
    expect(sessions[0].expiresAt.getTime()).toBeGreaterThan(Date.now());
    expect(result.accessToken).toBe('access-session-1');
  });

  it('renews an access token and extends the same session', async () => {
    const login = await service.login({
      email: user.email,
      password: 'password',
    });
    const originalExpiry = sessions[0].expiresAt;

    const refreshed = await service.refresh(login.refreshToken);

    expect(refreshed.accessToken).toBe('access-session-1');
    expect(refreshed.refreshToken).toBe(login.refreshToken);
    expect(sessions).toHaveLength(1);
    expect(sessions[0].expiresAt.getTime()).toBeGreaterThanOrEqual(
      originalExpiry.getTime(),
    );
  });

  it('revokes only the logging-out device session', async () => {
    const firstDevice = await service.login({
      email: user.email,
      password: 'password',
    });
    const secondDevice = await service.login({
      email: user.email,
      password: 'password',
    });

    await service.logout(firstDevice.refreshToken);

    await expect(service.refresh(firstDevice.refreshToken)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(service.refresh(secondDevice.refreshToken)).resolves.toMatchObject({
      accessToken: 'access-session-2',
    });
    expect(sessions).toHaveLength(1);
    expect(sessions[0].id).toBe('session-2');
  });

  it('rejects an expired refresh session', async () => {
    const login = await service.login({
      email: user.email,
      password: 'password',
    });
    sessions[0].expiresAt = new Date(Date.now() - 1);

    await expect(service.refresh(login.refreshToken)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('creates a short-lived reset token and sends a reset email', async () => {
    await expect(service.forgotPassword(user.email)).resolves.toEqual({
      message:
        'If an account exists for that email, a password reset link has been sent.',
    });

    expect(prisma.passwordResetToken.deleteMany).toHaveBeenCalledWith({
      where: { userId: user.id },
    });
    expect(prisma.passwordResetToken.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: user.id,
        token: expect.any(String),
        expiresAt: expect.any(Date),
      }),
    });
    const sentToken = sendPasswordResetEmail.mock.calls[0][1] as string;
    expect(sentToken).toBe(
      prisma.passwordResetToken.create.mock.calls[0][0].data.token,
    );
  });

  it('does not disclose or email reset links for unknown accounts', async () => {
    prisma.user.findUnique.mockResolvedValueOnce(null);

    await expect(
      service.forgotPassword('unknown@example.com'),
    ).resolves.toEqual({
      message:
        'If an account exists for that email, a password reset link has been sent.',
    });
    expect(sendPasswordResetEmail).not.toHaveBeenCalled();
  });

  it('changes the password, consumes reset tokens, and revokes sessions', async () => {
    resetToken = {
      id: 'reset-token-1',
      userId: user.id,
      token: 'valid-reset-token',
      expiresAt: new Date(Date.now() + 60_000),
    };

    await expect(
      service.resetPassword({
        token: resetToken.token,
        password: 'a-new-password',
      }),
    ).resolves.toEqual({
      message: 'Your password has been reset. You can now sign in.',
    });

    expect(bcrypt.hash).toHaveBeenCalledWith('a-new-password', 10);
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: user.id },
      data: { password: 'hashed-new-password' },
    });
    expect(prisma.passwordResetToken.deleteMany).toHaveBeenCalledWith({
      where: {
        id: resetToken.id,
        expiresAt: { gt: expect.any(Date) },
      },
    });
    expect(prisma.passwordResetToken.deleteMany).toHaveBeenCalledWith({
      where: { userId: user.id },
    });
    expect(prisma.session.deleteMany).toHaveBeenCalledWith({
      where: { userId: user.id },
    });
  });

  it('verifies a Supabase social identity and creates an app session', async () => {
    const previousUrl = process.env.SUPABASE_URL;
    const previousKey = process.env.SUPABASE_PUBLISHABLE_KEY;
    process.env.SUPABASE_URL = 'https://auth.example.test';
    process.env.SUPABASE_PUBLISHABLE_KEY = 'test-publishable-key';
    prisma.user.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    jest.spyOn(global, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          email: user.email,
          email_confirmed_at: new Date().toISOString(),
          app_metadata: { provider: 'google' },
          user_metadata: {
            user_name: 'cosmic_cat',
            full_name: 'Cosmic Cat',
          },
        }),
        { status: 200 },
      ),
    );

    try {
      await expect(
        service.loginWithSupabase('verified-provider-access-token'),
      ).resolves.toMatchObject({
        accessToken: 'access-session-1',
        user: { email: user.email },
      });
    } finally {
      if (previousUrl === undefined) delete process.env.SUPABASE_URL;
      else process.env.SUPABASE_URL = previousUrl;
      if (previousKey === undefined) {
        delete process.env.SUPABASE_PUBLISHABLE_KEY;
      } else {
        process.env.SUPABASE_PUBLISHABLE_KEY = previousKey;
      }
    }

    expect(prisma.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email: user.email,
          username: 'cosmic_cat',
          emailVerified: true,
        }),
      }),
    );
    expect(prisma.pendingUser.deleteMany).toHaveBeenCalledWith({
      where: { email: user.email },
    });
    expect(sessions).toHaveLength(1);
  });

  it('deletes the authenticated account only after password reauthentication', async () => {
    await expect(service.deleteAccount(user.id, 'password')).resolves.toEqual({
      message: 'Your account has been deleted.',
    });

    expect(deleteUser).toHaveBeenCalledWith({
      where: { id: user.id },
    });
  });

  it('rejects account deletion with an incorrect password', async () => {
    (bcrypt.compare as jest.Mock).mockResolvedValueOnce(false);

    await expect(
      service.deleteAccount(user.id, 'wrong-password'),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(deleteUser).not.toHaveBeenCalled();
  });
});
