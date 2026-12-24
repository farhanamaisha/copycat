import { NotFoundException } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { PrismaService } from '../prisma/prisma.service';

describe('NotificationsService deletion', () => {
  let service: NotificationsService;
  let prisma: {
    notification: {
      findFirst: jest.Mock;
      findMany: jest.Mock;
      count: jest.Mock;
      delete: jest.Mock;
      deleteMany: jest.Mock;
    };
  };

  beforeEach(() => {
    prisma = {
      notification: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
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

  it('returns a small newest-first page and cursor instead of the full history', async () => {
    const rows = Array.from({ length: 31 }, (_, index) => ({
      id: `notification-${index}`,
      type: 'MESSAGE',
      title: 'New message',
      message: 'A new message arrived.',
      isRead: false,
      actorId: 'actor-1',
      referenceId: null,
      createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, 31 - index)),
      actor: null,
    }));
    prisma.notification.findMany.mockResolvedValue(rows);
    prisma.notification.count.mockResolvedValue(31);

    const page = await service.getNotifications('user-1');

    expect(page.notifications).toHaveLength(30);
    expect(page.unreadCount).toBe(31);
    expect(page.nextCursor).toEqual({
      id: 'notification-29',
      createdAt: rows[29].createdAt.toISOString(),
    });
    expect(prisma.notification.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 31,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        where: { userId: 'user-1' },
      }),
    );
  });

  it('rejects an incomplete notification cursor', async () => {
    await expect(
      service.getNotifications('user-1', false, '2026-01-01T00:00:00.000Z'),
    ).rejects.toThrow('Invalid notification cursor.');

    expect(prisma.notification.findMany).not.toHaveBeenCalled();
  });
});
