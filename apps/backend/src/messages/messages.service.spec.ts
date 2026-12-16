import { NotFoundException } from '@nestjs/common';
import { ForbiddenException } from '@nestjs/common';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { MessagesService } from './messages.service';

describe('MessagesService', () => {
  const createdAt = new Date('2026-01-10T12:00:00.000Z');
  const userA = {
    id: 'user-a',
    username: 'alice',
    displayName: 'Alice',
    email: 'alice@example.test',
    avatarUrl: null,
    bio: null,
    createdAt,
  };
  const userB = {
    id: 'user-b',
    username: 'bob',
    displayName: 'Bob',
    email: 'bob@example.test',
    avatarUrl: 'https://example.test/bob.png',
    bio: null,
    createdAt,
  };

  const conversation = {
    id: 'conversation-id',
    userAId: userA.id,
    userBId: userB.id,
    userA,
    userB,
    messages: [],
    updatedAt: createdAt,
  };

  let prisma: {
    user: { findUnique: jest.Mock };
    directConversation: {
      findFirst: jest.Mock;
      upsert: jest.Mock;
      update: jest.Mock;
    };
    message: {
      count: jest.Mock;
      delete: jest.Mock;
      findFirst: jest.Mock;
      updateMany: jest.Mock;
      findMany: jest.Mock;
    };
    $transaction: jest.Mock;
  };
  let transaction: {
    message: { create: jest.Mock };
    directConversation: { update: jest.Mock };
  };
  let notifications: { createNotification: jest.Mock };
  let service: MessagesService;

  beforeEach(() => {
    transaction = {
      message: { create: jest.fn() },
      directConversation: { update: jest.fn().mockResolvedValue({}) },
    };
    prisma = {
      user: { findUnique: jest.fn() },
      directConversation: {
        findFirst: jest.fn(),
        upsert: jest.fn(),
        update: jest.fn(),
      },
      message: {
        count: jest.fn().mockResolvedValue(0),
        delete: jest.fn().mockResolvedValue({}),
        findFirst: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        findMany: jest.fn(),
      },
      $transaction: jest.fn(
        (callback: (client: typeof transaction) => Promise<unknown>) =>
          callback(transaction),
      ),
    };
    notifications = { createNotification: jest.fn().mockResolvedValue({}) };
    service = new MessagesService(
      prisma as unknown as PrismaService,
      notifications as unknown as NotificationsService,
    );
  });

  it('creates a persistent conversation for the sorted user pair', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: userA.id });
    prisma.directConversation.upsert.mockResolvedValue(conversation);
    prisma.directConversation.findFirst.mockResolvedValue(conversation);

    const result = await service.openConversation(userB.id, userA.id);

    expect(prisma.directConversation.upsert).toHaveBeenCalledWith({
      where: { pairKey: 'user-a:user-b' },
      update: {},
      create: {
        pairKey: 'user-a:user-b',
        userAId: 'user-a',
        userBId: 'user-b',
      },
    });
    expect(result.id).toBe('conversation-id');
    expect(result.participant.id).toBe(userA.id);
    expect(result.lastMessage).toBeNull();
  });

  it('blocks participants outside a conversation before reading messages', async () => {
    prisma.directConversation.findFirst.mockResolvedValue(null);

    await expect(
      service.getMessages('conversation-id', 'intruder'),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(prisma.message.updateMany).not.toHaveBeenCalled();
    expect(prisma.message.findMany).not.toHaveBeenCalled();
  });

  it('deletes only a message sent by the authenticated conversation participant', async () => {
    prisma.directConversation.findFirst.mockResolvedValue({ id: conversation.id });
    prisma.message.findFirst.mockResolvedValue({
      id: 'message-id',
      senderId: userA.id,
    });

    await expect(
      service.deleteMessage(conversation.id, 'message-id', userA.id),
    ).resolves.toEqual({ success: true });

    expect(prisma.message.delete).toHaveBeenCalledWith({
      where: { id: 'message-id' },
    });
  });

  it('rejects deleting another participant message without touching the database record', async () => {
    prisma.directConversation.findFirst.mockResolvedValue({ id: conversation.id });
    prisma.message.findFirst.mockResolvedValue({
      id: 'message-id',
      senderId: userA.id,
    });

    await expect(
      service.deleteMessage(conversation.id, 'message-id', userB.id),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(prisma.message.delete).not.toHaveBeenCalled();
  });

  it('does not disclose or delete messages outside the authenticated user conversation', async () => {
    prisma.directConversation.findFirst.mockResolvedValue(null);

    await expect(
      service.deleteMessage(conversation.id, 'message-id', 'intruder'),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(prisma.message.findFirst).not.toHaveBeenCalled();
    expect(prisma.message.delete).not.toHaveBeenCalled();
  });

  it('marks received messages read and returns their persisted order', async () => {
    const savedMessage = {
      id: 'message-id',
      senderId: userA.id,
      receiverId: userB.id,
      content: 'Hello',
      isRead: true,
      createdAt,
      updatedAt: createdAt,
      sender: userA,
    };
    prisma.directConversation.findFirst.mockResolvedValue(conversation);
    prisma.message.findMany.mockResolvedValue([savedMessage]);

    const result = await service.getMessages('conversation-id', userB.id);

    expect(prisma.message.updateMany).toHaveBeenCalledWith({
      where: {
        conversationId: 'conversation-id',
        receiverId: userB.id,
        isRead: false,
      },
      data: { isRead: true },
    });
    expect(result).toHaveLength(1);
    expect(result[0].content).toBe('Hello');
    expect(result[0].senderAvatar).toBeNull();
  });

  it('returns a sent message only after the database transaction saves it', async () => {
    const savedMessage = {
      id: 'message-id',
      senderId: userA.id,
      content: 'Hello Bob',
      isRead: false,
      createdAt,
      updatedAt: createdAt,
      sender: userA,
    };
    prisma.user.findUnique.mockResolvedValue({ id: userB.id });
    prisma.directConversation.upsert.mockResolvedValue(conversation);
    transaction.message.create.mockResolvedValue(savedMessage);

    const result = await service.sendMessage(userA.id, userB.id, ' Hello Bob ');

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(transaction.message.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          conversationId: 'conversation-id',
          senderId: userA.id,
          receiverId: userB.id,
          content: 'Hello Bob',
        },
      }),
    );
    expect(result.content).toBe('Hello Bob');
    expect(result.conversationId).toBe('conversation-id');
    expect(notifications.createNotification).toHaveBeenCalled();
  });
});
