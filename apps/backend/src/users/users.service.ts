import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

function getImageMimeType(data: Buffer): string | null {
  if (
    data.length >= 3 &&
    data[0] === 0xff &&
    data[1] === 0xd8 &&
    data[2] === 0xff
  ) {
    return 'image/jpeg';
  }
  if (
    data.length >= 8 &&
    data
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return 'image/png';
  }
  if (
    data.length >= 12 &&
    data[0] === 0x52 &&
    data[1] === 0x49 &&
    data[2] === 0x46 &&
    data[3] === 0x46 &&
    data[8] === 0x57 &&
    data[9] === 0x45 &&
    data[10] === 0x42 &&
    data[11] === 0x50
  ) {
    return 'image/webp';
  }
  return null;
}

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async findById(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: {
        followers: true,
        following: true,
        clowderMembers: true,
      },
    });

    if (!user) {
      return null;
    }

    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName || user.username,
      email: user.email,
      avatarUrl: user.avatarUrl || null,
      bio: user.bio || null,
      followersCount: user.followers.length,
      followingCount: user.following.length,
      clowdersCount: user.clowderMembers.length,
      createdAt: user.createdAt,
      isVerified: user.isVerified,
      isPremium: user.isPremium,
    };
  }


async findByUsername(username: string) {
  const user = await this.prisma.user.findUnique({
    where: { username },
    include: {
      followers: true,
      following: true,
      clowderMembers: true,
      clone: true,
    },
  });

  if (!user) {
    throw new NotFoundException(`User @${username} not found`);
  }

  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName || user.username,
    email: user.email,
    avatarUrl: user.avatarUrl || null,
    bio: user.bio || null,
    followersCount: user.followers.length,
    followingCount: user.following.length,
    clowdersCount: user.clowderMembers.length,
    createdAt: user.createdAt,
    isVerified: user.isVerified,
    isPremium: user.isPremium,
    clone: user.clone
      ? {
          id: user.clone.id,
          name: user.clone.name,
          level: user.clone.level,
          mood: user.clone.mood,
          avatarConfig: user.clone.avatarConfig,
        }
      : null,
  };
}


  async updateProfile(
    userId: string,
    data: {
      displayName?: string;
      bio?: string;
      avatarUrl?: string;
    },
  ) {
    const current =
      data.avatarUrl === undefined
        ? null
        : await this.prisma.user.findUnique({
            where: { id: userId },
            select: { avatarUrl: true },
          });
    const clearAvatarImage =
      data.avatarUrl !== undefined && data.avatarUrl !== current?.avatarUrl;

    const user = await this.prisma.$transaction(async (transaction) => {
      if (clearAvatarImage) {
        await transaction.userAvatar.deleteMany({ where: { userId } });
      }

      return transaction.user.update({
        where: { id: userId },
        data: {
          displayName: data.displayName,
          bio: data.bio,
          avatarUrl: data.avatarUrl,
        },
        include: {
          followers: true,
          following: true,
          clowderMembers: true,
        },
      });
    });

    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName || user.username,
      email: user.email,
      avatarUrl: user.avatarUrl || null,
      bio: user.bio || null,
      followersCount: user.followers.length,
      followingCount: user.following.length,
      clowdersCount: user.clowderMembers.length,
      createdAt: user.createdAt,
      isVerified: user.isVerified,
      isPremium: user.isPremium,
    };
  }

  async uploadAvatar(userId: string, data: Buffer, declaredMimeType: string) {
    const mimeType = getImageMimeType(data);
    if (!mimeType || mimeType !== declaredMimeType) {
      throw new BadRequestException('Upload a valid JPEG, PNG, or WebP image.');
    }

    const avatarUrl = `/users/${encodeURIComponent(userId)}/avatar?v=${Date.now()}`;
    const imageData = new Uint8Array(data);
    const user = await this.prisma.$transaction(async (transaction) => {
      await transaction.userAvatar.upsert({
        where: { userId },
        create: { userId, data: imageData, mimeType },
        update: { data: imageData, mimeType },
      });

      return transaction.user.update({
        where: { id: userId },
        data: { avatarUrl },
        include: {
          followers: true,
          following: true,
          clowderMembers: true,
        },
      });
    });

    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName || user.username,
      email: user.email,
      avatarUrl: user.avatarUrl,
      bio: user.bio || null,
      followersCount: user.followers.length,
      followingCount: user.following.length,
      clowdersCount: user.clowderMembers.length,
      createdAt: user.createdAt,
      isVerified: user.isVerified,
      isPremium: user.isPremium,
    };
  }

  async getAvatar(userId: string) {
    const avatar = await this.prisma.userAvatar.findUnique({
      where: { userId },
      select: { data: true, mimeType: true },
    });
    if (!avatar) {
      throw new NotFoundException('Profile picture not found.');
    }
    return avatar;
  }

  async removeAvatar(userId: string) {
    const user = await this.prisma.$transaction(async (transaction) => {
      await transaction.userAvatar.deleteMany({ where: { userId } });
      return transaction.user.update({
        where: { id: userId },
        data: { avatarUrl: null },
        include: {
          followers: true,
          following: true,
          clowderMembers: true,
        },
      });
    });

    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName || user.username,
      email: user.email,
      avatarUrl: null,
      bio: user.bio || null,
      followersCount: user.followers.length,
      followingCount: user.following.length,
      clowdersCount: user.clowderMembers.length,
      createdAt: user.createdAt,
      isVerified: user.isVerified,
      isPremium: user.isPremium,
    };
  }

  async getSuggestedUsers(userId: string, limit = 5) {
    const users = await this.prisma.user.findMany({
      where: {
        id: { not: userId },
        following: {
          none: { followerId: userId },
        },
      },
      include: {
        followers: true,
        following: true,
        clowderMembers: true,
      },
      take: limit,
    });

    return users.map((user) => ({
      id: user.id,
      username: user.username,
      displayName: user.displayName || user.username,
      email: user.email,
      avatarUrl: user.avatarUrl || null,
      bio: user.bio || null,
      followersCount: user.followers.length,
      followingCount: user.following.length,
      clowdersCount: user.clowderMembers.length,
      createdAt: user.createdAt,
      isVerified: user.isVerified,
      isPremium: user.isPremium,
    }));
  }

  async getFollowers(userId: string) {
    const follows = await this.prisma.follow.findMany({
      where: { followingId: userId },
      include: {
        follower: {
          include: {
            followers: true,
            following: true,
            clowderMembers: true,
          },
        },
      },
    });

    return follows.map((follow) => {
      const user = follow.follower;
      return {
        id: user.id,
        username: user.username,
        displayName: user.displayName || user.username,
        email: user.email,
        avatarUrl: user.avatarUrl || null,
        bio: user.bio || null,
        followersCount: user.followers.length,
        followingCount: user.following.length,
        clowdersCount: user.clowderMembers.length,
        createdAt: user.createdAt,
        isVerified: user.isVerified,
        isPremium: user.isPremium,
      };
    });
  }

  async getFollowing(userId: string) {
    const follows = await this.prisma.follow.findMany({
      where: { followerId: userId },
      include: {
        following: {
          include: {
            followers: true,
            following: true,
            clowderMembers: true,
          },
        },
      },
    });

    return follows.map((follow) => {
      const user = follow.following;
      return {
        id: user.id,
        username: user.username,
        displayName: user.displayName || user.username,
        email: user.email,
        avatarUrl: user.avatarUrl || null,
        bio: user.bio || null,
        followersCount: user.followers.length,
        followingCount: user.following.length,
        clowdersCount: user.clowderMembers.length,
        createdAt: user.createdAt,
        isVerified: user.isVerified,
        isPremium: user.isPremium,
      };
    });
  }
}
