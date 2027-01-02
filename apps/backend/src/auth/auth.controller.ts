import {
  Controller,
  Delete,
  Post,
  Body,
  Get,
  UseGuards,
  Request,
  Param,
  Res,
  HttpCode,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import type { Response } from 'express';

import { AuthService } from './auth.service';

import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { ResendVerificationDto } from './dto/resend-verification.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { SupabaseLoginDto } from './dto/supabase-login.dto';

import { JwtAuthGuard } from './guards/jwt-auth.guard';
import {
  getClearedRefreshCookieOptions,
  getRefreshCookieOptions,
  readCookie,
  REFRESH_TOKEN_COOKIE,
} from './auth-cookie.util';

type RequestWithUser = {
  user: {
    userId: string;
  };
};

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  // =========================
  // REGISTER
  // =========================

  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  // =========================
  // VERIFY EMAIL
  // =========================

  @Get('verify-email/:token')
  verifyEmail(@Param('token') token: string) {
    return this.authService.verifyEmail(token);
  }

  // =========================
  // RESEND VERIFICATION
  // =========================

  @Post('resend-verification')
  resendVerification(@Body() dto: ResendVerificationDto) {
    return this.authService.resendVerification(dto.email);
  }

  @Post('forgot-password')
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto.email);
  }

  @Post('reset-password')
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }

  // =========================
  // LOGIN
  // =========================

  @Post('login')
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.login(dto);
    response.cookie(
      REFRESH_TOKEN_COOKIE,
      result.refreshToken,
      getRefreshCookieOptions(),
    );

    return {
      accessToken: result.accessToken,
      user: result.user,
    };
  }

  @Post('oauth/supabase')
  async loginWithSupabase(
    @Body() dto: SupabaseLoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.loginWithSupabase(dto.accessToken);
    response.cookie(
      REFRESH_TOKEN_COOKIE,
      result.refreshToken,
      getRefreshCookieOptions(),
    );

    return {
      accessToken: result.accessToken,
      user: result.user,
    };
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Request() request: { headers: { cookie?: string } },
    @Res({ passthrough: true }) response: Response,
  ) {
    const refreshToken = readCookie(
      request.headers.cookie,
      REFRESH_TOKEN_COOKIE,
    );

    try {
      const result = await this.authService.refresh(refreshToken);
      response.cookie(
        REFRESH_TOKEN_COOKIE,
        result.refreshToken,
        getRefreshCookieOptions(),
      );
      return { accessToken: result.accessToken };
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        response.clearCookie(
          REFRESH_TOKEN_COOKIE,
          getClearedRefreshCookieOptions(),
        );
      }
      throw error;
    }
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @Request() request: { headers: { cookie?: string } },
    @Res({ passthrough: true }) response: Response,
  ) {
    const refreshToken = readCookie(
      request.headers.cookie,
      REFRESH_TOKEN_COOKIE,
    );
    await this.authService.logout(refreshToken);
    response.clearCookie(
      REFRESH_TOKEN_COOKIE,
      getClearedRefreshCookieOptions(),
    );

    return { message: 'Logged out successfully.' };
  }

  @Delete('account')
  @UseGuards(JwtAuthGuard)
  async deleteAccount(
    @Request() req: RequestWithUser,
    @Body() body: { password?: unknown },
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.deleteAccount(
      req.user.userId,
      body?.password,
    );
    response.clearCookie(
      REFRESH_TOKEN_COOKIE,
      getClearedRefreshCookieOptions(),
    );
    return result;
  }

  // =========================
  // PROFILE
  // =========================

  @UseGuards(JwtAuthGuard)
  @Get('profile')
  profile(@Request() req: RequestWithUser) {
    return {
      message: 'Protected route works',

      user: req.user,
    };
  }
}
