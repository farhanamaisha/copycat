
import { apiClient } from "./client";
import type { ReactionSummary, ReactionType } from "@/types/systems";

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
  reactions: ReactionSummary[];
  createdAt: string;
  updatedAt: string;
}

export interface PostReactionResult {
  liked: boolean;
  reactionType: string | null;
  likesCount: number;
}

export function applyPostReaction(
  post: BackendPost,
  type: ReactionType,
  result: PostReactionResult,
): BackendPost {
  const previousType = post.reactions.find(
    (reaction) => reaction.hasReacted,
  )?.type;
  const sameReaction = previousType === type;
  const reactions = post.reactions
    .map((reaction) => {
      let count = reaction.count;

      if (reaction.type === previousType) count -= 1;
      if (result.liked && reaction.type === type) count += 1;

      return {
        ...reaction,
        count,
        hasReacted: result.liked && reaction.type === type,
      };
    })
    .filter((reaction) => reaction.count > 0);

  if (
    result.liked &&
    !sameReaction &&
    !reactions.some((reaction) => reaction.type === type)
  ) {
    reactions.push({ type, count: 1, hasReacted: true });
  }

  return {
    ...post,
    reactions,
    likesCount: result.likesCount,
    isLiked: result.liked,
  };
}

export function optimisticallyApplyPostReaction(
  post: BackendPost,
  type: ReactionType,
): BackendPost {
  const previousType = post.reactions.find(
    (reaction) => reaction.hasReacted,
  )?.type;
  const liked = previousType !== type;

  return applyPostReaction(post, type, {
    liked,
    reactionType: liked ? type : null,
    likesCount: Math.max(
      0,
      post.likesCount + (previousType ? (liked ? 0 : -1) : 1),
    ),
  });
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

export async function reactToPost(
  postId: string,
  type: ReactionType,
): Promise<PostReactionResult> {
  return apiClient.post<PostReactionResult>(`/posts/${postId}/reaction`, {
    type,
  });
}

export async function deletePost(postId: string): Promise<void> {
  await apiClient.delete(`/posts/${postId}`);
}
