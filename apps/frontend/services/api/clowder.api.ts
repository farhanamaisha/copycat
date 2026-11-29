
import { apiClient } from "./client";
import type {
  Clowder,
  PaginatedResponse,
  Conversation,
  Message,
  Notification,
  User,
  Post,
  ClowderMember,
  ClowderMemberRole,
} from "@/types";

// ── Clowders ────────────────────────────────────────────────────────────────

interface ClowderResponse
  extends Omit<
    Clowder,
    | "creatorId"
    | "memberCount"
    | "membersCount"
    | "isMember"
    | "isCreator"
    | "role"
    | "isJoined"
  > {
  creatorId?: string | null;
  memberCount?: number;
  membersCount?: number;
  isMember?: boolean;
  isCreator?: boolean;
  role?: ClowderMemberRole | null;
  isJoined?: boolean;
  _count?: { members: number };
}

function mapClowder(response: ClowderResponse): Clowder {
  const memberCount =
    response.memberCount ?? response.membersCount ?? response._count?.members;
  const isMember = response.isMember ?? response.isJoined;

  if (typeof isMember !== "boolean" || typeof response.isCreator !== "boolean") {
    throw new Error(
      `Clowder "${response.name}" is missing membership status from the backend.`,
    );
  }
  if (typeof memberCount !== "number") {
    throw new Error(`Clowder "${response.name}" is missing its member count.`);
  }
  if (isMember && !response.role) {
    throw new Error(`Clowder "${response.name}" is missing your member role.`);
  }
  if (!isMember && response.role) {
    throw new Error(`Clowder "${response.name}" has a role for a non-member.`);
  }

  return {
    id: response.id,
    name: response.name,
    slug: response.slug,
    description: response.description,
    avatarUrl: response.avatarUrl,
    creatorId: response.creatorId ?? null,
    memberCount,
    membersCount: memberCount,
    isMember,
    isCreator: response.isCreator,
    role: response.role ?? null,
    isJoined: isMember,
    createdAt: response.createdAt,
  };
}

export async function getMyClowders(): Promise<Clowder[]> {
  const clowders = await apiClient.get<ClowderResponse[]>("/clowders/me");
  return clowders.map(mapClowder);
}

export async function getUserClowders(userId: string): Promise<Clowder[]> {
  const clowders = await apiClient.get<ClowderResponse[]>(
    `/clowders/user/${encodeURIComponent(userId)}`,
  );
  return clowders.map(mapClowder);
}

export async function getSuggestedClowders(): Promise<Clowder[]> {
  const clowders =
    await apiClient.get<ClowderResponse[]>("/clowders/suggested");
  return clowders.map(mapClowder);
}

export async function getClowder(slug: string): Promise<Clowder> {
  const clowder = await apiClient.get<ClowderResponse>(
    `/clowders/${encodeURIComponent(slug)}`,
  );
  return mapClowder(clowder);
}

export async function getClowderMembers(
  slug: string,
): Promise<ClowderMember[]> {
  return apiClient.get<ClowderMember[]>(
    `/clowders/${encodeURIComponent(slug)}/members`,
  );
}

export async function createClowder(data: {
  name: string;
  description?: string;
  avatarUrl?: string;
}): Promise<Clowder> {
  const clowder = await apiClient.post<ClowderResponse>("/clowders", data);
  return mapClowder(clowder);
}

export async function joinClowder(clowderId: string): Promise<Clowder> {
  const clowder = await apiClient.post<ClowderResponse>(
    `/clowders/${encodeURIComponent(clowderId)}/join`,
    {},
  );
  return mapClowder(clowder);
}

export async function leaveClowder(clowderId: string): Promise<Clowder> {
  const clowder = await apiClient.delete<ClowderResponse>(
    `/clowders/${encodeURIComponent(clowderId)}/leave`,
  );
  return mapClowder(clowder);
}

export async function updateClowder(
  slug: string,
  data: {
    name?: string;
    description?: string | null;
    avatarUrl?: string | null;
  },
): Promise<Clowder> {
  const clowder = await apiClient.patch<ClowderResponse>(
    `/clowders/${encodeURIComponent(slug)}`,
    data,
  );
  return mapClowder(clowder);
}

export async function updateClowderMemberRole(
  slug: string,
  userId: string,
  role: ClowderMemberRole,
): Promise<{ clowder: Clowder; members: ClowderMember[] }> {
  const result = await apiClient.patch<{
    clowder: ClowderResponse;
    members: ClowderMember[];
  }>(
    `/clowders/${encodeURIComponent(slug)}/members/${encodeURIComponent(userId)}/role`,
    { role },
  );
  return { ...result, clowder: mapClowder(result.clowder) };
}

export async function removeClowderMember(
  slug: string,
  userId: string,
): Promise<{ clowder: Clowder; members: ClowderMember[] }> {
  const result = await apiClient.delete<{
    clowder: ClowderResponse;
    members: ClowderMember[];
  }>(
    `/clowders/${encodeURIComponent(slug)}/members/${encodeURIComponent(userId)}`,
  );
  return { ...result, clowder: mapClowder(result.clowder) };
}

export async function searchClowders(
  query: string
): Promise<PaginatedResponse<Clowder>> {
  const clowders = await apiClient.get<ClowderResponse[]>(
    `/clowders/search?q=${encodeURIComponent(query)}`
  );
  const data = clowders.map(mapClowder);
  return {
    data,
    total: data.length,
    page: 1,
    limit: data.length,
    hasMore: false,
  };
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
