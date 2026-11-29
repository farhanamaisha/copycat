import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  ChallengeCategory,
  ChallengeContentSource,
  ChallengeSubmissionSource,
  Prisma,
} from '@prisma/client';
import { AiService } from '../ai/ai.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  CHALLENGE_HISTORY_LIMIT,
  CHALLENGE_REWARDS,
  DAILY_HELPFUL_REWARD_LIMIT,
  getRankProgress,
  MAX_CHALLENGE_ANSWER_LENGTH,
} from './challenge.constants';

const submissionInclude = {
  user: {
    select: {
      id: true,
      username: true,
      displayName: true,
      avatarUrl: true,
    },
  },
  helpfulVotes: { select: { userId: true } },
  reactions: true,
} satisfies Prisma.ChallengeSubmissionInclude;

type SubmissionRecord = Prisma.ChallengeSubmissionGetPayload<{
  include: typeof submissionInclude;
}>;

const FALLBACK_CHALLENGES = [
  {
    category: ChallengeCategory.CREATIVE,
    title: 'Tiny Story, Big Twist',
    description:
      'Write a short story that takes an unexpected turn in its final sentence.',
    requiredWords: ['lantern', 'orbit', 'kindness'],
  },
  {
    category: ChallengeCategory.BRAIN_TEASER,
    title: 'The Curious Pattern',
    description:
      'Share a small puzzle or pattern and explain how you solved it.',
    requiredWords: [],
  },
  {
    category: ChallengeCategory.OPINION,
    title: 'One Small Change',
    description:
      'What everyday change would make your community a little better? Explain why.',
    requiredWords: [],
  },
  {
    category: ChallengeCategory.HELPING,
    title: 'Pass Along a Helpful Tip',
    description:
      'Share one practical tip that could make another member’s day easier.',
    requiredWords: [],
  },
  {
    category: ChallengeCategory.TRIVIA,
    title: 'A Fact Worth Sharing',
    description:
      'Share a surprising fact, then add a source or a short explanation.',
    requiredWords: [],
  },
  {
    category: ChallengeCategory.CLONE_CHALLENGE,
    title: 'Human and Clone, One Idea',
    description:
      'Ask your Clone to answer a light-hearted question, then share what you would add.',
    requiredWords: [],
  },
] as const;

const ALLOWED_REACTIONS = ['❤️', '🔥', '😂', '👏', '🐱'] as const;

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'P2002'
  );
}

function utcDayStart(value = new Date()): Date {
  return new Date(
    Date.UTC(
      value.getUTCFullYear(),
      value.getUTCMonth(),
      value.getUTCDate(),
    ),
  );
}

function utcWeekStart(value = new Date()): Date {
  const start = utcDayStart(value);
  const daysSinceMonday = (start.getUTCDay() + 6) % 7;
  start.setUTCDate(start.getUTCDate() - daysSinceMonday);
  return start;
}

function getFallbackChallenge(
  clowderName: string,
  challengeDate: Date,
  recentTitles: string[],
) {
  const dayNumber = Math.floor(challengeDate.getTime() / 86_400_000);
  const recent = new Set(recentTitles.map((title) => title.toLowerCase()));
  const dateLabel = challengeDate.toISOString().slice(5, 10);

  for (let offset = 0; offset < FALLBACK_CHALLENGES.length; offset += 1) {
    const challenge =
      FALLBACK_CHALLENGES[
        (dayNumber + offset) % FALLBACK_CHALLENGES.length
      ];
    const title = `${challenge.title} · ${dateLabel}`;
    if (!recent.has(title.toLowerCase())) {
      return {
        ...challenge,
        title,
        description: `${challenge.description} For ${clowderName}.`,
      };
    }
  }

  const challenge = FALLBACK_CHALLENGES[dayNumber % FALLBACK_CHALLENGES.length];
  return {
    ...challenge,
    title: `${challenge.title} · ${dateLabel}`,
    description: `${challenge.description} For ${clowderName}.`,
  };
}

@Injectable()
export class ClowderChallengesService {
  private readonly logger = new Logger(ClowderChallengesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly aiService: AiService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async getToday(slug: string, userId: string) {
    const clowder = await this.requireMember(slug, userId);
    await this.finalizeExpiredChallenges(clowder.id);
    const challenge = await this.ensureTodayChallenge(clowder);
    const [membersCount, submissions] = await Promise.all([
      this.prisma.clowderMember.count({
        where: { clowderId: clowder.id },
      }),
      this.prisma.challengeSubmission.findMany({
        where: { challengeId: challenge.id },
        include: submissionInclude,
        orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
      }),
    ]);

    const serialized = submissions.map((submission) =>
      this.serializeSubmission(submission, userId),
    );

    return {
      clowder: {
        id: clowder.id,
        slug: clowder.slug,
        name: clowder.name,
        description: clowder.description,
      },
      challenge: {
        ...challenge,
        participationCount: submissions.length,
        completedCount: submissions.length,
        participationPercent: membersCount
          ? Math.round((submissions.length / membersCount) * 100)
          : 0,
        isExpired: challenge.expiresAt <= new Date(),
      },
      mySubmission:
        serialized.find((submission) => submission.userId === userId) ?? null,
      submissions: serialized,
      stats: {
        membersCount,
        participantsCount: submissions.length,
        completionPercent: membersCount
          ? Math.round((submissions.length / membersCount) * 100)
          : 0,
      },
    };
  }

  async updateToday(
    slug: string,
    userId: string,
    input: {
      title?: string;
      description?: string;
      category?: ChallengeCategory;
      requiredWords?: string[];
    },
  ) {
    const clowder = await this.requireAdmin(slug, userId);
    const challenge = await this.ensureTodayChallenge(clowder);
    if (challenge.expiresAt <= new Date()) {
      throw new ConflictException('This daily challenge has expired.');
    }

    const data: Prisma.DailyClowderChallengeUpdateInput = {};
    if (input.title !== undefined) data.title = input.title.trim();
    if (input.description !== undefined) {
      data.description = input.description.trim();
    }
    if (input.category !== undefined) data.category = input.category;
    if (input.requiredWords !== undefined) {
      data.requiredWords = input.requiredWords.map((word) => word.trim());
    }
    if (
      !data.title &&
      !data.description &&
      data.category === undefined &&
      data.requiredWords === undefined
    ) {
      throw new BadRequestException('Provide at least one challenge field.');
    }
    if (data.title === '') {
      throw new BadRequestException('Challenge title cannot be empty.');
    }
    if (data.description === '') {
      throw new BadRequestException('Challenge description cannot be empty.');
    }

    await this.prisma.dailyClowderChallenge.update({
      where: { id: challenge.id },
      data,
    });
    return this.getToday(slug, userId);
  }

  async getHistory(slug: string, userId: string) {
    const clowder = await this.requireMember(slug, userId);
    await this.finalizeExpiredChallenges(clowder.id);

    const challenges = await this.prisma.dailyClowderChallenge.findMany({
      where: {
        clowderId: clowder.id,
        expiresAt: { lte: new Date() },
      },
      include: {
        submissions: {
          include: submissionInclude,
          orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
        },
      },
      orderBy: { challengeDate: 'desc' },
      take: CHALLENGE_HISTORY_LIMIT,
    });

    return challenges.map((challenge) => ({
      ...challenge,
      participationCount: challenge.submissions.length,
      submissions: challenge.submissions.map((submission) =>
        this.serializeSubmission(submission, userId),
      ),
    }));
  }

  async getLeaderboard(
    slug: string,
    userId: string,
    period: 'weekly' | 'all-time',
  ) {
    const clowder = await this.requireMember(slug, userId);
    await this.finalizeExpiredChallenges(clowder.id);
    const members = await this.prisma.clowderMember.findMany({
      where: { clowderId: clowder.id },
      select: {
        userId: true,
        user: {
          select: {
            id: true,
            username: true,
            displayName: true,
            avatarUrl: true,
          },
        },
      },
    });

    const xpWhere: Prisma.ClowderXpTransactionWhereInput = {
      clowderId: clowder.id,
    };
    if (period === 'weekly') {
      xpWhere.createdAt = { gte: utcWeekStart() };
    }

    const [xpRows, helpfulVotes, personalXpRows, completedChallenges, recentXp] =
      await Promise.all([
        this.prisma.clowderXpTransaction.groupBy({
          by: ['userId'],
          where: xpWhere,
          _sum: { amount: true },
        }),
        this.prisma.challengeHelpfulVote.findMany({
          where: {
            submission: { challenge: { clowderId: clowder.id } },
          },
          select: { submission: { select: { userId: true } } },
        }),
        this.prisma.clowderXpTransaction.groupBy({
          by: ['userId'],
          where: { clowderId: clowder.id },
          _sum: { amount: true },
        }),
        this.prisma.challengeSubmission.count({
          where: {
            userId,
            challenge: { clowderId: clowder.id },
          },
        }),
        this.prisma.clowderXpTransaction.findMany({
          where: { clowderId: clowder.id, userId },
          orderBy: { createdAt: 'desc' },
          take: 8,
          select: {
            id: true,
            amount: true,
            activityType: true,
            reason: true,
            createdAt: true,
          },
        }),
      ]);

    const xpByUser = new Map(
      xpRows.map((row) => [row.userId, row._sum.amount ?? 0]),
    );
    const allTimeXpByUser = new Map(
      personalXpRows.map((row) => [row.userId, row._sum.amount ?? 0]),
    );
    const helpfulByUser = new Map<string, number>();
    for (const vote of helpfulVotes) {
      const ownerId = vote.submission.userId;
      helpfulByUser.set(ownerId, (helpfulByUser.get(ownerId) ?? 0) + 1);
    }

    const leaderboard = members
      .map(({ user }) => {
        const totalXp = allTimeXpByUser.get(user.id) ?? 0;
        return {
          ...this.publicUser(user),
          totalXp,
          periodXp: xpByUser.get(user.id) ?? 0,
          helpfulVotes: helpfulByUser.get(user.id) ?? 0,
          rank: getRankProgress(totalXp).rank,
        };
      })
      .sort(
        (left, right) =>
          right.periodXp - left.periodXp ||
          left.username.localeCompare(right.username),
      );

    const mostHelpful = [...leaderboard].sort(
      (left, right) =>
        right.helpfulVotes - left.helpfulVotes ||
        right.totalXp - left.totalXp ||
        left.username.localeCompare(right.username),
    );
    const myScore = leaderboard.find((member) => member.id === userId);
    const myHelpfulVotes = helpfulByUser.get(userId) ?? 0;
    const streak = await this.getParticipationStreak(clowder.id, userId);
    const progress = getRankProgress(myScore?.totalXp ?? 0);

    return {
      period,
      members: leaderboard,
      mostHelpful,
      personalProgress: {
        ...progress,
        periodXp: myScore?.periodXp ?? 0,
        helpfulVotes: myHelpfulVotes,
        completedChallenges,
        participationStreak: streak,
      },
      recentXp,
    };
  }

  async submitAnswer(
    slug: string,
    challengeId: string,
    userId: string,
    input: {
      content: string;
      source?: ChallengeSubmissionSource;
      cloneDraftId?: string;
    },
  ) {
    const clowder = await this.requireMember(slug, userId);
    const challenge = await this.requireActiveChallenge(
      clowder.id,
      challengeId,
    );
    const content = input.content.trim();

    if (!content) {
      throw new BadRequestException('Your answer cannot be empty.');
    }
    if (content.length > MAX_CHALLENGE_ANSWER_LENGTH) {
      throw new BadRequestException(
        `Answers cannot exceed ${MAX_CHALLENGE_ANSWER_LENGTH} characters.`,
      );
    }

    const missingWords = challenge.requiredWords.filter(
      (word) => !content.toLocaleLowerCase().includes(word.toLocaleLowerCase()),
    );
    if (missingWords.length > 0) {
      throw new BadRequestException(
        `Include the required words: ${missingWords.join(', ')}.`,
      );
    }

    const source = input.source ?? ChallengeSubmissionSource.HUMAN;
    const existing = await this.prisma.challengeSubmission.findUnique({
      where: {
        challengeId_userId: { challengeId, userId },
      },
      select: { source: true },
    });

    const savedSubmission = await this.prisma.$transaction(async (transaction) => {
      if (
        source === ChallengeSubmissionSource.CLONE &&
        existing?.source !== ChallengeSubmissionSource.CLONE
      ) {
        if (!input.cloneDraftId) {
          throw new BadRequestException(
            'Generate and review a Clone draft before submitting it.',
          );
        }

        const draft = await transaction.challengeCloneDraft.findFirst({
          where: {
            id: input.cloneDraftId,
            challengeId,
            userId,
            usedAt: null,
            expiresAt: { gt: new Date() },
          },
          select: { id: true },
        });
        if (!draft) {
          throw new ConflictException(
            'This Clone draft has expired or was already submitted. Generate a new one.',
          );
        }
        await transaction.challengeCloneDraft.update({
          where: { id: draft.id },
          data: { usedAt: new Date() },
        });
      }

      return transaction.challengeSubmission.upsert({
        where: {
          challengeId_userId: { challengeId, userId },
        },
        create: {
          challengeId,
          userId,
          content,
          source,
          xpAwarded: challenge.xpReward,
        },
        update: { content, source },
        include: submissionInclude,
      });
    });

    const xpAwarded = await this.awardXp({
      clowderId: clowder.id,
      userId,
      amount: challenge.xpReward,
      activityType: 'CHALLENGE_COMPLETION',
      reason: `Completed: ${challenge.title}`,
      sourceKey: `challenge-completion:${challenge.id}:${userId}`,
    });

    const [progress] = await Promise.all([
      this.getPersonalProgress(clowder.id, userId),
    ]);

    return {
      submission: this.serializeSubmission(savedSubmission, userId),
      xpEarned: xpAwarded ? challenge.xpReward : 0,
      personalProgress: progress,
    };
  }

  async generateCloneDraft(
    slug: string,
    challengeId: string,
    userId: string,
  ) {
    const clowder = await this.requireMember(slug, userId);
    const challenge = await this.requireActiveChallenge(
      clowder.id,
      challengeId,
    );
    const content = await this.aiService.generateClowderChallengeAnswer(
      userId,
      challenge,
    );
    const draft = await this.prisma.challengeCloneDraft.create({
      data: {
        challengeId,
        userId,
        content,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      },
      select: { id: true, content: true, expiresAt: true },
    });

    return { ...draft, source: ChallengeSubmissionSource.CLONE };
  }

  async toggleHelpful(
    slug: string,
    challengeId: string,
    submissionId: string,
    userId: string,
  ) {
    const clowder = await this.requireMember(slug, userId);
    await this.requireActiveChallenge(clowder.id, challengeId);
    const submission = await this.prisma.challengeSubmission.findFirst({
      where: { id: submissionId, challengeId },
      select: { id: true, userId: true },
    });
    if (!submission) throw new NotFoundException('Submission not found.');
    if (submission.userId === userId) {
      throw new ForbiddenException('You cannot mark your own answer helpful.');
    }

    const existing = await this.prisma.challengeHelpfulVote.findUnique({
      where: {
        submissionId_userId: { submissionId, userId },
      },
      select: { id: true },
    });
    let helpful: boolean;

    if (existing) {
      await this.prisma.challengeHelpfulVote.delete({
        where: { id: existing.id },
      });
      helpful = false;
    } else {
      try {
        await this.prisma.challengeHelpfulVote.create({
          data: { submissionId, userId },
        });
        helpful = true;
      } catch (error) {
        if (!isUniqueConstraintError(error)) throw error;
        helpful = true;
      }
    }

    let xpAwarded = false;
    if (helpful) {
      const today = utcDayStart();
      const dailyAwards =
        await this.prisma.clowderXpTransaction.count({
          where: {
            clowderId: clowder.id,
            userId: submission.userId,
            activityType: 'CHALLENGE_HELPFUL',
            createdAt: { gte: today },
          },
        });

      if (dailyAwards < DAILY_HELPFUL_REWARD_LIMIT) {
        xpAwarded = await this.awardXp({
          clowderId: clowder.id,
          userId: submission.userId,
          amount: CHALLENGE_REWARDS.helpfulVoteReceived,
          activityType: 'CHALLENGE_HELPFUL',
          reason: 'Received a helpful vote on a challenge answer',
          sourceKey: `challenge-helpful:${submissionId}:${userId}`,
        });
      }

      await this.notificationsService.createNotification({
        userId: submission.userId,
        actorId: userId,
        type: 'SYSTEM',
        title: 'Your answer was marked helpful',
        message: xpAwarded
          ? `You earned ${CHALLENGE_REWARDS.helpfulVoteReceived} XP for helping your Clowder.`
          : 'A member found your challenge answer helpful.',
        referenceId: `challenge-submission:${submissionId}`,
        dedupeKey: `challenge-helpful-notification:${submissionId}:${userId}`,
      });
    }

    const helpfulCount = await this.prisma.challengeHelpfulVote.count({
      where: { submissionId },
    });
    return { helpful, helpfulCount, xpAwarded };
  }

  async toggleReaction(
    slug: string,
    challengeId: string,
    submissionId: string,
    userId: string,
    type: string,
  ) {
    const clowder = await this.requireMember(slug, userId);
    await this.requireActiveChallenge(clowder.id, challengeId);
    if (!(ALLOWED_REACTIONS as readonly string[]).includes(type)) {
      throw new BadRequestException('Choose a supported reaction.');
    }

    const submission = await this.prisma.challengeSubmission.findFirst({
      where: { id: submissionId, challengeId },
      select: { id: true },
    });
    if (!submission) throw new NotFoundException('Submission not found.');

    const existing =
      await this.prisma.challengeSubmissionReaction.findUnique({
        where: {
          submissionId_userId: { submissionId, userId },
        },
        select: { id: true, type: true },
      });
    let reacted = true;

    if (existing?.type === type) {
      await this.prisma.challengeSubmissionReaction.delete({
        where: { id: existing.id },
      });
      reacted = false;
    } else if (existing) {
      await this.prisma.challengeSubmissionReaction.update({
        where: { id: existing.id },
        data: { type },
      });
    } else {
      await this.prisma.challengeSubmissionReaction.create({
        data: { submissionId, userId, type },
      });
    }

    const reactions = await this.prisma.challengeSubmissionReaction.groupBy({
      by: ['type'],
      where: { submissionId },
      _count: { _all: true },
    });

    return {
      reacted,
      type: reacted ? type : null,
      reactions: reactions.map((reaction) => ({
        type: reaction.type,
        count: reaction._count._all,
      })),
    };
  }

  private async ensureTodayChallenge(clowder: {
    id: string;
    name: string;
    description: string | null;
  }) {
    const challengeDate = utcDayStart();
    const where = {
      clowderId_challengeDate: {
        clowderId: clowder.id,
        challengeDate,
      },
    };
    let challenge =
      await this.prisma.dailyClowderChallenge.findUnique({ where });

    if (!challenge) {
      const recent = await this.prisma.dailyClowderChallenge.findMany({
        where: { clowderId: clowder.id },
        orderBy: { challengeDate: 'desc' },
        take: 14,
        select: { title: true },
      });
      const recentTitles = recent.map((item) => item.title);
      let generated;

      try {
        generated = await this.aiService.generateClowderChallenge(
          clowder.name,
          clowder.description,
          recentTitles,
        );
        if (
          recentTitles.some(
            (title) =>
              title.toLocaleLowerCase() ===
              generated.title.toLocaleLowerCase(),
          )
        ) {
          throw new Error('Gemini repeated a recent challenge title.');
        }
      } catch (error) {
        this.logger.warn(
          `Using the daily challenge fallback for ${clowder.id}: ${
            error instanceof Error ? error.message : 'Gemini generation failed'
          }`,
        );
        generated = getFallbackChallenge(
          clowder.name,
          challengeDate,
          recentTitles,
        );
      }

      try {
        challenge = await this.prisma.dailyClowderChallenge.create({
          data: {
            clowderId: clowder.id,
            title: generated.title,
            description: generated.description,
            category: generated.category,
            requiredWords: [...generated.requiredWords],
            xpReward: CHALLENGE_REWARDS.completion,
            source: ChallengeContentSource.SYSTEM,
            challengeDate,
            expiresAt: new Date(challengeDate.getTime() + 86_400_000),
          },
        });
      } catch (error) {
        if (!isUniqueConstraintError(error)) throw error;
        challenge =
          await this.prisma.dailyClowderChallenge.findUnique({ where });
        if (!challenge) throw error;
      }
    }

    await this.notifyMembersAboutChallenge(
      clowder.id,
      clowder.name,
      challenge,
    );
    return challenge;
  }

  private async notifyMembersAboutChallenge(
    clowderId: string,
    clowderName: string,
    challenge: { id: string; title: string },
  ) {
    const members = await this.prisma.clowderMember.findMany({
      where: { clowderId },
      select: { userId: true },
    });

    await Promise.all(
      members.map(({ userId }) =>
        this.notificationsService.createNotification({
          userId,
          type: 'SYSTEM',
          title: `Daily challenge in ${clowderName}`,
          message: challenge.title,
          referenceId: `clowder-challenge:${challenge.id}`,
          dedupeKey: `clowder-challenge:${challenge.id}:${userId}`,
        }),
      ),
    );
  }

  private async requireMember(slug: string, userId: string) {
    const clowder = await this.prisma.clowder.findUnique({
      where: { slug },
      include: {
        members: {
          where: { userId },
          select: { id: true },
        },
      },
    });
    if (!clowder) throw new NotFoundException('Clowder not found.');
    if (clowder.members.length === 0) {
      throw new ForbiddenException(
        'Join this Clowder to view and participate in its challenges.',
      );
    }

    return {
      id: clowder.id,
      name: clowder.name,
      slug: clowder.slug,
      description: clowder.description,
    };
  }

  private async requireAdmin(slug: string, userId: string) {
    const clowder = await this.prisma.clowder.findUnique({
      where: { slug },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        members: {
          where: { userId },
          select: { role: true },
        },
      },
    });
    if (!clowder) throw new NotFoundException('Clowder not found.');
    if (clowder.members[0]?.role !== 'ADMIN') {
      throw new ForbiddenException('Clowder administrator access is required.');
    }
    return {
      id: clowder.id,
      name: clowder.name,
      slug: clowder.slug,
      description: clowder.description,
    };
  }

  private async requireActiveChallenge(
    clowderId: string,
    challengeId: string,
  ) {
    const challenge =
      await this.prisma.dailyClowderChallenge.findFirst({
        where: { id: challengeId, clowderId },
      });
    if (!challenge) throw new NotFoundException('Challenge not found.');
    if (challenge.expiresAt <= new Date()) {
      throw new ConflictException('This daily challenge has expired.');
    }
    return challenge;
  }

  private serializeSubmission(
    submission: SubmissionRecord,
    viewerId: string,
  ) {
    const counts = new Map<string, number>();
    for (const reaction of submission.reactions) {
      counts.set(reaction.type, (counts.get(reaction.type) ?? 0) + 1);
    }

    return {
      id: submission.id,
      userId: submission.userId,
      content: submission.content,
      source: submission.source,
      xpEarned: submission.xpAwarded,
      createdAt: submission.createdAt,
      updatedAt: submission.updatedAt,
      author: this.publicUser(submission.user),
      helpfulCount: submission.helpfulVotes.length,
      hasMarkedHelpful: submission.helpfulVotes.some(
        (vote) => vote.userId === viewerId,
      ),
      reactions: Array.from(counts, ([type, count]) => ({
        type,
        count,
        hasReacted: submission.reactions.some(
          (reaction) =>
            reaction.userId === viewerId && reaction.type === type,
        ),
      })),
    };
  }

  private publicUser(user: {
    id: string;
    username: string;
    displayName: string | null;
    avatarUrl: string | null;
  }) {
    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName || user.username,
      avatarUrl: user.avatarUrl,
    };
  }

  private async awardXp(input: {
    clowderId: string;
    userId: string;
    amount: number;
    activityType: string;
    reason: string;
    sourceKey: string;
  }) {
    let xpBefore: number;
    try {
      xpBefore = await this.prisma.$transaction(async (transaction) => {
        const total = await transaction.clowderXpTransaction.aggregate({
          where: { clowderId: input.clowderId, userId: input.userId },
          _sum: { amount: true },
        });
        await transaction.clowderXpTransaction.create({
          data: input,
        });
        return total._sum.amount ?? 0;
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) return false;
      throw error;
    }

    const previousRank = getRankProgress(xpBefore).rank;
    const newRank = getRankProgress(xpBefore + input.amount).rank;
    if (previousRank !== newRank) {
      await this.notificationsService.createNotification({
        userId: input.userId,
        type: 'SYSTEM',
        title: 'New Clowder rank unlocked',
        message: `You reached ${newRank} in your Clowder.`,
        referenceId: `clowder-rank:${input.clowderId}:${newRank}`,
        dedupeKey: `clowder-rank:${input.clowderId}:${input.userId}:${newRank}`,
      });
    }

    if (input.activityType === 'CHALLENGE_WIN') {
      await this.notificationsService.createNotification({
        userId: input.userId,
        type: 'SYSTEM',
        title: 'Community challenge bonus',
        message: `You earned ${input.amount} bonus XP for your helpful answer.`,
        referenceId: input.sourceKey,
        dedupeKey: `clowder-xp-bonus:${input.sourceKey}`,
      });
    }

    return true;
  }

  private async finalizeExpiredChallenges(clowderId: string) {
    const expired = await this.prisma.dailyClowderChallenge.findMany({
      where: { clowderId, expiresAt: { lte: new Date() } },
      include: {
        submissions: {
          include: {
            user: {
              select: {
                id: true,
                username: true,
              },
            },
            helpfulVotes: { select: { id: true } },
          },
        },
      },
      orderBy: { challengeDate: 'desc' },
      take: 60,
    });

    for (const challenge of expired) {
      const existingAward =
        await this.prisma.clowderXpTransaction.findUnique({
          where: {
            sourceKey: `clowder-challenge-winner:${challenge.id}`,
          },
          select: { id: true },
        });
      if (existingAward) continue;

      const winner = [...challenge.submissions]
        .filter((submission) => submission.helpfulVotes.length > 0)
        .sort(
          (left, right) =>
            right.helpfulVotes.length - left.helpfulVotes.length ||
            left.createdAt.getTime() - right.createdAt.getTime() ||
            left.user.username.localeCompare(right.user.username),
        )[0];
      if (!winner) continue;

      await this.awardXp({
        clowderId,
        userId: winner.userId,
        amount: CHALLENGE_REWARDS.communityWinner,
        activityType: 'CHALLENGE_WIN',
        reason: `Most helpful answer: ${challenge.title}`,
        sourceKey: `clowder-challenge-winner:${challenge.id}`,
      });
    }
  }

  private async getPersonalProgress(clowderId: string, userId: string) {
    const [xp, completedChallenges, submissions] = await Promise.all([
      this.prisma.clowderXpTransaction.aggregate({
        where: { clowderId, userId },
        _sum: { amount: true },
      }),
      this.prisma.challengeSubmission.count({
        where: { userId, challenge: { clowderId } },
      }),
      this.getParticipationStreak(clowderId, userId),
    ]);
    return {
      ...getRankProgress(xp._sum.amount ?? 0),
      completedChallenges,
      participationStreak: submissions,
    };
  }

  private async getParticipationStreak(
    clowderId: string,
    userId: string,
  ) {
    const submissions = await this.prisma.challengeSubmission.findMany({
      where: { userId, challenge: { clowderId } },
      select: { challenge: { select: { challengeDate: true } } },
      orderBy: { challenge: { challengeDate: 'desc' } },
      take: 365,
    });
    const submittedDays = new Set(
      submissions.map((submission) =>
        submission.challenge.challengeDate.toISOString().slice(0, 10),
      ),
    );
    let cursor = utcDayStart();
    let dateKey = cursor.toISOString().slice(0, 10);
    if (!submittedDays.has(dateKey)) {
      cursor.setUTCDate(cursor.getUTCDate() - 1);
      dateKey = cursor.toISOString().slice(0, 10);
    }
    if (!submittedDays.has(dateKey)) return 0;

    let streak = 0;
    while (submittedDays.has(dateKey)) {
      streak += 1;
      cursor.setUTCDate(cursor.getUTCDate() - 1);
      dateKey = cursor.toISOString().slice(0, 10);
    }
    return streak;
  }

}
