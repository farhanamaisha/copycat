import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

function canonicalReactionType(type: string): string {
  return type === 'like' ? '❤️' : type;
}

@Injectable()
export class PostsService {
  constructor(
    private prisma: PrismaService,
    private notificationsService: NotificationsService,
  ) {}

  async createPost(userId: string, data: { content: string; tags?: string[] }) {
    if (!data.content || data.content.trim().length === 0) {
      throw new BadRequestException('Post content cannot be empty');
    }

    const post = await this.prisma.post.create({
      data: {
        authorId: userId,
        content: data.content,
        tags: data.tags || [],
      },
      include: {
        author: {
          select: {
            id: true,
            username: true,
            displayName: true,
            avatarUrl: true,
          },
        },
        likes: true,
        comments: {
          include: {
            author: {
              select: {
                id: true,
                username: true,
                displayName: true,
                avatarUrl: true,
              },
            },
            reactions: true,
          },
        },
      },
    });

    return this.formatPost(post, userId);
  }

  async getPost(postId: string, userId?: string) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
      include: {
        author: {
          select: {
            id: true,
            username: true,
            displayName: true,
            avatarUrl: true,
          },
        },
        likes: true,
        comments: {
          include: {
            author: {
              select: {
                id: true,
                username: true,
                displayName: true,
                avatarUrl: true,
              },
            },
            reactions: true,
          },
        },
      },
    });

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    return this.formatPost(post, userId);
  }

  async getFeed(userId: string, limit = 20, offset = 0) {
    const posts = await this.prisma.post.findMany({
      include: {
        author: {
          select: {
            id: true,
            username: true,
            displayName: true,
            avatarUrl: true,
          },
        },
        likes: true,
        comments: {
          include: {
            author: {
              select: {
                id: true,
                username: true,
                displayName: true,
                avatarUrl: true,
              },
            },
            reactions: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
    });

    return posts.map((post) => this.formatPost(post, userId));
  }

  async getUserPosts(
    targetUserId: string,
    userId?: string,
    limit = 20,
  ) {
    const posts = await this.prisma.post.findMany({
      where: { authorId: targetUserId },
      include: {
        author: {
          select: {
            id: true,
            username: true,
            displayName: true,
            avatarUrl: true,
          },
        },
        likes: true,
        comments: {
          include: {
            author: {
              select: {
                id: true,
                username: true,
                displayName: true,
                avatarUrl: true,
              },
            },
            reactions: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    return posts.map((post) => this.formatPost(post, userId));
  }

  async toggleLike(
    postId: string,
    userId: string,
    type = 'like',
  ) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
      include: { likes: true },
    });

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    const existingLike = post.likes.find(
      (like) => like.userId === userId,
    );

    if (existingLike) {
      if (
        canonicalReactionType(existingLike.type) !==
        canonicalReactionType(type)
      ) {
        await this.prisma.reaction.update({
          where: { id: existingLike.id },
          data: { type },
        });

        return {
          liked: true,
          reactionType: type,
          likesCount: post.likes.length,
        };
      }

      await this.prisma.reaction.delete({
        where: { id: existingLike.id },
      });

      return {
        liked: false,
        reactionType: null,
        likesCount: post.likes.length - 1,
      };
    }

    await this.prisma.reaction.create({
      data: {
        userId,
        postId,
        type,
      },
    });

    await this.notificationsService.createNotification({
      userId: post.authorId,
      actorId: userId,
      type: 'LIKE',
      title: 'New like',
      message: 'Someone liked your post.',
      postId: post.id,
      referenceId: post.id,
    });

    return {
      liked: true,
      reactionType: type,
      likesCount: post.likes.length + 1,
    };
  }

  async toggleCommentReaction(
    commentId: string,
    userId: string,
    type = 'like',
  ) {
    const comment = await this.prisma.comment.findUnique({
      where: { id: commentId },
      include: {
        reactions: true,
      },
    });

    if (!comment) {
      throw new NotFoundException('Comment not found');
    }

    const existingReaction = comment.reactions.find(
      (reaction) => reaction.userId === userId,
    );

    if (existingReaction) {
      if (
        canonicalReactionType(existingReaction.type) !==
        canonicalReactionType(type)
      ) {
        await this.prisma.reaction.update({
          where: { id: existingReaction.id },
          data: { type },
        });

        return {
          reacted: true,
          reactionType: type,
          reactionsCount: comment.reactions.length,
        };
      }

      await this.prisma.reaction.delete({
        where: { id: existingReaction.id },
      });

      return {
        reacted: false,
        reactionType: null,
        reactionsCount: comment.reactions.length - 1,
      };
    }

    await this.prisma.reaction.create({
      data: {
        userId,
        commentId,
        type,
      },
    });

    await this.notificationsService.createNotification({
      userId: comment.authorId,
      actorId: userId,
      type: 'LIKE',
      title: 'Comment liked',
      message: 'Someone liked your comment.',
      commentId: comment.id,
      referenceId: comment.id,
    });

    return {
      reacted: true,
      reactionType: type,
      reactionsCount: comment.reactions.length + 1,
    };
  }

  async removeCommentReaction(
    commentId: string,
    userId: string,
  ) {
    const reaction = await this.prisma.reaction.findFirst({
      where: {
        commentId,
        userId,
      },
    });

    if (!reaction) {
      return {
        reacted: false,
        reactionsCount: 0,
      };
    }

    await this.prisma.reaction.delete({
      where: { id: reaction.id },
    });

    const reactionsCount = await this.prisma.reaction.count({
      where: { commentId },
    });

    return {
      reacted: false,
      reactionsCount,
    };
  }

  async deletePost(postId: string, userId: string) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
    });

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    if (post.authorId !== userId) {
      throw new BadRequestException(
        "Cannot delete another user's post",
      );
    }

    await this.prisma.post.delete({
      where: { id: postId },
    });

    return { success: true };
  }

  private formatPost(post: any, userId?: string) {
    const isLiked = post.likes.some(
      (like: any) => like.userId === userId,
    );

    const comments = (post.comments || []).map(
      (comment: any) => {
        const reactions = comment.reactions || [];

        return {
          ...comment,
          reactionsCount: reactions.length,
          isReacted: reactions.some(
            (reaction: any) => reaction.userId === userId,
          ),
          reactionType:
            reactions.find(
              (reaction: any) => reaction.userId === userId,
            )?.type || null,
        };
      },
    );

    return {
      id: post.id,
      author: post.author,
      content: post.content,
      tags: post.tags || [],
      likesCount: post.likes.length,
      reactions: this.formatReactionSummary(post.likes, userId),
      isLiked,
      isBookmarked: false,
      isReposted: false,
      repostsCount: 0,
      commentsCount: comments.length,
      comments,
      createdAt: post.createdAt,
      updatedAt: post.updatedAt,
    };
  }

  async getComments(postId: string, userId?: string) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
      select: { id: true },
    });

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    const comments = await this.prisma.comment.findMany({
      where: { postId },
      include: {
        author: {
          select: {
            id: true,
            username: true,
            displayName: true,
            avatarUrl: true,
          },
        },
        reactions: true,
      },
      orderBy: {
        createdAt: 'asc',
      },
    });

    return comments.map((comment) => ({
      ...comment,
      reactionsCount: comment.reactions.length,
      reactions: this.formatReactionSummary(comment.reactions, userId),
      isReacted: comment.reactions.some(
        (reaction) => reaction.userId === userId,
      ),
      reactionType:
        comment.reactions.find(
          (reaction) => reaction.userId === userId,
        )?.type || null,
    }));
  }

  async createComment(
    postId: string,
    userId: string,
    content: string,
  ) {
    if (!content || content.trim().length === 0) {
      throw new BadRequestException('Comment cannot be empty');
    }

    const post = await this.prisma.post.findUnique({
      where: { id: postId },
      select: {
        id: true,
        authorId: true,
      },
    });

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    const comment = await this.prisma.comment.create({
      data: {
        postId,
        authorId: userId,
        content: content.trim(),
      },
      include: {
        author: {
          select: {
            id: true,
            username: true,
            displayName: true,
            avatarUrl: true,
          },
        },
        reactions: true,
      },
    });

    await this.notificationsService.createNotification({
      userId: post.authorId,
      actorId: userId,
      type: 'COMMENT',
      title: 'New comment',
      message: 'Someone commented on your post.',
      postId: post.id,
      commentId: comment.id,
      referenceId: comment.id,
    });

    return {
      ...comment,
      reactionsCount: comment.reactions.length,
      reactions: this.formatReactionSummary(comment.reactions, userId),
      isReacted: false,
      reactionType: null,
    };
  }

  private formatReactionSummary(
    reactions: Array<{ type: string; userId: string }>,
    userId?: string,
  ) {
    const counts = new Map<string, number>();

    for (const reaction of reactions) {
      const type = canonicalReactionType(reaction.type);
      counts.set(type, (counts.get(type) ?? 0) + 1);
    }

    return Array.from(counts, ([type, count]) => ({
      type,
      count,
      hasReacted: reactions.some(
        (reaction) =>
          reaction.userId === userId &&
          canonicalReactionType(reaction.type) === type,
      ),
    }));
  }

  async deleteComment(
    commentId: string,
    userId: string,
  ) {
    const comment = await this.prisma.comment.findUnique({
      where: { id: commentId },
    });

    if (!comment) {
      throw new NotFoundException('Comment not found');
    }

    if (comment.authorId !== userId) {
      throw new BadRequestException(
        "Cannot delete another user's comment",
      );
    }

    await this.prisma.comment.delete({
      where: { id: commentId },
    });

    return { success: true };
  }
}