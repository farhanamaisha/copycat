
import { apiClient } from "./client";

export interface CommentAuthor {
  id: string;
  username: string;
  displayName: string;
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

export async function likeComment(
  postId: string,
  commentId: string
): Promise<void> {
  await apiClient.post(
    `/posts/${postId}/comments/${commentId}/reaction`,
    {}
  );
}

export async function unlikeComment(
  postId: string,
  commentId: string
): Promise<void> {
  await apiClient.delete(
    `/posts/${postId}/comments/${commentId}/reaction`
  );
}
