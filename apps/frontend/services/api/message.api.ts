import { apiClient } from "./client";

export interface MessageUser {
  id: string;
  username: string;
  displayName: string;
  email?: string;
  avatarUrl?: string | null;
  bio?: string | null;
}

export interface Conversation {
  id: string;
  type: "direct";
  participant: MessageUser;
  lastMessage: {
    id: string;
    senderId: string;
    content: string;
    createdAt: string;
    isRead: boolean;
  } | null;
  unreadCount: number;
  updatedAt: string;
}

export interface DirectMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  senderUsername: string;
  senderAvatar: string | null;
  content: string;
  type: string;
  attachments: unknown[];
  reactions: unknown[];
  isRead: boolean;
  isEdited: boolean;
  createdAt: string;
  updatedAt: string;
}

export async function getConversations(): Promise<Conversation[]> {
  return apiClient.get<Conversation[]>("/messages/conversations");
}

export async function openConversation(
  recipientId: string,
): Promise<Conversation> {
  return apiClient.post<Conversation>("/messages/conversations", {
    recipientId,
  });
}

export async function deleteDirectConversation(
  conversationId: string,
): Promise<void> {
  await apiClient.delete(
    `/messages/conversations/${encodeURIComponent(conversationId)}`,
  );
}

export async function getMessages(
  conversationId: string,
): Promise<DirectMessage[]> {
  return apiClient.get<DirectMessage[]>(
    `/messages/${encodeURIComponent(conversationId)}`,
  );
}

export async function sendMessage(
  recipientId: string,
  content: string,
): Promise<DirectMessage> {
  return apiClient.post<DirectMessage>("/messages", {
    recipientId,
    content,
  });
}

export async function deleteDirectMessage(
  conversationId: string,
  messageId: string,
): Promise<void> {
  await apiClient.delete(
    `/messages/${encodeURIComponent(conversationId)}/${encodeURIComponent(messageId)}`,
  );
}