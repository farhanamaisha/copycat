import { NotFoundException } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { PrismaService } from '../prisma/prisma.service';

describe('NotificationsService deletion', () => {
  let service: NotificationsService;
  let prisma: {
    notification: {
      findFirst: jest.Mock;
      delete: jest.Mock;
      deleteMany: jest.Mock;
    };
  };

  beforeEach(() => {
    prisma = {
      notification: {
        findFirst: jest.fn(),
        delete: jest.fn().mockResolvedValue({}),
        deleteMany: jest.fn().mockResolvedValue({ count: 2 }),
      },
    };
    service = new NotificationsService(prisma as unknown as PrismaService);
  });

  it('deletes an individual notification only when it belongs to the user', async () => {
    prisma.notification.findFirst.mockResolvedValue({ id: 'notice-1' });

    await expect(
      service.deleteNotification('user-1', 'notice-1'),
    ).resolves.toEqual({ message: 'Notification deleted' });

    expect(prisma.notification.findFirst).toHaveBeenCalledWith({
      where: { id: 'notice-1', userId: 'user-1' },
    });
    expect(prisma.notification.delete).toHaveBeenCalledWith({
      where: { id: 'notice-1' },
    });
  });

  it('rejects deleting another user notification', async () => {
    prisma.notification.findFirst.mockResolvedValue(null);

    await expect(
      service.deleteNotification('user-1', 'notice-2'),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(prisma.notification.delete).not.toHaveBeenCalled();
  });

  it('clears only the authenticated user notifications', async () => {
    await expect(
      service.deleteAllNotifications('user-1'),
    ).resolves.toEqual({ deletedCount: 2 });

    expect(prisma.notification.deleteMany).toHaveBeenCalledWith({
      where: { userId: 'user-1' },
    });
  });
});
