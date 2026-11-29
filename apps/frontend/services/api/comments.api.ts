
import { apiClient } from "./client";
import type { ReactionSummary, ReactionType } from "@/types/systems";

export interface CommentAuthor {
  id: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
}

export interface ApiComment {
  id: string;
  postId: string;
  authorId: string;
  author: CommentAuthor;
  content: string;
  reactionsCount: number;
  isReacted: boolean;
  reactionType: string | null;
  reactions: ReactionSummary[];
  createdAt: string;
  updatedAt: string;
}

export async function getComments(
  postId: string
): Promise<ApiComment[]> {
  return apiClient.get<ApiComment[]>(`/posts/${postId}/comments`);
}

export async function createComment(
  postId: string,
  content: string
): Promise<ApiComment> {
  return apiClient.post<ApiComment>(
    `/posts/${postId}/comments`,
    { content }
  );
}

export async function deleteComment(
  commentId: string
): Promise<void> {
  return apiClient.delete(`/posts/comments/${commentId}`);
}

export async function reactToComment(
  postId: string,
  commentId: string,
  type: ReactionType,
): Promise<{
  reacted: boolean;
  reactionType: string | null;
  reactionsCount: number;
}> {
  return apiClient.post(
    `/posts/${postId}/comments/${commentId}/reaction`,
    { type }
  );
}
