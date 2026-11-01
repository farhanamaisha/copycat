
import { apiClient } from "./client";
import type {
  Clowder,
  PaginatedResponse,
  Conversation,
  Message,
  Notification,
  User,
  Post,
} from "@/types";

// ── Clowders ────────────────────────────────────────────────────────────────

export async function getMyClowders(): Promise<Clowder[]> {
  return apiClient.get<Clowder[]>("/clowders/me");
}

export async function getSuggestedClowders(): Promise<Clowder[]> {
  return apiClient.get<Clowder[]>("/clowders/suggested");
}

export async function getClowder(slug: string): Promise<Clowder> {
  return apiClient.get<Clowder>(`/clowders/${slug}`);
}

export async function createClowder(data: {
  name: string;
  description?: string;
  avatarUrl?: string;
}): Promise<Clowder> {
  return apiClient.post<Clowder>("/clowders", data);
}

export async function joinClowder(clowderId: string): Promise<void> {
  return apiClient.post(`/clowders/${clowderId}/join`, {});
}

export async function leaveClowder(clowderId: string): Promise<void> {
  return apiClient.delete(`/clowders/${clowderId}/leave`);
}

export async function searchClowders(
  query: string
): Promise<PaginatedResponse<Clowder>> {
  return apiClient.get<PaginatedResponse<Clowder>>(
    `/clowders/search?q=${encodeURIComponent(query)}`
  );
}

// ── Messages ────────────────────────────────────────────────────────────────

export async function getConversations(): Promise<Conversation[]> {
  return apiClient.get<Conversation[]>("/messages/conversations");
}

export async function getMessages(conversationId: string): Promise<Message[]> {
  return apiClient.get<Message[]>(`/messages/${conversationId}`);
}

export async function sendMessage(data: {
  recipientId: string;
  content: string;
}): Promise<Message> {
  return apiClient.post<Message>("/messages", data);
}

// ── Notifications ───────────────────────────────────────────────────────────

export async function getNotifications(): Promise<Notification[]> {
  return apiClient.get<Notification[]>("/notifications");
}

export async function markNotificationRead(id: string): Promise<void> {
  return apiClient.patch(`/notifications/${id}/read`, {});
}

export async function markAllNotificationsRead(): Promise<void> {
  return apiClient.post("/notifications/read-all", {});
}

// ── Search ──────────────────────────────────────────────────────────────────

export async function globalSearch(query: string): Promise<{
  users: User[];
  posts: Post[];
  clowders: Clowder[];
}> {
  return apiClient.get(`/search?q=${encodeURIComponent(query)}`);
}
