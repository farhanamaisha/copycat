
import { BadRequestException } from '@nestjs/common';
import { TrainingService } from './training.service';
import { PrismaService } from '../prisma/prisma.service';
import { AiService } from '../ai/ai.service';
import { NotificationsService } from '../notifications/notifications.service';

describe('TrainingService - Training Data Quality Gate', () => {
  let service: TrainingService;
  let prisma: any;
  let aiService: any;
  let notificationsService: any;

  const validResponse = 'I prefer thoughtful and detailed answers.';

  beforeEach(() => {
    prisma = {
      trainingSession: {
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn(),
      },
      clone: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      cloneMemory: {
        create: jest.fn(),
      },
      traitScore: {
        update: jest.fn(),
        create: jest.fn(),
      },
    };

    aiService = {
      analyzeTrainingResponse: jest.fn(),
    };

    notificationsService = {
      createNotification: jest.fn(),
    };

    service = new TrainingService(
      prisma as PrismaService,
      aiService as AiService,
      notificationsService as NotificationsService,
    );
  });

  describe('validateResponse', () => {
    it('accepts a valid response and trims whitespace', () => {
      const result = (service as any).validateResponse(
        `  ${validResponse}  `,
      );

      expect(result).toBe(validResponse);
    });

    it('rejects responses shorter than 20 characters', () => {
      expect(() =>
        (service as any).validateResponse('I like cats'),
      ).toThrow(BadRequestException);
    });

    it('rejects responses with fewer than three words', () => {
      expect(() =>
        (service as any).validateResponse(
          'Extraordinarily detailed',
        ),
      ).toThrow(BadRequestException);
    });

    it('rejects responses containing excessive repeated characters', () => {
      const repeatedResponse =
        'aaaaaaaaaa aaaaaaaaaa aaaaaaaaaa';

      expect(() =>
        (service as any).validateResponse(repeatedResponse),
      ).toThrow(BadRequestException);
    });

    it('accepts long meaningful responses with naturally repeated letters', () => {
      const detailedResponse =
        'I enjoy sharing meals with my family because cooking gives us a reason to slow down and talk about our day. I prefer rice with savory dishes, but I also enjoy desserts and trying new restaurants. On weekends I might choose homemade biriyani, fresh fruit, or something from a local cafe, depending on my mood and company.';

      expect(
        (service as any).validateResponse(detailedResponse),
      ).toBe(detailedResponse);
    });

    it('rejects responses exceeding 5000 characters', () => {
      const longResponse = 'word '.repeat(1100);

      expect(() =>
        (service as any).validateResponse(longResponse),
      ).toThrow(BadRequestException);
    });
  });

  describe('checkDuplicateResponse', () => {
    it('rejects a response already used in a recent session', async () => {
      prisma.trainingSession.findMany.mockResolvedValue([
        { response: validResponse },
      ]);

      await expect(
        (service as any).checkDuplicateResponse(
          'user-1',
          validResponse,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('allows a new response', async () => {
      prisma.trainingSession.findMany.mockResolvedValue([]);

      await expect(
        (service as any).checkDuplicateResponse(
          'user-1',
          validResponse,
        ),
      ).resolves.toBeUndefined();
    });
  });

  describe('submitTrainingSession', () => {
    it('rejects invalid input before calling the AI service', async () => {
      await expect(
        service.submitTrainingSession(
          'user-1',
          'Describe yourself',
          'I like cats',
        ),
      ).rejects.toThrow(BadRequestException);

      expect(
        aiService.analyzeTrainingResponse,
      ).not.toHaveBeenCalled();
    });

    it('rejects low-quality AI training data without saving a session', async () => {
      prisma.clone.findUnique.mockResolvedValue({
        id: 'clone-1',
        personalityProgress: 10,
        traits: [],
      });

      aiService.analyzeTrainingResponse.mockResolvedValue({
        quality: 'low',
        analysis: 'The response lacks meaningful detail.',
        traitDeltas: {},
        memory: null,
        memoryImportance: 0,
      });

      await expect(
        service.submitTrainingSession(
          'user-1',
          'Describe your personality',
          validResponse,
        ),
      ).rejects.toThrow(BadRequestException);

      expect(
        prisma.trainingSession.create,
      ).not.toHaveBeenCalled();

      expect(
        prisma.cloneMemory.create,
      ).not.toHaveBeenCalled();

      expect(
        notificationsService.createNotification,
      ).not.toHaveBeenCalled();
    });

    it('saves accepted training responses and summaries as Clone memories', async () => {
      const foodResponse =
        'I love biriyani, desserts, fast food, and rice.';
      prisma.clone.findUnique
        .mockResolvedValueOnce({
          id: 'clone-1',
          personalityProgress: 10,
          traits: [],
        })
        .mockResolvedValueOnce({
          id: 'clone-1',
          trainingCount: 1,
          personalityProgress: 10.5,
          traits: [],
        });
      prisma.trainingSession.create.mockResolvedValue({
        id: 'session-1',
        createdAt: new Date(),
        traitsImproved: [],
      });
      prisma.clone.update.mockResolvedValue({});
      aiService.analyzeTrainingResponse.mockResolvedValue({
        quality: 'medium',
        analysis: 'The user enjoys several comfort foods.',
        traitDeltas: {},
        memory: null,
        memoryImportance: 1,
      });
      notificationsService.createNotification.mockResolvedValue({});

      await service.submitTrainingSession(
        'user-1',
        'What foods do you enjoy?',
        foodResponse,
      );

      expect(prisma.cloneMemory.create).toHaveBeenCalledWith({
        data: {
          cloneId: 'clone-1',
          memory: [
            'Training prompt: What foods do you enjoy?',
            `Training response: ${foodResponse}`,
            'Gemini summary: The user enjoys several comfort foods.',
          ].join('\n'),
          importance: 1,
        },
      });
    });
  });

  describe('getMyClone confidence', () => {
    it('surfaces confidence and readiness based on accepted training quality', async () => {
      prisma.clone.findUnique.mockResolvedValue({
        id: 'clone-1',
        trainingCount: 5,
        traits: [{ id: 'trait-1', name: 'Empathy', value: 60 }],
      });
      prisma.trainingSession.findMany.mockResolvedValue(
        Array.from({ length: 5 }, () => ({
          analysis: JSON.stringify({ quality: 'high' }),
        })),
      );

      const clone = await service.getMyClone('user-1');

      expect(clone.confidenceScore).toBe(64);
      expect(clone.isReady).toBe(true);
      expect(clone.traits[0].confidence).toBe(64);
    });

    it('keeps new clones in a learning state without training evidence', async () => {
      prisma.clone.findUnique.mockResolvedValue({
        id: 'clone-1',
        trainingCount: 0,
        traits: [],
      });

      const clone = await service.getMyClone('user-1');

      expect(clone.confidenceScore).toBe(0);
      expect(clone.isReady).toBe(false);
    });
  });
});
