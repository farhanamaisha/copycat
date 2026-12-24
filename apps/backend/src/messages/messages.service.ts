import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

const userSelect = {
  id: true,
  username: true,
  displayName: true,
  email: true,
  avatarUrl: true,
  bio: true,
  createdAt: true,
} as const;

@Injectable()
export class MessagesService {
  private readonly logger = new Logger(MessagesService.name);

  constructor(
    private prisma: PrismaService,
    private notificationsService: NotificationsService,
  ) {}

  async openConversation(userId: string, recipientId: unknown) {
    if (
      typeof recipientId !== 'string' ||
      !recipientId.trim() ||
      recipientId === userId
    ) {
      throw new BadRequestException(
        'Choose another user to start a conversation.',
      );
    }

    const recipient = await this.prisma.user.findUnique({
      where: { id: recipientId },
      select: { id: true },
    });

    if (!recipient) {
      throw new NotFoundException('Conversation recipient not found.');
    }

    await this.assertConnected(userId, recipientId);
    const conversation = await this.findOrCreateConversation(
      userId,
      recipientId,
    );
    await this.prisma.conversationHide.deleteMany({
      where: { conversationId: conversation.id, userId },
    });
    return this.getConversation(userId, conversation.id);
  }

  async getConversations(userId: string) {
    const conversations = await this.prisma.directConversation.findMany({
      where: {
        AND: [
          { OR: [{ userAId: userId }, { userBId: userId }] },
          { hiddenFor: { none: { userId } } },
        ],
      },
      include: {
        userA: { select: userSelect },
        userB: { select: userSelect },
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          include: { sender: { select: userSelect } },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return Promise.all(
      conversations.map(async (conversation) => {
        const unreadCount = await this.prisma.message.count({
          where: {
            conversationId: conversation.id,
            receiverId: userId,
            isRead: false,
          },
        });

        return this.formatConversation(conversation, userId, unreadCount);
      }),
    );
  }

  async getMessages(conversationId: string, userId: string) {
    const conversation = await this.prisma.directConversation.findFirst({
      where: {
        id: conversationId,
        OR: [{ userAId: userId }, { userBId: userId }],
      },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found.');
    }

    await this.prisma.message.updateMany({
      where: {
        conversationId,
        receiverId: userId,
        isRead: false,
      },
      data: { isRead: true },
    });

    const messages = await this.prisma.message.findMany({
      where: { conversationId },
      include: { sender: { select: userSelect } },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });

    return messages.map((message) => ({
      id: message.id,
      conversationId,
      senderId: message.senderId,
      senderName: message.sender.displayName || message.sender.username,
      senderUsername: message.sender.username,
      senderAvatar: message.sender.avatarUrl,
      content: message.content,
      type: 'text',
      attachments: [],
      reactions: [],
      isRead: message.isRead,
      isEdited: false,
      createdAt: message.createdAt.toISOString(),
      updatedAt: message.updatedAt.toISOString(),
    }));
  }

  async sendMessage(
    senderId: string,
    recipientId: unknown,
    rawContent: unknown,
  ) {
    if (
      typeof recipientId !== 'string' ||
      !recipientId.trim() ||
      recipientId === senderId
    ) {
      throw new BadRequestException('Choose another user to message.');
    }
    if (typeof rawContent !== 'string' || !rawContent.trim()) {
      throw new BadRequestException('Message content cannot be empty.');
    }
    const content = rawContent.trim();
    if (content.length > 5000) {
      throw new BadRequestException('Messages cannot exceed 5000 characters.');
    }

    const recipient = await this.prisma.user.findUnique({
      where: { id: recipientId },
      select: { id: true },
    });
    if (!recipient) {
      throw new NotFoundException('Message recipient not found.');
    }

    await this.assertConnected(senderId, recipientId);
    const conversation = await this.findOrCreateConversation(
      senderId,
      recipientId,
    );

    const message = await this.prisma.$transaction(async (transaction) => {
      const savedMessage = await transaction.message.create({
        data: {
          conversationId: conversation.id,
          senderId,
          receiverId: recipientId,
          content,
        },
        include: { sender: { select: userSelect } },
      });

      await transaction.directConversation.update({
        where: { id: conversation.id },
        data: { updatedAt: new Date() },
      });
      await transaction.conversationHide.deleteMany({
        where: {
          conversationId: conversation.id,
          userId: { in: [senderId, recipientId] },
        },
      });

      return savedMessage;
    });

    try {
      await this.notificationsService.createNotification({
        userId: recipientId,
        actorId: senderId,
        type: 'MESSAGE',
        title: 'New message',
        message: 'You received a new message.',
        referenceId: message.id,
        push: {
          title: `${message.sender.displayName || message.sender.username} sent you a message`,
          body: content.length > 140 ? `${content.slice(0, 137)}...` : content,
          url: `/messages?conversationId=${encodeURIComponent(conversation.id)}`,
        },
      });
    } catch (error) {
      this.logger.error(
        'Message was saved, but its notification could not be created.',
        error instanceof Error ? error.stack : String(error),
      );
    }

    return {
      id: message.id,
      conversationId: conversation.id,
      senderId: message.senderId,
      senderName: message.sender.displayName || message.sender.username,
      senderUsername: message.sender.username,
      senderAvatar: message.sender.avatarUrl,
      content: message.content,
      type: 'text',
      attachments: [],
      reactions: [],
      isRead: message.isRead,
      isEdited: false,
      createdAt: message.createdAt.toISOString(),
      updatedAt: message.updatedAt.toISOString(),
    };
  }

  async deleteMessage(
    conversationId: string,
    messageId: string,
    userId: string,
  ) {
    const conversation = await this.prisma.directConversation.findFirst({
      where: {
        id: conversationId,
        OR: [{ userAId: userId }, { userBId: userId }],
      },
      select: { id: true },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found.');
    }

    const message = await this.prisma.message.findFirst({
      where: { id: messageId, conversationId },
      select: { id: true, senderId: true },
    });

    if (!message) {
      throw new NotFoundException('Message not found.');
    }

    if (message.senderId !== userId) {
      throw new ForbiddenException('You can only delete your own messages.');
    }

    await this.prisma.message.delete({
      where: { id: messageId },
    });

    return { success: true };
  }

  async deleteConversation(conversationId: string, userId: string) {
    const conversation = await this.prisma.directConversation.findFirst({
      where: {
        id: conversationId,
        OR: [{ userAId: userId }, { userBId: userId }],
      },
      select: { id: true },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found.');
    }

    await this.prisma.conversationHide.upsert({
      where: {
        conversationId_userId: { conversationId, userId },
      },
      update: {},
      create: { conversationId, userId },
    });

    return { success: true };
  }

  private async findOrCreateConversation(userId: string, otherUserId: string) {
    const [userAId, userBId] = [userId, otherUserId].sort();
    const pairKey = `${userAId}:${userBId}`;

    return this.prisma.directConversation.upsert({
      where: { pairKey },
      update: {},
      create: { pairKey, userAId, userBId },
    });
  }

  private async assertConnected(userId: string, otherUserId: string) {
    const connection = await this.prisma.connection.findFirst({
      where: {
        status: 'ACCEPTED',
        OR: [
          { senderId: userId, receiverId: otherUserId },
          { senderId: otherUserId, receiverId: userId },
        ],
      },
      select: { id: true },
    });

    if (!connection) {
      throw new ForbiddenException(
        'You must be connected to message this user.',
      );
    }
  }

  private async getConversation(userId: string, conversationId: string) {
    const conversation = await this.prisma.directConversation.findFirst({
      where: {
        id: conversationId,
        OR: [{ userAId: userId }, { userBId: userId }],
      },
      include: {
        userA: { select: userSelect },
        userB: { select: userSelect },
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          include: { sender: { select: userSelect } },
        },
      },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found.');
    }

    const unreadCount = await this.prisma.message.count({
      where: {
        conversationId,
        receiverId: userId,
        isRead: false,
      },
    });

    return this.formatConversation(conversation, userId, unreadCount);
  }

  private formatConversation(
    conversation: {
      id: string;
      userAId: string;
      userBId: string;
      userA: {
        id: string;
        username: string;
        displayName: string | null;
        email: string;
        avatarUrl: string | null;
        bio: string | null;
        createdAt: Date;
      };
      userB: {
        id: string;
        username: string;
        displayName: string | null;
        email: string;
        avatarUrl: string | null;
        bio: string | null;
        createdAt: Date;
      };
      messages: Array<{
        id: string;
        senderId: string;
        content: string;
        createdAt: Date;
        isRead: boolean;
      }>;
      updatedAt: Date;
    },
    userId: string,
    unreadCount: number,
  ) {
    const participant =
      conversation.userAId === userId ? conversation.userB : conversation.userA;
    const lastMessage = conversation.messages[0];

    return {
      id: conversation.id,
      type: 'direct' as const,
      participant: {
        id: participant.id,
        username: participant.username,
        displayName: participant.displayName || participant.username,
        email: participant.email,
        avatarUrl: participant.avatarUrl,
        bio: participant.bio,
        createdAt: participant.createdAt.toISOString(),
      },
      lastMessage: lastMessage
        ? {
            id: lastMessage.id,
            senderId: lastMessage.senderId,
            content: lastMessage.content,
            createdAt: lastMessage.createdAt.toISOString(),
            isRead: lastMessage.isRead,
          }
        : null,
      unreadCount,
      updatedAt: conversation.updatedAt.toISOString(),
    };
  }
}
