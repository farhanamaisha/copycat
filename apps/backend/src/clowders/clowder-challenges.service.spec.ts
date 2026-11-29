import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { AiService } from '../ai/ai.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { ClowderChallengesService } from './clowder-challenges.service';
import { getRankProgress } from './challenge.constants';

describe('ClowderChallengesService', () => {
  let service: ClowderChallengesService;
  let prisma: any;
  let aiService: any;
  let notificationsService: any;

  beforeEach(() => {
    prisma = {
      clowder: { findUnique: jest.fn() },
      clowderMember: {
        count: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
      },
      dailyClowderChallenge: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn(),
        update: jest.fn(),
      },
      challengeSubmission: {
        findFirst: jest.fn(),
      },
      challengeHelpfulVote: {
        findUnique: jest.fn(),
      },
      clowderXpTransaction: {
        count: jest.fn(),
      },
      $transaction: jest.fn(),
    };
    aiService = {
      generateClowderChallenge: jest.fn(),
    };
    notificationsService = {
      createNotification: jest.fn(),
    };

    service = new ClowderChallengesService(
      prisma as PrismaService,
      aiService as AiService,
      notificationsService as NotificationsService,
    );
  });

  it('prevents non-members from accessing daily challenge data', async () => {
    prisma.clowder.findUnique.mockResolvedValue({
      id: 'clowder-1',
      members: [],
    });

    await expect(
      service.getToday('cats', 'user-1'),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.dailyClowderChallenge.findUnique).not.toHaveBeenCalled();
  });

  it('prevents regular members from editing daily challenges', async () => {
    prisma.clowder.findUnique.mockResolvedValue({
      id: 'clowder-1',
      members: [{ role: 'MEMBER' }],
    });

    await expect(
      service.updateToday('cats', 'user-1', { title: 'Edited title' }),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.dailyClowderChallenge.update).not.toHaveBeenCalled();
  });

  it('rejects empty and overlong answers before writing submissions', async () => {
    prisma.clowder.findUnique.mockResolvedValue({
      id: 'clowder-1',
      name: 'Cats',
      slug: 'cats',
      description: null,
      members: [{ id: 'membership-1' }],
    });
    prisma.dailyClowderChallenge.findFirst.mockResolvedValue({
      id: 'challenge-1',
      clowderId: 'clowder-1',
      expiresAt: new Date(Date.now() + 60_000),
      requiredWords: [],
    });

    await expect(
      service.submitAnswer('cats', 'challenge-1', 'user-1', {
        content: '   ',
      }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.submitAnswer('cats', 'challenge-1', 'user-1', {
        content: 'answer '.repeat(400),
      }),
    ).rejects.toThrow(BadRequestException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects self-helpful votes and expired challenge actions', async () => {
    prisma.clowder.findUnique.mockResolvedValue({
      id: 'clowder-1',
      name: 'Cats',
      slug: 'cats',
      description: null,
      members: [{ id: 'membership-1' }],
    });
    prisma.dailyClowderChallenge.findFirst
      .mockResolvedValueOnce({
        id: 'challenge-1',
        clowderId: 'clowder-1',
        expiresAt: new Date(Date.now() + 60_000),
      })
      .mockResolvedValueOnce({
        id: 'challenge-1',
        clowderId: 'clowder-1',
        expiresAt: new Date(Date.now() - 60_000),
      });
    prisma.challengeSubmission.findFirst.mockResolvedValue({
      id: 'submission-1',
      userId: 'user-1',
    });

    await expect(
      service.toggleHelpful(
        'cats',
        'challenge-1',
        'submission-1',
        'user-1',
      ),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      service.submitAnswer('cats', 'challenge-1', 'user-1', {
        content: 'A valid answer',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('recovers concurrent daily challenge creation after a unique-key race', async () => {
    const savedChallenge = {
      id: 'challenge-1',
      clowderId: 'clowder-1',
      title: 'The Daily Mission',
      description: 'A daily mission.',
      category: 'CREATIVE',
      requiredWords: [],
      xpReward: 20,
      source: 'SYSTEM',
      challengeDate: new Date(),
      expiresAt: new Date(Date.now() + 86_400_000),
    };
    prisma.dailyClowderChallenge.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(savedChallenge)
      .mockResolvedValueOnce(savedChallenge);
    prisma.dailyClowderChallenge.create.mockRejectedValue({
      code: 'P2002',
    });
    aiService.generateClowderChallenge.mockResolvedValue({
      title: 'The Daily Mission',
      description: 'A daily mission.',
      category: 'CREATIVE',
      requiredWords: [],
    });

    const clowder = {
      id: 'clowder-1',
      name: 'Cats',
      description: null,
    };
    const ensureTodayChallenge = service['ensureTodayChallenge'].bind(service);
    const [first, second] = await Promise.all([
      ensureTodayChallenge(clowder),
      ensureTodayChallenge(clowder),
    ]);

    expect(first.id).toBe('challenge-1');
    expect(second.id).toBe('challenge-1');
    expect(prisma.dailyClowderChallenge.create).toHaveBeenCalledTimes(2);
  });

  it('does not award duplicate XP when the transaction source key already exists', async () => {
    prisma.$transaction.mockRejectedValue({ code: 'P2002' });

    const awardXp = service['awardXp'].bind(service);
    await expect(
      awardXp({
        clowderId: 'clowder-1',
        userId: 'user-1',
        amount: 20,
        activityType: 'CHALLENGE_COMPLETION',
        reason: 'Completed a challenge',
        sourceKey: 'challenge-completion:challenge-1:user-1',
      }),
    ).resolves.toBe(false);
    expect(notificationsService.createNotification).not.toHaveBeenCalled();
  });

  it.each([
    [0, 'New Paw', 100],
    [100, 'Curious Cat', 200],
    [300, 'Active Cat', 400],
    [700, 'Helpful Cat', 800],
    [1500, 'Clowder Guardian', 1500],
    [3000, 'Legendary Cat', 0],
  ])('calculates rank progress at %i XP', (xp, rank, xpToNextRank) => {
    expect(getRankProgress(xp)).toMatchObject({
      rank,
      totalXp: xp,
      xpToNextRank,
    });
  });
});
