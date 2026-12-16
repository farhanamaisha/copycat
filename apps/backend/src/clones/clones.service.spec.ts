import { NotFoundException } from '@nestjs/common';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { ClonesService } from './clones.service';

describe('ClonesService presence', () => {
  type PresenceUpdateArgs = {
    where: { userId: string };
    data: { isOnline: boolean; lastActive: Date };
  };

  let service: ClonesService;
  let prisma: {
    clone: {
      findUnique: jest.Mock;
      updateMany: jest.Mock<Promise<{ count: number }>, [PresenceUpdateArgs]>;
    };
  };

  const cloneRecord = (overrides: Record<string, unknown> = {}) => ({
    id: 'clone-1',
    userId: 'user-1',
    name: 'Kit',
    isOnline: true,
    lastActive: new Date(),
    traits: [],
    ...overrides,
  });

  beforeEach(() => {
    prisma = {
      clone: {
        findUnique: jest.fn(),
        updateMany: jest.fn<
          Promise<{ count: number }>,
          [PresenceUpdateArgs]
        >(),
      },
    };
    service = new ClonesService(
      prisma as unknown as PrismaService,
      {} as NotificationsService,
    );
  });

  it('treats a recent heartbeat as online and an expired one as offline', async () => {
    prisma.clone.findUnique
      .mockResolvedValueOnce(
        cloneRecord({ lastActive: new Date(Date.now() - 30_000) }),
      )
      .mockResolvedValueOnce(
        cloneRecord({ lastActive: new Date(Date.now() - 120_000) }),
      );

    await expect(service.getCloneByUserId('user-1')).resolves.toMatchObject({
      isOnline: true,
    });
    await expect(service.getCloneByUserId('user-1')).resolves.toMatchObject({
      isOnline: false,
    });
  });

  it('reports the authenticated owner Clone as online', async () => {
    prisma.clone.findUnique.mockResolvedValue(
      cloneRecord({ isOnline: false, lastActive: null }),
    );

    await expect(service.getClone('user-1')).resolves.toMatchObject({
      isOnline: true,
    });
  });

  it('records a presence heartbeat for the authenticated owner', async () => {
    prisma.clone.updateMany.mockResolvedValue({ count: 1 });

    const result = await service.updatePresence('user-1');

    const updateArgs = prisma.clone.updateMany.mock.calls[0][0];
    expect(updateArgs.where).toEqual({ userId: 'user-1' });
    expect(updateArgs.data.isOnline).toBe(true);
    expect(updateArgs.data.lastActive).toBeInstanceOf(Date);
    expect(result.isOnline).toBe(true);
    expect(result.lastActive).toBeInstanceOf(Date);
  });

  it('reports a missing Clone when presence cannot be updated', async () => {
    prisma.clone.updateMany.mockResolvedValue({ count: 0 });

    await expect(service.updatePresence('missing-user')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
