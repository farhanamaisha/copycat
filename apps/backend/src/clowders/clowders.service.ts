import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ClowdersService {
  constructor(private readonly prisma: PrismaService) {}

  async getMyClowders(userId: string) {
    return this.prisma.clowder.findMany({
      where: {
        members: {
          some: { userId },
        },
      },
      include: {
        _count: {
          select: { members: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getSuggestedClowders(userId: string) {
    return this.prisma.clowder.findMany({
      where: {
        members: {
          none: { userId },
        },
      },
      include: {
        _count: {
          select: { members: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getClowder(slug: string) {
    const clowder = await this.prisma.clowder.findUnique({
      where: { slug },
      include: {
        _count: {
          select: { members: true },
        },
      },
    });

    if (!clowder) {
      throw new NotFoundException('Clowder not found');
    }

    return clowder;
  }

  async createClowder(
    userId: string,
    data: { name: string; description?: string; avatarUrl?: string },
  ) {
    const slug = `${data.name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')}-${Date.now()}`;

    return this.prisma.clowder.create({
      data: {
        name: data.name,
        slug,
        description: data.description,
        avatarUrl: data.avatarUrl,
        members: {
          create: { userId },
        },
      },
      include: {
        _count: {
          select: { members: true },
        },
      },
    });
  }

  async joinClowder(userId: string, clowderId: string) {
    const clowder = await this.prisma.clowder.findUnique({
      where: { id: clowderId },
    });

    if (!clowder) {
      throw new NotFoundException('Clowder not found');
    }

    const existingMembership = await this.prisma.clowderMember.findUnique({
      where: {
        clowderId_userId: { clowderId, userId },
      },
    });

    if (existingMembership) {
      throw new ConflictException('You are already a member of this Clowder');
    }

    await this.prisma.clowderMember.create({
      data: { clowderId, userId },
    });

    return { message: 'Successfully joined Clowder' };
  }

  async leaveClowder(userId: string, clowderId: string) {
    const membership = await this.prisma.clowderMember.findUnique({
      where: {
        clowderId_userId: { clowderId, userId },
      },
    });

    if (!membership) {
      throw new NotFoundException('Clowder membership not found');
    }

    await this.prisma.clowderMember.delete({
      where: { id: membership.id },
    });

    return { message: 'Successfully left Clowder' };
  }

  async searchClowders(query: string, userId: string) {
    return this.prisma.clowder.findMany({
      where: {
        AND: [
          {
            OR: [
              { name: { contains: query, mode: 'insensitive' } },
              { description: { contains: query, mode: 'insensitive' } },
            ],
          },
          {
            members: {
              none: { userId },
            },
          },
        ],
      },
      include: {
        _count: {
          select: { members: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}