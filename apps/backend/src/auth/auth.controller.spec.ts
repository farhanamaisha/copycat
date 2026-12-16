import { UnauthorizedException } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { Response } from 'express';

describe('AuthController session cookies', () => {
  let controller: AuthController;
  let authService: any;
  let response: {
    cookie: jest.Mock;
    clearCookie: jest.Mock;
  };
  let previousSameSite: string | undefined;

  beforeEach(() => {
    previousSameSite = process.env.AUTH_COOKIE_SAME_SITE;
    process.env.AUTH_COOKIE_SAME_SITE = 'none';
    authService = {
      login: jest.fn(),
      refresh: jest.fn(),
      logout: jest.fn(),
    };
    response = {
      cookie: jest.fn(),
      clearCookie: jest.fn(),
    };
    controller = new AuthController(authService as AuthService);
  });

  afterEach(() => {
    if (previousSameSite === undefined) {
      delete process.env.AUTH_COOKIE_SAME_SITE;
    } else {
      process.env.AUTH_COOKIE_SAME_SITE = previousSameSite;
    }
  });

  it('sets the refresh token as a secure HttpOnly cookie without returning it', async () => {
    authService.login.mockResolvedValue({
      accessToken: 'short-lived-access-token',
      refreshToken: 'opaque-refresh-token',
      user: { id: 'user-1', username: 'cat' },
    });

    const result = await controller.login(
      { email: 'cat@example.com', password: 'password' },
      response as unknown as Response,
    );

    expect(result).toEqual({
      accessToken: 'short-lived-access-token',
      user: { id: 'user-1', username: 'cat' },
    });
    expect(response.cookie).toHaveBeenCalledWith(
      'refreshToken',
      'opaque-refresh-token',
      expect.objectContaining({
        httpOnly: true,
        secure: true,
        sameSite: 'none',
        path: '/auth',
      }),
    );
    expect(JSON.stringify(result)).not.toContain('opaque-refresh-token');
  });

  it('clears an invalid refresh cookie and revokes only the supplied session on logout', async () => {
    authService.refresh.mockRejectedValue(new UnauthorizedException());

    await expect(
      controller.refresh(
        { headers: { cookie: 'refreshToken=expired-token' } },
        response as unknown as Response,
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(response.clearCookie).toHaveBeenCalledWith(
      'refreshToken',
      expect.objectContaining({ httpOnly: true, path: '/auth' }),
    );

    await controller.logout(
      { headers: { cookie: 'refreshToken=current-device-token' } },
      response as unknown as Response,
    );
    expect(authService.logout).toHaveBeenCalledWith('current-device-token');
  });
});
