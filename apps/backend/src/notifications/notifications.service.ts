import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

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
    postId?: string;
    commentId?: string;
    referenceId?: string;
  }) {
    // Do not notify a user about their own action
    if (data.actorId && data.userId === data.actorId) {
      return null;
    }

    return this.prisma.notification.create({
      data: {
        userId: data.userId,
        actorId: data.actorId,
        type: data.type,
        title: data.title,
        message: data.message,
        postId: data.postId,
        commentId: data.commentId,
        referenceId: data.referenceId,
      },
      include: {
        actor: {
          select: {
            id: true,
            username: true,
            displayName: true,
            avatarUrl: true,
          },
        },
      },
    });
  }

  // Get current user's notifications
  async getNotifications(
    userId: string,
    unreadOnly = false,
  ) {
    const notifications =
      await this.prisma.notification.findMany({
        where: {
          userId,
          ...(unreadOnly ? { isRead: false } : {}),
        },
        include: {
          actor: {
            select: {
              id: true,
              username: true,
              displayName: true,
              avatarUrl: true,
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      });

    return notifications;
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
}