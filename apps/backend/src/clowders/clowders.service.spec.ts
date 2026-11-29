import {
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { ClowderMemberRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ClowdersService } from './clowders.service';

describe('ClowdersService membership and permissions', () => {
  let service: ClowdersService;
  let prisma: any;

  const clowderRecord = (
    userId: string,
    role: ClowderMemberRole | null,
    creatorId: string | null = 'creator-1',
    count = 2,
  ) => ({
    id: 'clowder-1',
    name: 'Cats',
    slug: 'cats',
    description: null,
    avatarUrl: null,
    creatorId,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    members: role ? [{ userId, role }] : [],
    _count: { members: count },
  });

  beforeEach(() => {
    prisma = {
      clowder: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      clowderMember: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        delete: jest.fn(),
        deleteMany: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
      },
      $transaction: jest.fn((callback) => callback(prisma)),
    };
    service = new ClowdersService(prisma as PrismaService);
  });

  it('creates the creator as the first Admin member', async () => {
    prisma.clowder.create.mockImplementation(({ data }) =>
      Promise.resolve({
        ...clowderRecord('user-a', data.members.create.role, 'user-a', 1),
        name: data.name,
        slug: data.slug,
      }),
    );

    const result = await service.createClowder('user-a', {
      name: '  Cats  ',
    });

    expect(prisma.clowder.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          name: 'Cats',
          creatorId: 'user-a',
          members: {
            create: {
              userId: 'user-a',
              role: ClowderMemberRole.ADMIN,
            },
          },
        }),
      }),
    );
    expect(result).toMatchObject({
      isMember: true,
      isCreator: true,
      role: ClowderMemberRole.ADMIN,
      memberCount: 1,
    });
  });

  it('checks membership against the authenticated user ID and reports role/count', async () => {
    prisma.clowder.findUnique.mockResolvedValue(
      clowderRecord('user-b', ClowderMemberRole.MEMBER),
    );

    const result = await service.getClowder('cats', 'user-b');

    expect(prisma.clowder.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { slug: 'cats' },
        include: expect.objectContaining({
          members: expect.objectContaining({
            where: { userId: 'user-b' },
          }),
        }),
      }),
    );
    expect(result).toMatchObject({
      isMember: true,
      isCreator: false,
      role: ClowderMemberRole.MEMBER,
      memberCount: 2,
    });
  });

  it('reports a genuine non-member without a stale membership role', async () => {
    prisma.clowder.findUnique.mockResolvedValue(
      clowderRecord('user-c', null),
    );

    await expect(service.getClowder('cats', 'user-c')).resolves.toMatchObject({
      isMember: false,
      isCreator: false,
      role: null,
      memberCount: 2,
    });
  });

  it('restores the creator Admin state from persisted membership after refresh', async () => {
    prisma.clowder.findUnique.mockResolvedValue(
      clowderRecord(
        'creator-1',
        ClowderMemberRole.ADMIN,
        'creator-1',
        1,
      ),
    );

    await expect(
      service.getClowder('cats', 'creator-1'),
    ).resolves.toMatchObject({
      isMember: true,
      isCreator: true,
      role: ClowderMemberRole.ADMIN,
    });
  });

  it('makes duplicate joins idempotent and returns server membership state', async () => {
    prisma.clowder.findUnique
      .mockResolvedValueOnce({ slug: 'cats' })
      .mockResolvedValueOnce(
        clowderRecord('user-b', ClowderMemberRole.MEMBER),
      );
    prisma.clowderMember.findUnique.mockResolvedValue({ id: 'member-1' });

    const result = await service.joinClowder('user-b', 'clowder-1');

    expect(prisma.clowderMember.create).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      isMember: true,
      role: ClowderMemberRole.MEMBER,
      memberCount: 2,
    });
  });

  it('recovers concurrent duplicate joins through the unique membership constraint', async () => {
    prisma.clowder.findUnique
      .mockResolvedValueOnce({ slug: 'cats' })
      .mockResolvedValueOnce(
        clowderRecord('user-b', ClowderMemberRole.MEMBER),
      );
    prisma.clowderMember.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'member-1' });
    prisma.clowderMember.create.mockRejectedValue({ code: 'P2002' });

    const result = await service.joinClowder('user-b', 'clowder-1');

    expect(prisma.clowderMember.create).toHaveBeenCalledTimes(1);
    expect(result.isMember).toBe(true);
  });

  it('does not let a non-admin edit Clowder details', async () => {
    prisma.clowder.findUnique.mockResolvedValue({
      id: 'clowder-1',
      creatorId: 'creator-1',
      members: [{ role: ClowderMemberRole.MEMBER }],
    });

    await expect(
      service.updateClowder('user-b', 'cats', { name: 'New name' }),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.clowder.update).not.toHaveBeenCalled();
  });

  it('makes leaving a non-member idempotent and returns membership status', async () => {
    prisma.clowder.findUnique
      .mockResolvedValueOnce({ slug: 'cats' })
      .mockResolvedValueOnce({ slug: 'cats' })
      .mockResolvedValueOnce(clowderRecord('user-b', null));
    prisma.clowderMember.findUnique.mockResolvedValue(null);

    const result = await service.leaveClowder('user-b', 'clowder-1');

    expect(prisma.clowderMember.delete).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      isMember: false,
      isCreator: false,
      role: null,
      memberCount: 2,
    });
  });

  it('updates membership status and count after a successful leave', async () => {
    prisma.clowder.findUnique
      .mockResolvedValueOnce({
        slug: 'cats',
        creatorId: 'creator-1',
      })
      .mockResolvedValueOnce({ slug: 'cats' })
      .mockResolvedValueOnce(clowderRecord('user-b', null, 'creator-1', 1));
    prisma.clowderMember.findUnique.mockResolvedValue({
      id: 'member-1',
      role: ClowderMemberRole.MEMBER,
    });

    const result = await service.leaveClowder('user-b', 'clowder-1');

    expect(prisma.clowderMember.delete).toHaveBeenCalledWith({
      where: { id: 'member-1' },
    });
    expect(result).toMatchObject({
      isMember: false,
      role: null,
      memberCount: 1,
    });
  });

  it('prevents the last Admin from leaving', async () => {
    prisma.$transaction.mockImplementation((callback) =>
      callback({
        clowder: {
          findUnique: jest.fn().mockResolvedValue({
            slug: 'cats',
            creatorId: 'creator-1',
          }),
        },
        clowderMember: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'member-admin',
            role: ClowderMemberRole.ADMIN,
          }),
          count: jest.fn().mockResolvedValue(1),
        },
      }),
    );

    await expect(
      service.leaveClowder('user-b', 'clowder-1'),
    ).rejects.toThrow(ConflictException);
  });

  it('prevents the creator from leaving before ownership transfer', async () => {
    prisma.clowder.findUnique.mockResolvedValue({
      slug: 'cats',
      creatorId: 'user-a',
    });
    prisma.clowderMember.findUnique.mockResolvedValue({
      id: 'creator-membership',
      role: ClowderMemberRole.ADMIN,
    });

    await expect(
      service.leaveClowder('user-a', 'clowder-1'),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.clowderMember.delete).not.toHaveBeenCalled();
  });
});
