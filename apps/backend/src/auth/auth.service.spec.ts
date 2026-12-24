import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { AuthService } from './auth.service';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';

jest.mock('bcrypt', () => ({
  compare: jest.fn(),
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
        delete: deleteUser,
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
    };

    const jwt = {
      sign: jest.fn((payload: { sid: string }) => `access-${payload.sid}`),
    };
    (bcrypt.compare as jest.Mock).mockResolvedValue(true);
    service = new AuthService(
      prisma as PrismaService,
      jwt as unknown as JwtService,
      {} as MailService,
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
