import { BadRequestException } from '@nestjs/common';
import { PostsService } from './posts.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

describe('PostsService reactions', () => {
  let service: PostsService;
  let prisma: any;
  let notifications: any;

  beforeEach(() => {
    prisma = {
      post: { findUnique: jest.fn(), delete: jest.fn() },
      comment: { findUnique: jest.fn(), delete: jest.fn() },
      reaction: {
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
    };
    notifications = { createNotification: jest.fn() };
    service = new PostsService(
      prisma as PrismaService,
      notifications as NotificationsService,
    );
  });

  it('updates an existing post reaction when the user selects another type', async () => {
    prisma.post.findUnique.mockResolvedValue({
      id: 'post-1',
      authorId: 'author-1',
      likes: [{ id: 'reaction-1', userId: 'user-1', type: '🔥' }],
    });

    await expect(
      service.toggleLike('post-1', 'user-1', '❤️'),
    ).resolves.toEqual({
      liked: true,
      reactionType: '❤️',
      likesCount: 1,
    });

    expect(prisma.reaction.update).toHaveBeenCalledWith({
      where: { id: 'reaction-1' },
      data: { type: '❤️' },
    });
    expect(prisma.reaction.delete).not.toHaveBeenCalled();
    expect(notifications.createNotification).not.toHaveBeenCalled();
  });

  it('removes the selected comment reaction when it is selected again', async () => {
    prisma.comment.findUnique.mockResolvedValue({
      id: 'comment-1',
      reactions: [{ id: 'reaction-1', userId: 'user-1', type: '❤️' }],
    });

    await expect(
      service.toggleCommentReaction('comment-1', 'user-1', '❤️'),
    ).resolves.toEqual({
      reacted: false,
      reactionType: null,
      reactionsCount: 0,
    });

    expect(prisma.reaction.delete).toHaveBeenCalledWith({
      where: { id: 'reaction-1' },
    });
  });

  it('treats the legacy like type as a heart reaction when toggling it off', async () => {
    prisma.post.findUnique.mockResolvedValue({
      id: 'post-1',
      authorId: 'author-1',
      likes: [{ id: 'reaction-1', userId: 'user-1', type: 'like' }],
    });

    await expect(
      service.toggleLike('post-1', 'user-1', '❤️'),
    ).resolves.toEqual({
      liked: false,
      reactionType: null,
      likesCount: 0,
    });

    expect(prisma.reaction.delete).toHaveBeenCalledWith({
      where: { id: 'reaction-1' },
    });
  });

  it('allows a post owner to delete their post', async () => {
    prisma.post.findUnique.mockResolvedValue({
      id: 'post-1',
      authorId: 'user-1',
    });

    await expect(
      service.deletePost('post-1', 'user-1'),
    ).resolves.toEqual({ success: true });

    expect(prisma.post.delete).toHaveBeenCalledWith({
      where: { id: 'post-1' },
    });
  });

  it('rejects deleting another user post without deleting it', async () => {
    prisma.post.findUnique.mockResolvedValue({
      id: 'post-1',
      authorId: 'user-2',
    });

    await expect(
      service.deletePost('post-1', 'user-1'),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.post.delete).not.toHaveBeenCalled();
  });

  it('allows a comment owner to delete their comment', async () => {
    prisma.comment.findUnique.mockResolvedValue({
      id: 'comment-1',
      authorId: 'user-1',
    });

    await expect(
      service.deleteComment('comment-1', 'user-1'),
    ).resolves.toEqual({ success: true });

    expect(prisma.comment.delete).toHaveBeenCalledWith({
      where: { id: 'comment-1' },
    });
  });

  it('rejects deleting another user comment without deleting it', async () => {
    prisma.comment.findUnique.mockResolvedValue({
      id: 'comment-1',
      authorId: 'user-2',
    });

    await expect(
      service.deleteComment('comment-1', 'user-1'),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.comment.delete).not.toHaveBeenCalled();
  });
});
