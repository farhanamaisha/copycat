
import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AiService } from '../ai/ai.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class TrainingService {
  private readonly MIN_RESPONSE_LENGTH = 20;
  private readonly MAX_RESPONSE_LENGTH = 5000;
  private readonly DUPLICATE_CHECK_LIMIT = 50;
  private readonly READINESS_MINIMUM_SESSIONS = 5;

  private readonly qualityConfidence: Record<string, number> = {
    low: 0,
    medium: 0.75,
    high: 0.9,
    excellent: 1,
  };

  constructor(
    private readonly prisma: PrismaService,
    private readonly aiService: AiService,
    private readonly notificationsService: NotificationsService,
  ) {}

  private validateResponse(response: string): string {
    const cleanedResponse = response.trim();

    if (cleanedResponse.length < this.MIN_RESPONSE_LENGTH) {
      throw new BadRequestException(
        `Training response must contain at least ${this.MIN_RESPONSE_LENGTH} characters.`,
      );
    }

    if (cleanedResponse.length > this.MAX_RESPONSE_LENGTH) {
      throw new BadRequestException(
        `Training response cannot exceed ${this.MAX_RESPONSE_LENGTH} characters.`,
      );
    }

    const normalized = cleanedResponse.replace(/\s+/g, ' ').toLowerCase();
    const words = normalized.split(' ');

    if (words.length < 3) {
      throw new BadRequestException(
        'Please provide a meaningful response with at least three words.',
      );
    }

    const charactersOnly = normalized.replace(/[^a-z0-9]/g, '');

    if (charactersOnly.length >= 20) {
      const uniqueCharacters = new Set(charactersOnly).size;
      const diversity = uniqueCharacters / charactersOnly.length;

      if (diversity < 0.15) {
        throw new BadRequestException(
          'Your response contains too many repeated characters. Please provide meaningful training data.',
        );
      }
    }

    return cleanedResponse;
  }

  private async checkDuplicateResponse(
    userId: string,
    response: string,
  ): Promise<void> {
    const recentSessions = await this.prisma.trainingSession.findMany({
      where: { userId },
      select: { response: true },
      orderBy: { createdAt: 'desc' },
      take: this.DUPLICATE_CHECK_LIMIT,
    });

    const normalizedResponse = response
      .trim()
      .replace(/\s+/g, ' ')
      .toLowerCase();

    const isDuplicate = recentSessions.some(
      (session) =>
        session.response.trim().replace(/\s+/g, ' ').toLowerCase() ===
        normalizedResponse,
    );

    if (isDuplicate) {
      throw new BadRequestException(
        'This response has already been used in a recent training session. Please provide a new response.',
      );
    }
  }

  async submitTrainingSession(
    userId: string,
    prompt: string,
    response: string,
  ) {
    // Validate training input before processing.
    const cleanedResponse = this.validateResponse(response);

    // Reject duplicate training responses.
    await this.checkDuplicateResponse(userId, cleanedResponse);

    // Get the user's Clone.
    const clone = await this.prisma.clone.findUnique({
      where: { userId },
      include: { traits: true },
    });

    if (!clone) {
      throw new NotFoundException(
        'Clone not found. Please create your Clone first.',
      );
    }

    // Analyze valid training data with Gemini.
    const analysis = await this.aiService.analyzeTrainingResponse(
      prompt,
      cleanedResponse,
    );

    // Reject low-quality training data.
    if (analysis.quality === 'low') {
      throw new BadRequestException(
        'Training quality is too low. Please provide a more detailed and meaningful response.',
      );
    }

    const pointsEarned =
      analysis.quality === 'excellent'
        ? 10
        : analysis.quality === 'high'
          ? 7
          : 4;

    // Only high-confidence training updates Clone traits.
    const canUpdateTraits =
      analysis.quality === 'excellent' || analysis.quality === 'high';

    const approvedTraitDeltas = canUpdateTraits
      ? analysis.traitDeltas
      : {};

    // Save the accepted training session.
    const session = await this.prisma.trainingSession.create({
      data: {
        userId,
        prompt,
        response: cleanedResponse,
        analysis: JSON.stringify({
          summary: analysis.analysis,
          quality: analysis.quality,
        }),
        pointsEarned,
        traitsImproved: {
          create: Object.entries(approvedTraitDeltas)
            .filter(([, delta]) => delta !== 0)
            .map(([traitName, delta]) => ({
              traitName,
              delta,
            })),
        },
      },
      include: { traitsImproved: true },
    });

    // Save important memories only from high-quality training.
    if (canUpdateTraits && analysis.memory) {
      await this.prisma.cloneMemory.create({
        data: {
          cloneId: clone.id,
          memory: analysis.memory,
          importance: analysis.memoryImportance,
        },
      });
    }

    // Update Clone traits only when training quality is high or excellent.
    for (const [traitName, delta] of Object.entries(approvedTraitDeltas)) {
      if (delta === 0) continue;

      const existing = clone.traits.find(
        (trait) => trait.name === traitName,
      );

      if (existing) {
        await this.prisma.traitScore.update({
          where: { id: existing.id },
          data: {
            value: Math.min(100, Math.max(0, existing.value + delta)),
          },
        });
      } else {
        await this.prisma.traitScore.create({
          data: {
            cloneId: clone.id,
            name: traitName,
            value: Math.min(100, Math.max(0, delta)),
          },
        });
      }
    }

    // Update Clone training progress.
    const progressIncrease =
      analysis.quality === 'excellent'
        ? 2
        : analysis.quality === 'high'
          ? 1
          : 0.5;

    const newProgress = Math.min(
      100,
      clone.personalityProgress + progressIncrease,
    );

    await this.prisma.clone.update({
      where: { id: clone.id },
      data: {
        trainingCount: { increment: 1 },
        personalityProgress: newProgress,
        lastActive: new Date(),
      },
    });

    // Fetch updated Clone.
    const updatedClone = await this.prisma.clone.findUnique({
      where: { id: clone.id },
      include: { traits: true },
    });

    if (!updatedClone) {
      throw new NotFoundException(
        'Clone was not found after the training session was saved.',
      );
    }

    const cloneWithConfidence = await this.addConfidenceScore(
      updatedClone,
      userId,
    );

    // Create training completion notification.
    await this.notificationsService.createNotification({
      userId,
      type: 'TRAINING_COMPLETE',
      title: 'Training complete',
      message: `Your Clone completed a training session and earned ${pointsEarned} points.`,
      referenceId: session.id,
    });

    return {
      session: {
        id: session.id,
        prompt,
        userResponse: cleanedResponse,
        aiAnalysis: analysis.analysis,
        traitDeltas: approvedTraitDeltas,
        pointsEarned,
        quality: analysis.quality,
        createdAt: session.createdAt,
      },
      clone: cloneWithConfidence,
    };
  }

  async getTrainingSessions(userId: string) {
    const sessions = await this.prisma.trainingSession.findMany({
      where: { userId },
      include: { traitsImproved: true },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    return sessions.map((session) => {
      const analysisData = session.analysis
        ? (JSON.parse(session.analysis) as {
            summary: string;
            quality: string;
          })
        : { summary: '', quality: 'medium' };

      return {
        id: session.id,
        prompt: session.prompt,
        userResponse: session.response,
        aiAnalysis: analysisData.summary,
        quality: analysisData.quality,
        traitDeltas: session.traitsImproved.reduce<Record<string, number>>(
          (acc, trait) => ({
            ...acc,
            [trait.traitName]: trait.delta,
          }),
          {},
        ),
        pointsEarned: session.pointsEarned,
        createdAt: session.createdAt,
      };
    });
  }

  async getMyClone(userId: string) {
    const clone = await this.prisma.clone.findUnique({
      where: { userId },
      include: { traits: true },
    });

    if (!clone) {
      throw new NotFoundException('Clone not found.');
    }

    return this.addConfidenceScore(clone, userId);
  }

  private async addConfidenceScore<
    T extends {
      trainingCount: number;
      traits: Array<{ name: string }>;
    },
  >(clone: T, userId: string) {
    const sessions = await this.prisma.trainingSession.findMany({
      where: { userId },
      select: { analysis: true },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    const sessionQuality = sessions.map((session) => {
      if (!session.analysis) return this.qualityConfidence.medium;

      try {
        const analysis = JSON.parse(session.analysis) as {
          quality?: string;
        };
        return this.qualityConfidence[analysis.quality ?? 'medium'] ??
          this.qualityConfidence.medium;
      } catch {
        return this.qualityConfidence.medium;
      }
    });

    const averageQuality = sessionQuality.length
      ? sessionQuality.reduce((total, quality) => total + quality, 0) /
        sessionQuality.length
      : 0;
    const confidenceScore = Math.round(
      (clone.trainingCount / (clone.trainingCount + 2)) *
        averageQuality *
        100,
    );

    return {
      ...clone,
      confidenceScore,
      isReady:
        clone.trainingCount >= this.READINESS_MINIMUM_SESSIONS &&
        confidenceScore >= 60,
      traits: clone.traits.map((trait) => ({
        ...trait,
        confidence: confidenceScore,
      })),
    };
  }
}
