// apps/backend/src/ai/ai.service.spec.ts

import { AiService } from './ai.service';
import { PrismaService } from '../prisma/prisma.service';
import { ForbiddenException } from '@nestjs/common';

const mockGenerateContent = jest.fn();

jest.mock('@google/generative-ai', () => ({
  GoogleGenerativeAI: jest.fn().mockImplementation(() => ({
    getGenerativeModel: jest.fn(() => ({
      generateContent: mockGenerateContent,
    })),
  })),
}));

describe('AiService', () => {
  it('throws when GEMINI_API_KEY is missing', () => {
    delete process.env.GEMINI_API_KEY;

    expect(() => new AiService({} as PrismaService)).toThrow(
      'GEMINI_API_KEY is not set in environment variables.',
    );
  });

  it('saves remote Clone chats under the requester and returns persisted messages', async () => {
    const previousApiKey = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = 'test-key';
    mockGenerateContent.mockResolvedValue({
      response: { text: () => 'A saved reply.' },
    });

    const clone = {
      id: 'target-clone',
      userId: 'clone-owner',
      name: 'Target Clone',
      user: { displayName: 'Owner', username: 'owner' },
      traits: [],
      memories: [
        {
          memory: "The user's favorite singer is Taylor Swift.",
          importance: 4,
        },
        {
          memory: "User's favorite footballer is Neymar.",
          importance: 4,
        },
      ],
      personalityProgress: 50,
      intelligenceScore: 60,
      mood: 'curious',
      level: 2,
    };
    const transaction = {
      chatConversation: {
        upsert: jest.fn().mockResolvedValue({ id: 'saved-thread' }),
      },
      chatMessage: {
        create: jest.fn(
          (args: {
            data: { role: string; content: string; createdAt: Date };
          }) =>
            Promise.resolve({
              id:
                args.data.role === 'USER'
                  ? 'saved-user-message'
                  : 'saved-clone-message',
              content: args.data.content,
              createdAt: args.data.createdAt,
            }),
        ),
      },
    };
    const prisma = {
      connection: {
        findFirst: jest.fn().mockResolvedValue({ id: 'accepted-connection' }),
      },
      clone: { findUnique: jest.fn().mockResolvedValue(clone) },
      trainingSession: {
        findMany: jest.fn().mockResolvedValue([
          {
            prompt: 'whats food you like most',
            response:
              'i like biriyani and desserts and honestly all the fast foods i like to eat rice regularly',
            analysis:
              '{"summary":"The user enjoys comfort foods.","quality":"medium"}',
          },
        ]),
      },
      chatConversation: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn(
        (callback: (client: typeof transaction) => Promise<unknown>) =>
          callback(transaction),
      ),
    };

    try {
      const service = new AiService(prisma as unknown as PrismaService);
      const result = await service.chatWithClone(
        'requester',
        'What food do I like?',
        'clone-owner',
      );

      expect(prisma.clone.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { userId: 'clone-owner' } }),
      );
      expect(prisma.trainingSession.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 'clone-owner' },
        }),
      );
      expect(transaction.chatConversation.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            userId_cloneId: {
              userId: 'requester',
              cloneId: 'target-clone',
            },
          },
        }),
      );
      expect(result.conversationId).toBe('saved-thread');
      expect(result.userMessage.id).toBe('saved-user-message');
      expect(result.cloneMessage.content).toBe('A saved reply.');
      expect(mockGenerateContent).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            text: expect.stringContaining(
              'i like biriyani and desserts and honestly all the fast foods i like to eat rice regularly',
            ),
          }),
        ]),
      );
      const generatedPrompt = mockGenerateContent.mock.calls.at(-1)?.[0][0]
        .text as string;
      expect(generatedPrompt).not.toContain('Taylor Swift');
      expect(generatedPrompt).not.toContain('Neymar');
    } finally {
      if (previousApiKey === undefined) {
        delete process.env.GEMINI_API_KEY;
      } else {
        process.env.GEMINI_API_KEY = previousApiKey;
      }
    }
  });

  it('blocks chatting with another user’s Clone without an accepted connection', async () => {
    const previousApiKey = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = 'test-key';
    const prisma = {
      connection: { findFirst: jest.fn().mockResolvedValue(null) },
      clone: { findUnique: jest.fn() },
    };

    try {
      const service = new AiService(prisma as unknown as PrismaService);
      await expect(
        service.chatWithClone('requester', 'Hello', 'clone-owner'),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(prisma.clone.findUnique).not.toHaveBeenCalled();
    } finally {
      if (previousApiKey === undefined) {
        delete process.env.GEMINI_API_KEY;
      } else {
        process.env.GEMINI_API_KEY = previousApiKey;
      }
    }
  });
});
