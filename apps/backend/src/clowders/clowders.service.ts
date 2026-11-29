import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ClowderMemberRole, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type ClowderUpdate = {
  name?: string;
  description?: string | null;
  avatarUrl?: string | null;
};

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'P2002'
  );
}

function clowderViewInclude(userId: string) {
  return {
    members: {
      where: { userId },
      select: { role: true },
    },
    _count: {
      select: { members: true },
    },
  };
}

@Injectable()
export class ClowdersService {
  constructor(private readonly prisma: PrismaService) {}

  async getMyClowders(userId: string) {
    return this.getUserClowders(userId);
  }

  async getUserClowders(userId: string) {
    const clowders = await this.prisma.clowder.findMany({
      where: {
        members: {
          some: { userId },
        },
      },
      include: clowderViewInclude(userId),
      orderBy: { createdAt: 'desc' },
    });

    return clowders.map((clowder) => this.serializeClowder(clowder, userId));
  }

  async getSuggestedClowders(userId: string) {
    const clowders = await this.prisma.clowder.findMany({
      where: {
        members: {
          none: { userId },
        },
      },
      include: clowderViewInclude(userId),
      orderBy: { createdAt: 'desc' },
    });

    return clowders.map((clowder) => this.serializeClowder(clowder, userId));
  }

  async getClowder(slug: string, userId: string) {
    const clowder = await this.prisma.clowder.findUnique({
      where: { slug },
      include: clowderViewInclude(userId),
    });

    if (!clowder) {
      throw new NotFoundException('Clowder not found');
    }

    return this.serializeClowder(clowder, userId);
  }

  async getClowderMembers(slug: string) {
    const clowder = await this.prisma.clowder.findUnique({
      where: { slug },
      select: { id: true, creatorId: true },
    });
    if (!clowder) {
      throw new NotFoundException('Clowder not found');
    }

    const members = await this.prisma.clowderMember.findMany({
      where: { clowderId: clowder.id },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            displayName: true,
            avatarUrl: true,
          },
        },
      },
      orderBy: { joinedAt: 'asc' },
    });

    return members.map((member) => ({
      id: member.user.id,
      username: member.user.username,
      displayName: member.user.displayName || member.user.username,
      avatarUrl: member.user.avatarUrl,
      joinedAt: member.joinedAt,
      role: member.role,
      isCreator: member.userId === clowder.creatorId,
    }));
  }

  async createClowder(
    userId: string,
    data: { name: string; description?: string; avatarUrl?: string },
  ) {
    const name = data.name.trim();
    if (!name) {
      throw new BadRequestException('Clowder name cannot be empty.');
    }
    const slug = `${name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')}-${Date.now()}`;

    const clowder = await this.prisma.clowder.create({
      data: {
        name,
        slug,
        description: data.description?.trim() || null,
        avatarUrl: data.avatarUrl || null,
        creatorId: userId,
        members: {
          create: {
            userId,
            role: ClowderMemberRole.ADMIN,
          },
        },
      },
      include: clowderViewInclude(userId),
    });

    return this.serializeClowder(clowder, userId);
  }

  async updateClowder(
    userId: string,
    slug: string,
    data: ClowderUpdate,
  ) {
    const clowder = await this.requireAdmin(slug, userId);
    const updateData: ClowderUpdate = {};

    if (data.name !== undefined) {
      const name = data.name.trim();
      if (!name) {
        throw new BadRequestException('Clowder name cannot be empty.');
      }
      updateData.name = name;
    }
    if (data.description !== undefined) {
      updateData.description = data.description?.trim() || null;
    }
    if (data.avatarUrl !== undefined) {
      updateData.avatarUrl = data.avatarUrl?.trim() || null;
    }
    if (Object.keys(updateData).length === 0) {
      throw new BadRequestException('Provide at least one Clowder field to update.');
    }

    await this.prisma.clowder.update({
      where: { id: clowder.id },
      data: updateData,
    });
    return this.getClowder(slug, userId);
  }

  async joinClowder(userId: string, clowderId: string) {
    const clowder = await this.prisma.clowder.findUnique({
      where: { id: clowderId },
      select: { slug: true },
    });
    if (!clowder) {
      throw new NotFoundException('Clowder not found');
    }

    const existing = await this.prisma.clowderMember.findUnique({
      where: {
        clowderId_userId: { clowderId, userId },
      },
      select: { id: true },
    });

    if (!existing) {
      try {
        await this.prisma.clowderMember.create({
          data: { clowderId, userId },
        });
      } catch (error) {
        if (!isUniqueConstraintError(error)) throw error;
        const membership = await this.prisma.clowderMember.findUnique({
          where: {
            clowderId_userId: { clowderId, userId },
          },
          select: { id: true },
        });
        if (!membership) throw error;
      }
    }

    return this.getClowder(clowder.slug, userId);
  }

  async leaveClowder(userId: string, clowderId: string) {
    await this.withSerializableMembershipUpdate(async (transaction) => {
      const clowder = await transaction.clowder.findUnique({
        where: { id: clowderId },
        select: { slug: true, creatorId: true },
      });
      if (!clowder) {
        throw new NotFoundException('Clowder not found');
      }

      const membership = await transaction.clowderMember.findUnique({
        where: {
          clowderId_userId: { clowderId, userId },
        },
        select: { id: true, role: true },
      });
      if (!membership) return;

      if (clowder.creatorId === userId) {
        throw new ForbiddenException(
          'The Clowder creator must transfer ownership before leaving.',
        );
      }

      if (membership.role === ClowderMemberRole.ADMIN) {
        const adminCount = await transaction.clowderMember.count({
          where: { clowderId, role: ClowderMemberRole.ADMIN },
        });
        if (adminCount <= 1) {
          throw new ConflictException(
            'Promote another administrator before leaving this Clowder.',
          );
        }
      }

      await transaction.clowderMember.delete({
        where: { id: membership.id },
      });
    });

    const clowder = await this.prisma.clowder.findUnique({
      where: { id: clowderId },
      select: { slug: true },
    });
    if (!clowder) {
      throw new NotFoundException('Clowder not found');
    }
    return this.getClowder(clowder.slug, userId);
  }

  async updateMemberRole(
    actorId: string,
    slug: string,
    memberUserId: string,
    role: ClowderMemberRole,
  ) {
    const clowder = await this.requireAdmin(slug, actorId);
    await this.withSerializableMembershipUpdate(async (transaction) => {
        await this.requireAdminInTransaction(
          transaction,
          clowder.id,
          actorId,
        );
        const target = await transaction.clowderMember.findUnique({
          where: {
            clowderId_userId: {
              clowderId: clowder.id,
              userId: memberUserId,
            },
          },
          select: { id: true, userId: true, role: true },
        });
        if (!target) {
          throw new NotFoundException('Clowder member not found.');
        }
        if (
          target.userId === clowder.creatorId &&
          role !== ClowderMemberRole.ADMIN
        ) {
          throw new ForbiddenException(
            'The Clowder creator must remain an admin.',
          );
        }
        if (
          target.role === ClowderMemberRole.ADMIN &&
          role !== ClowderMemberRole.ADMIN
        ) {
          if (actorId !== clowder.creatorId) {
            throw new ForbiddenException(
              'Only the creator can change another administrator’s role.',
            );
          }
          await this.ensureAnotherAdmin(clowder.id, target.id, transaction);
        }

        await transaction.clowderMember.update({
          where: { id: target.id },
          data: { role },
        });
    });

    return {
      clowder: await this.getClowder(slug, actorId),
      members: await this.getClowderMembers(slug),
    };
  }

  async removeMember(actorId: string, slug: string, memberUserId: string) {
    const clowder = await this.requireAdmin(slug, actorId);
    await this.withSerializableMembershipUpdate(async (transaction) => {
        await this.requireAdminInTransaction(
          transaction,
          clowder.id,
          actorId,
        );
        const target = await transaction.clowderMember.findUnique({
          where: {
            clowderId_userId: {
              clowderId: clowder.id,
              userId: memberUserId,
            },
          },
          select: { id: true, userId: true, role: true },
        });
        if (!target) {
          throw new NotFoundException('Clowder member not found.');
        }
        if (target.userId === clowder.creatorId) {
          throw new ForbiddenException('The Clowder creator cannot be removed.');
        }
        if (
          target.role === ClowderMemberRole.ADMIN &&
          actorId !== clowder.creatorId
        ) {
          throw new ForbiddenException(
            'Only the creator can remove another administrator.',
          );
        }
        if (target.role === ClowderMemberRole.ADMIN) {
          await this.ensureAnotherAdmin(clowder.id, target.id, transaction);
        }

        await transaction.clowderMember.delete({
          where: { id: target.id },
        });
    });

    return {
      clowder: await this.getClowder(slug, actorId),
      members: await this.getClowderMembers(slug),
    };
  }

  async searchClowders(query: string, userId: string) {
    const clowders = await this.prisma.clowder.findMany({
      where: {
        OR: [
          { name: { contains: query, mode: 'insensitive' } },
          { description: { contains: query, mode: 'insensitive' } },
        ],
      },
      include: clowderViewInclude(userId),
      orderBy: { createdAt: 'desc' },
    });

    return clowders.map((clowder) => this.serializeClowder(clowder, userId));
  }

  private serializeClowder(
    clowder: {
      id: string;
      name: string;
      slug: string;
      description: string | null;
      avatarUrl: string | null;
      creatorId: string | null;
      createdAt: Date;
      updatedAt: Date;
      members: Array<{ role: ClowderMemberRole }>;
      _count: { members: number };
    },
    userId: string,
  ) {
    const { members, _count, ...clowderData } = clowder;
    const membership = members[0];
    const isMember = Boolean(membership);

    return {
      ...clowderData,
      isMember,
      isJoined: isMember,
      isCreator: clowder.creatorId === userId,
      role: membership?.role ?? null,
      memberCount: _count.members,
      membersCount: _count.members,
    };
  }

  private async requireAdmin(slug: string, userId: string) {
    const clowder = await this.prisma.clowder.findUnique({
      where: { slug },
      select: {
        id: true,
        creatorId: true,
        members: {
          where: { userId },
          select: { role: true },
        },
      },
    });
    if (!clowder) {
      throw new NotFoundException('Clowder not found.');
    }
    if (clowder.members[0]?.role !== ClowderMemberRole.ADMIN) {
      throw new ForbiddenException('Clowder administrator access is required.');
    }
    return { id: clowder.id, creatorId: clowder.creatorId };
  }

  private async requireAdminInTransaction(
    transaction: Prisma.TransactionClient,
    clowderId: string,
    userId: string,
  ) {
    const membership = await transaction.clowderMember.findUnique({
      where: { clowderId_userId: { clowderId, userId } },
      select: { role: true },
    });
    if (membership?.role !== ClowderMemberRole.ADMIN) {
      throw new ForbiddenException('Clowder administrator access is required.');
    }
  }

  private async withSerializableMembershipUpdate<T>(
    operation: (transaction: Prisma.TransactionClient) => Promise<T>,
  ) {
    try {
      return await this.prisma.$transaction(operation, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2034'
      ) {
        throw new ConflictException(
          'Membership changed concurrently. Refresh and try again.',
        );
      }
      throw error;
    }
  }

  private async ensureAnotherAdmin(
    clowderId: string,
    excludedMemberId: string,
    transaction: Prisma.TransactionClient | PrismaService = this.prisma,
  ) {
    const adminCount = await transaction.clowderMember.count({
      where: {
        clowderId,
        role: ClowderMemberRole.ADMIN,
        id: { not: excludedMemberId },
      },
    });
    if (adminCount < 1) {
      throw new ConflictException(
        'Promote another administrator before removing this role.',
      );
    }
  }
}
