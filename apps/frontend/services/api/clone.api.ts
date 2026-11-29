// apps/frontend/services/api/clone.api.ts

import { apiClient } from "./client";
import type { Clone } from "@/types";
import type {
  CloneAvatarCatalog,
  CloneAvatarConfig,
  CloneAvatarResponse,
} from "@/types/clone-avatar";

export const CLONE_AVATAR_UPDATED_EVENT = "copycat:clone-avatar-updated";

function announceCloneAvatarUpdate(clone: Clone) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(CLONE_AVATAR_UPDATED_EVENT, {
        detail: {
          cloneId: clone.id,
          avatarConfig: clone.avatarConfig,
        },
      }),
    );
  }
}

// ─────────────────────────────────────────────────────────────
// Get current user's Clone
// ─────────────────────────────────────────────────────────────

export async function getMyClone(): Promise<Clone> {
  return apiClient.get<Clone>("/clones/me");
}

// ─────────────────────────────────────────────────────────────
// Create Clone
// ─────────────────────────────────────────────────────────────

export async function createClone(data: {
  name: string;
}): Promise<Clone> {
  return apiClient.post<Clone>("/clones", data);
}

// ─────────────────────────────────────────────────────────────
// Update Clone
// ─────────────────────────────────────────────────────────────

export async function updateClone(data: {
  name?: string;
}): Promise<Clone> {
  return apiClient.patch<Clone>("/clones/me", data);
}

export async function getCloneAvatarCatalog(): Promise<CloneAvatarCatalog> {
  return apiClient.get<CloneAvatarCatalog>("/clones/avatars");
}

export async function getMyCloneAvatar(): Promise<CloneAvatarResponse> {
  return apiClient.get<CloneAvatarResponse>("/clones/me/avatar");
}

export async function updateCloneAvatar(
  appearance: CloneAvatarConfig,
): Promise<Clone> {
  const clone = await apiClient.patch<Clone>("/clones/me/avatar", {
    appearance,
  });
  announceCloneAvatarUpdate(clone);
  return clone;
}

export async function resetCloneAvatar(): Promise<Clone> {
  const clone = await apiClient.delete<Clone>("/clones/me/avatar");
  announceCloneAvatarUpdate(clone);
  return clone;
}

// ─────────────────────────────────────────────────────────────
// Train Clone
// ─────────────────────────────────────────────────────────────

export async function trainClone(data: {
  message: string;
}): Promise<{
  clone: Clone;
  deltas: {
    funny: number;
    calm: number;
    intelligent: number;
  };
  pointsEarned: number;
}> {
  return apiClient.post("/clones/me/train", data);
}

// ─────────────────────────────────────────────────────────────
// Get Clone memories
// ─────────────────────────────────────────────────────────────

export async function getCloneMemory(): Promise<{
  memories: Array<{
    id: string;
    type: string;
    content: string;
    createdAt: string;
    weight: number;
  }>;
}> {
  return apiClient.get("/clones/me/memory");
}

// ─────────────────────────────────────────────────────────────
// Delete Clone memory
// ─────────────────────────────────────────────────────────────

export async function deleteMemory(
  memoryId: string,
): Promise<void> {
  return apiClient.delete(`/clones/me/memory/${memoryId}`);
}

// ─────────────────────────────────────────────────────────────
// Get Clone by User ID
// ─────────────────────────────────────────────────────────────

export async function getCloneByUserId(
  userId: string,
): Promise<Clone> {
  return apiClient.get<Clone>(
    `/clones/user/${userId}`,
  );
}

// ─────────────────────────────────────────────────────────────
// Chat with Clone
// ─────────────────────────────────────────────────────────────

export async function chatWithClone(data: {
  message: string;
}): Promise<{
  reply: string;
}> {
  return apiClient.post("/clones/chat", data);
}

// ─────────────────────────────────────────────────────────────
// Get Clone chat history
// ─────────────────────────────────────────────────────────────

export async function getChatHistory(): Promise<
  {
    id: string;
    from: "user" | "clone";
    text: string;
    createdAt: string;
  }[]
> {
  return apiClient.get("/clones/chat/history");
}