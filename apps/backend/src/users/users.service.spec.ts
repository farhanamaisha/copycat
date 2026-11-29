import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { UsersService } from './users.service';

jest.mock('../prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

describe('UsersService avatar management', () => {
  const updatedUser = {
    id: 'user-1',
    username: 'maisha',
    email: 'maisha@example.test',
    displayName: 'Maisha',
    bio: null,
    avatarUrl: '/users/user-1/avatar?v=1',
    followers: [],
    following: [],
    clowderMembers: [],
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    isVerified: false,
    isPremium: false,
  };

  function createService() {
    const updateUser = jest.fn(
      (args: {
        where: { id: string };
        data: { avatarUrl?: string | null };
      }) => {
        void args;
        return Promise.resolve(updatedUser);
      },
    );
    const upsertAvatar = jest.fn(
      (args: {
        where: { userId: string };
        create: { userId: string; data: Uint8Array; mimeType: string };
        update: { data: Uint8Array; mimeType: string };
      }) => {
        void args;
        return Promise.resolve();
      },
    );
    const transaction = {
      userAvatar: {
        upsert: upsertAvatar,
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      user: {
        update: updateUser,
      },
    };
    const prisma = {
      $transaction: jest.fn(
        (operation: (client: typeof transaction) => Promise<unknown>) =>
          operation(transaction),
      ),
    };

    return {
      service: new UsersService(prisma as unknown as PrismaService),
      transaction,
    };
  }

  it('stores valid image bytes and returns the profile image URL', async () => {
    const { service, transaction } = createService();
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0x00]);

    const result = await service.uploadAvatar('user-1', jpeg, 'image/jpeg');

    expect(transaction.userAvatar.upsert).toHaveBeenCalledTimes(1);
    expect(
      transaction.userAvatar.upsert.mock.calls[0]?.[0].create,
    ).toMatchObject({
      userId: 'user-1',
      mimeType: 'image/jpeg',
    });
    expect(transaction.user.update).toHaveBeenCalledTimes(1);
    expect(transaction.user.update.mock.calls[0]?.[0].data.avatarUrl).toMatch(
      /^\/users\/user-1\/avatar\?v=/,
    );
    expect(result.avatarUrl).toBe(updatedUser.avatarUrl);
  });

  it('rejects invalid image content before writing it', async () => {
    const { service, transaction } = createService();

    await expect(
      service.uploadAvatar('user-1', Buffer.from('not an image'), 'image/jpeg'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(transaction.userAvatar.upsert).not.toHaveBeenCalled();
  });

  it('removes the stored image and clears the profile URL', async () => {
    const { service, transaction } = createService();

    await service.removeAvatar('user-1');

    expect(transaction.userAvatar.deleteMany).toHaveBeenCalledWith({
      where: { userId: 'user-1' },
    });
    expect(transaction.user.update).toHaveBeenCalledTimes(1);
    expect(
      transaction.user.update.mock.calls[0]?.[0].data.avatarUrl,
    ).toBeNull();
  });
});
