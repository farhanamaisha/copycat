import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import webpush from 'web-push';

const NOTIFICATION_PAGE_SIZE = 30;

function getWebPushStatusCode(error: unknown): number | undefined {
  if (
    typeof error === 'object' &&
    error !== null &&
    'statusCode' in error &&
    typeof error.statusCode === 'number'
  ) {
    return error.statusCode;
  }
}

function getPrismaErrorCode(error: unknown): string | undefined {
  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof error.code === 'string'
  ) {
    return error.code;
  }
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private readonly pushConfigured: boolean;

  constructor(private readonly prisma: PrismaService) {
    const publicKey = process.env.VAPID_PUBLIC_KEY;
    const privateKey = process.env.VAPID_PRIVATE_KEY;

    this.pushConfigured = Boolean(publicKey && privateKey);

    if (publicKey && privateKey) {
      webpush.setVapidDetails(
        process.env.VAPID_SUBJECT || 'mailto:admin@copycatapp.me',
        publicKey,
        privateKey,
      );
    }
  }

  // Create a notification
  async createNotification(data: {
    userId: string;
    actorId?: string;
    type:
      | 'LIKE'
      | 'COMMENT'
      | 'FOLLOW'
      | 'MESSAGE'
      | 'CLONE_UPDATE'
      | 'TRAINING_COMPLETE'
      | 'SYSTEM';
    title: string;
    message: string;
    push?: { title: string; body: string; url: string };
    postId?: string;
    commentId?: string;
    referenceId?: string;
    dedupeKey?: string;
  }) {
    // Do not notify a user about their own action
    if (data.actorId && data.userId === data.actorId) {
      return null;
    }

    const include = {
      actor: {
        select: {
          id: true,
          username: true,
          displayName: true,
          avatarUrl: true,
        },
      },
    } as const;

    if (data.dedupeKey) {
      const existing = await this.prisma.notification.findUnique({
        where: { dedupeKey: data.dedupeKey },
        include,
      });

      if (existing) return existing;
    }

    let notification;
    try {
      notification = await this.prisma.notification.create({
        data: {
          userId: data.userId,
          actorId: data.actorId,
          type: data.type,
          title: data.title,
          message: data.message,
          postId: data.postId,
          commentId: data.commentId,
          referenceId: data.referenceId,
          dedupeKey: data.dedupeKey,
        },
        include,
      });
    } catch (error) {
      if (!data.dedupeKey || getPrismaErrorCode(error) !== 'P2002') {
        throw error;
      }

      const existing = await this.prisma.notification.findUnique({
        where: { dedupeKey: data.dedupeKey },
        include,
      });

      if (!existing) throw error;
      return existing;
    }

    void this.sendPushNotification(
      data.userId,
      data.push ?? {
        title: data.title,
        body: data.message,
        url: '/notifications',
      },
    );

    return notification;
  }

  async savePushSubscription(
    userId: string,
    subscription: {
      endpoint: string;
      keys: { p256dh: string; auth: string };
    },
  ) {
    if (!this.pushConfigured) {
      throw new ServiceUnavailableException(
        'Web push is not configured on this server.',
      );
    }

    const existing = await this.prisma.pushSubscription.findUnique({
      where: { endpoint: subscription.endpoint },
      select: { userId: true },
    });

    if (existing && existing.userId !== userId) {
      throw new ConflictException(
        'This push subscription belongs to another account.',
      );
    }

    if (existing) {
      return this.prisma.pushSubscription.update({
        where: { endpoint: subscription.endpoint },
        data: {
          p256dh: subscription.keys.p256dh,
          auth: subscription.keys.auth,
        },
        select: { id: true },
      });
    }

    return this.prisma.pushSubscription.create({
      data: {
        userId,
        endpoint: subscription.endpoint,
        p256dh: subscription.keys.p256dh,
        auth: subscription.keys.auth,
      },
      select: { id: true },
    });
  }

  async removePushSubscription(userId: string, endpoint: string) {
    await this.prisma.pushSubscription.deleteMany({
      where: { userId, endpoint },
    });

    return { success: true };
  }

  private async sendPushNotification(
    userId: string,
    payload: { title: string; body: string; url: string },
  ) {
    if (!this.pushConfigured) return;

    try {
      const subscriptions = await this.prisma.pushSubscription.findMany({
        where: { userId },
      });

      await Promise.all(
        subscriptions.map(async (subscription) => {
          try {
            await webpush.sendNotification(
              {
                endpoint: subscription.endpoint,
                keys: {
                  p256dh: subscription.p256dh,
                  auth: subscription.auth,
                },
              },
              JSON.stringify(payload),
            );
          } catch (error) {
            const statusCode = getWebPushStatusCode(error);

            if (statusCode === 404 || statusCode === 410) {
              await this.prisma.pushSubscription.delete({
                where: { id: subscription.id },
              });
              return;
            }

            this.logger.error(
              `Failed to send push notification to subscription ${subscription.id}`,
              error instanceof Error ? error.stack : String(error),
            );
          }
        }),
      );
    } catch (error) {
      this.logger.error(
        `Failed to load push subscriptions for user ${userId}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  // Get current user's notifications
  async getNotifications(
    userId: string,
    unreadOnly = false,
    beforeCreatedAt?: string,
    beforeId?: string,
  ) {
    const hasCursor = Boolean(beforeCreatedAt || beforeId);
    if (hasCursor && (!beforeCreatedAt || !beforeId)) {
      throw new BadRequestException('Invalid notification cursor.');
    }

    const cursorDate = beforeCreatedAt ? new Date(beforeCreatedAt) : null;
    if (cursorDate && !Number.isFinite(cursorDate.getTime())) {
      throw new BadRequestException('Invalid notification cursor.');
    }

    const where = {
      userId,
      ...(unreadOnly ? { isRead: false } : {}),
      ...(cursorDate && beforeId
        ? {
            OR: [
              { createdAt: { lt: cursorDate } },
              { createdAt: cursorDate, id: { lt: beforeId } },
            ],
          }
        : {}),
    };

    const [rows, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        select: {
          id: true,
          type: true,
          title: true,
          message: true,
          isRead: true,
          actorId: true,
          referenceId: true,
          createdAt: true,
          actor: {
            select: {
              id: true,
              username: true,
              displayName: true,
              avatarUrl: true,
            },
          },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: NOTIFICATION_PAGE_SIZE + 1,
      }),
      this.prisma.notification.count({
        where: { userId, isRead: false },
      }),
    ]);

    const hasMore = rows.length > NOTIFICATION_PAGE_SIZE;
    const notifications = hasMore
      ? rows.slice(0, NOTIFICATION_PAGE_SIZE)
      : rows;
    const last = notifications[notifications.length - 1];

    return {
      notifications,
      unreadCount,
      nextCursor:
        hasMore && last
          ? { id: last.id, createdAt: last.createdAt.toISOString() }
          : null,
    };
  }

  // Get unread notification count
  async getUnreadCount(userId: string) {
    const count =
      await this.prisma.notification.count({
        where: {
          userId,
          isRead: false,
        },
      });

    return { count };
  }

  // Mark one notification as read
  async markAsRead(
    userId: string,
    notificationId: string,
  ) {
    const notification =
      await this.prisma.notification.findFirst({
        where: {
          id: notificationId,
          userId,
        },
      });

    if (!notification) {
      throw new NotFoundException(
        'Notification not found',
      );
    }

    return this.prisma.notification.update({
      where: {
        id: notificationId,
      },
      data: {
        isRead: true,
      },
    });
  }

  // Mark all notifications as read
  async markAllAsRead(userId: string) {
    await this.prisma.notification.updateMany({
      where: {
        userId,
        isRead: false,
      },
      data: {
        isRead: true,
      },
    });

    return {
      message: 'All notifications marked as read',
    };
  }

  // Delete one notification
  async deleteNotification(
    userId: string,
    notificationId: string,
  ) {
    const notification =
      await this.prisma.notification.findFirst({
        where: {
          id: notificationId,
          userId,
        },
      });

    if (!notification) {
      throw new NotFoundException(
        'Notification not found',
      );
    }

    await this.prisma.notification.delete({
      where: {
        id: notificationId,
      },
    });

    return {
      message: 'Notification deleted',
    };
  }

  async deleteAllNotifications(userId: string) {
    const result = await this.prisma.notification.deleteMany({
      where: { userId },
    });

    return { deletedCount: result.count };
  }
}