// apps/backend/src/ai/ai.service.spec.ts

import { AiService } from './ai.service';
import { PrismaService } from '../prisma/prisma.service';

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
      memories: [],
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
      clone: { findUnique: jest.fn().mockResolvedValue(clone) },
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
        'Hello',
        'clone-owner',
      );

      expect(prisma.clone.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { userId: 'clone-owner' } }),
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
    } finally {
      if (previousApiKey === undefined) {
        delete process.env.GEMINI_API_KEY;
      } else {
        process.env.GEMINI_API_KEY = previousApiKey;
      }
    }
  });
});
