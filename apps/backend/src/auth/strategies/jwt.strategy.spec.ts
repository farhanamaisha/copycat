import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtStrategy } from './jwt.strategy';
import { PrismaService } from '../../prisma/prisma.service';

describe('JwtStrategy session validation', () => {
  let strategy: JwtStrategy;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      session: {
        findFirst: jest.fn(),
      },
    };
    strategy = new JwtStrategy(
      prisma as PrismaService,
      { getOrThrow: () => 'test-secret' } as unknown as ConfigService,
    );
  });

  it('accepts a token only while its device session exists', async () => {
    prisma.session.findFirst.mockResolvedValue({ id: 'session-1' });

    await expect(
      strategy.validate({
        sub: 'user-1',
        email: 'cat@example.com',
        username: 'cat',
        sid: 'session-1',
      }),
    ).resolves.toEqual({
      userId: 'user-1',
      email: 'cat@example.com',
      username: 'cat',
      sessionId: 'session-1',
    });

    prisma.session.findFirst.mockResolvedValue(null);
    await expect(
      strategy.validate({
        sub: 'user-1',
        email: 'cat@example.com',
        username: 'cat',
        sid: 'session-1',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
