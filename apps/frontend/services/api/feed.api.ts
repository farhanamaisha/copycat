
import { apiClient } from "./client";

export interface BackendPostAuthor {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface BackendPost {
  id: string;
  author: BackendPostAuthor;
  content: string;
  tags: string[];
  likesCount: number;
  isLiked: boolean;
  isBookmarked: boolean;
  isReposted: boolean;
  repostsCount: number;
  commentsCount: number;
  comments: unknown[];
  createdAt: string;
  updatedAt: string;
}

export async function getFeed(params?: {
  limit?: number;
  offset?: number;
}): Promise<BackendPost[]> {
  const query = new URLSearchParams();

  if (params?.limit !== undefined) {
    query.set("limit", String(params.limit));
  }

  if (params?.offset !== undefined) {
    query.set("offset", String(params.offset));
  }

  const qs = query.toString();

  return apiClient.get<BackendPost[]>(
    `/posts/feed${qs ? `?${qs}` : ""}`,
  );
}

export async function getUserPosts(
  userId: string,
): Promise<BackendPost[]> {
  return apiClient.get<BackendPost[]>(
    `/posts/user/${encodeURIComponent(userId)}`,
  );
}

export async function createPost(data: {
  content: string;
  tags?: string[];
}): Promise<BackendPost> {
  return apiClient.post<BackendPost>("/posts", data);
}

export async function likePost(postId: string): Promise<BackendPost> {
  return apiClient.post<BackendPost>(
    `/posts/${postId}/like`,
    {},
  );
}

export async function deletePost(postId: string): Promise<void> {
  await apiClient.delete(`/posts/${postId}`);
}
