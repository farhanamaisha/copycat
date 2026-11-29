import {
  expect,
  test,
  type APIRequestContext,
} from '@playwright/test';

const apiUrl = process.env.E2E_API_URL;
const email = process.env.E2E_EMAIL;
const password = process.env.E2E_PASSWORD;
const recipientId = process.env.E2E_RECIPIENT_ID;
const enabled = Boolean(apiUrl && email && password);

test.describe('Copy Cat API user flows', () => {
  test.skip(
    !enabled,
    'Set E2E_API_URL, E2E_EMAIL, and E2E_PASSWORD to run live flow tests.',
  );

  let api!: APIRequestContext;
  let token: string;

  test.beforeAll(async ({ playwright }) => {
    api = await playwright.request.newContext({
      baseURL: apiUrl,
      extraHTTPHeaders: { 'Content-Type': 'application/json' },
    });

    const response = await api.post('/auth/login', {
      data: { email, password },
    });
    expect(response.ok()).toBe(true);

    const result = (await response.json()) as {
      accessToken: string;
    };
    expect(result.accessToken).toBeTruthy();
    token = result.accessToken;
  });

  test.afterAll(async () => {
    await api.dispose();
  });

  function authHeaders() {
    return { Authorization: `Bearer ${token}` };
  }

  test('authenticates and reads the protected profile', async () => {
    const response = await api.get('/auth/profile', {
      headers: authHeaders(),
    });
    expect(response.ok()).toBe(true);
    expect((await response.json()).user.userId).toBeTruthy();
  });

  test('sends a message to the trained clone', async () => {
    const response = await api.post('/ai/clone/chat', {
      headers: authHeaders(),
      data: { message: 'What kind of answers do you enjoy giving?' },
    });
    expect(response.ok()).toBe(true);

    const result = (await response.json()).data;
    expect(result.reply).toBeTruthy();
    expect(result.cloneId).not.toBe('none');
  });

  test('accepts a unique, detailed training response', async () => {
    const response = await api.post('/training/submit', {
      headers: authHeaders(),
      data: {
        prompt: 'Describe a meaningful way you spend a quiet weekend.',
        response: `When I have a quiet weekend, I usually visit a local cafe, read a chapter of a history book, and call my cousin to catch up. I like plans that leave room for curiosity, but I also value having time alone to recharge. I remember a rainy Saturday in ${new Date().toISOString()} when I spent the afternoon cooking with my family, and that balance felt just right.`,
      },
    });

    expect(response.ok()).toBe(true);
    const result = (await response.json()).data;
    expect(result.session.quality).not.toBe('low');
    expect(result.clone.confidenceScore).toBeGreaterThanOrEqual(0);
  });

  test('creates a post, reacts, comments, and reacts to the comment', async () => {
    const created = await api.post('/posts', {
      headers: authHeaders(),
      data: {
        content: `Playwright social flow ${new Date().toISOString()}`,
        tags: ['e2e'],
      },
    });
    expect(created.ok()).toBe(true);
    const post = (await created.json()) as { id: string };

    try {
      const postReaction = await api.post(
        `/posts/${post.id}/reaction`,
        { headers: authHeaders(), data: { type: '🔥' } },
      );
      expect(postReaction.ok()).toBe(true);
      expect((await postReaction.json()).reactionType).toBe('🔥');

      const createdComment = await api.post(
        `/posts/${post.id}/comments`,
        {
          headers: authHeaders(),
          data: { content: 'A focused end-to-end comment.' },
        },
      );
      expect(createdComment.ok()).toBe(true);
      const comment = (await createdComment.json()) as { id: string };

      const commentReaction = await api.post(
        `/posts/${post.id}/comments/${comment.id}/reaction`,
        { headers: authHeaders(), data: { type: '❤️' } },
      );
      expect(commentReaction.ok()).toBe(true);
      expect((await commentReaction.json()).reactionType).toBe('❤️');
    } finally {
      await api.delete(`/posts/${post.id}`, {
        headers: authHeaders(),
      });
    }
  });

  test('sends a direct message and lists the 1:1 thread', async () => {
    test.skip(!recipientId, 'Set E2E_RECIPIENT_ID to run direct-message flow.');

    const sent = await api.post('/messages', {
      headers: authHeaders(),
      data: {
        recipientId,
        content: `Playwright DM ${new Date().toISOString()}`,
      },
    });
    expect(sent.ok()).toBe(true);

    const conversations = await api.get('/messages/conversations', {
      headers: authHeaders(),
    });
    expect(conversations.ok()).toBe(true);
    expect(
      (await conversations.json()).some(
        (conversation: { id: string; type: string }) =>
          conversation.id === recipientId && conversation.type === 'direct',
      ),
    ).toBe(true);
  });
});
