
"use client";

import { useCallback, useEffect, useState } from "react";
import {
  getFeed,
  likePost,
  type BackendPost,
} from "@/services/api/feed.api";

const PAGE_SIZE = 20;

export function usePostFeed() {
  const [posts, setPosts] = useState<BackendPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [offset, setOffset] = useState(0);

  const fetchPosts = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const result = await getFeed({
        limit: PAGE_SIZE,
        offset: 0,
      });

      setPosts(result);
      setOffset(result.length);
      setHasMore(result.length === PAGE_SIZE);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load posts."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchPosts();
  }, [fetchPosts]);

  const loadMore = useCallback(async () => {
    if (loading || !hasMore) return;

    setLoading(true);

    try {
      const result = await getFeed({
        limit: PAGE_SIZE,
        offset,
      });

      setPosts((previous) => [...previous, ...result]);
      setOffset((previous) => previous + result.length);
      setHasMore(result.length === PAGE_SIZE);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load more posts."
      );
    } finally {
      setLoading(false);
    }
  }, [loading, hasMore, offset]);

  const handleLike = useCallback(async (postId: string) => {
    const previous = posts;

    setPosts((current) =>
      current.map((post) =>
        post.id === postId
          ? {
              ...post,
              isLiked: !post.isLiked,
              likesCount: Math.max(
                0,
                post.likesCount + (post.isLiked ? -1 : 1)
              ),
            }
          : post
      )
    );

    try {
      await likePost(postId);
    } catch (err) {
      setPosts(previous);
      setError(
        err instanceof Error ? err.message : "Could not like post."
      );
    }
  }, [posts]);

  return {
    posts,
    loading,
    error,
    hasMore,
    fetchPosts,
    loadMore,
    handleLike,
  };
}
