// apps/frontend/services/api/ai.api.ts

import { apiClient, extractApiErrorMessage } from "./client";

const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

if (!BASE_URL) {
  throw new Error('NEXT_PUBLIC_API_URL is not set.');
}

function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('accessToken');
}

export interface CloneChatResponse {
  success: boolean;
  data: {
    reply: string;
    cloneId: string;
    conversationId: string;
    userMessage: {
      id: string;
      content: string;
      createdAt: string;
    };
    cloneMessage: {
      id: string;
      content: string;
      createdAt: string;
    };
  };
}

export interface CloneChatMessage {
  id: string;
  from: "user" | "clone";
  text: string;
  createdAt: string;
}

export interface CloneChatConversation {
  id: string;
  cloneId: string;
  cloneOwnerId: string;
  cloneName: string;
  cloneAvatarUrl: string | null;
  cloneAvatarConfig: string | null;
  ownerUsername: string;
  ownerName: string;
  ownerAvatarUrl: string | null;
  isOwnClone: boolean;
  lastMessage: string | null;
  lastMessageAt: string | null;
  updatedAt: string;
}

/**
 * Send a message to the user's Clone and get an AI-generated reply.
 * Requires the user to be logged in (reads JWT from localStorage).
 */
export async function chatWithClone(message: string): Promise<CloneChatResponse> {
  const token = getToken();

  if (!token) {
    throw new Error('You must be logged in to chat with your Clone.');
  }

  const response = await fetch(`${BASE_URL}/ai/clone/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ message }),
  });

  const text = await response.text();

  let json: CloneChatResponse;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`Server error ${response.status}: ${text.slice(0, 150)}`);
  }

  if (!response.ok) {
    throw new Error(
      extractApiErrorMessage(json) ??
        `Request failed with status ${response.status}`,
    );
  }

  return json;
}

export async function chatWithPublicClone(
  cloneOwnerId: string,
  message: string,
): Promise<CloneChatResponse> {
  return apiClient.post<CloneChatResponse>(
    `/ai/clone/${encodeURIComponent(cloneOwnerId)}/chat`,
    { message },
  );
}

export async function getCloneChatHistory(
  cloneOwnerId: string,
): Promise<CloneChatMessage[]> {
  return apiClient.get<CloneChatMessage[]>(
    `/ai/clone/${encodeURIComponent(cloneOwnerId)}/history`,
  );
}

export async function getCloneConversations(): Promise<
  CloneChatConversation[]
> {
  return apiClient.get<CloneChatConversation[]>("/ai/clone/conversations");
}