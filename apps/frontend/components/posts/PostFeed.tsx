
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { PostCard } from "./PostCard";
import { PostSkeleton } from "./PostSkeleton";
import { CreatePostModal } from "./CreatePostModal";
import { Avatar } from "@/components/common/Avatar";
import { useAuth } from "@/contexts/AuthContext";
import {
  getFeed,
  createPost,
  reactToPost,
  applyPostReaction,
  optimisticallyApplyPostReaction,
  deletePost,
  type BackendPost,
} from "@/services/api/feed.api";
import type { ReactionType } from "@/types/systems";

const PAGE_SIZE = 20;

function uniquePostsById(posts: BackendPost[]): BackendPost[] {
  const seen = new Set<string>();

  return posts.filter((post) => {
    if (seen.has(post.id)) return false;
    seen.add(post.id);
    return true;
  });
}

export function PostFeed() {
  const { user } = useAuth();
  const [posts, setPosts] = useState<BackendPost[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [offset, setOffset] = useState(0);
  const [showModal, setShowModal] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sentinelRef = useRef<HTMLDivElement>(null);
  const loadingMoreRef = useRef(false);

  const loadInitialFeed = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    setOffset(0);
    setHasMore(true);

    try {
      const result = await getFeed({
        limit: PAGE_SIZE,
        offset: 0,
      });

      setPosts(uniquePostsById(result));
      setOffset(result.length);
      setHasMore(result.length === PAGE_SIZE);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load posts."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInitialFeed();
  }, [loadInitialFeed]);

  useEffect(() => {
    function handlePostCreated() {
      void loadInitialFeed();
    }

    window.addEventListener("copycat:post-created", handlePostCreated);
    return () => {
      window.removeEventListener("copycat:post-created", handlePostCreated);
    };
  }, [loadInitialFeed]);

  const loadMore = useCallback(async () => {
    if (loadingMoreRef.current || !hasMore || isLoading) return;

    loadingMoreRef.current = true;
    setIsLoadingMore(true);

    try {
      const result = await getFeed({
        limit: PAGE_SIZE,
        offset,
      });

      setPosts((previous) => uniquePostsById([...previous, ...result]));
      setOffset((previous) => previous + result.length);
      setHasMore(result.length === PAGE_SIZE);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load more posts."
      );
    } finally {
      loadingMoreRef.current = false;
      setIsLoadingMore(false);
    }
  }, [hasMore, isLoading, offset]);

  useEffect(() => {
    const sentinel = sentinelRef.current;

    if (!sentinel || !hasMore || isLoading) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void loadMore();
        }
      },
      { rootMargin: "200px" }
    );

    observer.observe(sentinel);

    return () => observer.disconnect();
  }, [loadMore, hasMore, isLoading]);

  async function handleReaction(id: string, type: ReactionType) {
    const previousPost = posts.find((post) => post.id === id);
    if (!previousPost) return;

    setPosts((current) =>
      current.map((post) =>
        post.id === id ? optimisticallyApplyPostReaction(post, type) : post,
      ),
    );

    try {
      const result = await reactToPost(id, type);

      setPosts((current) =>
        current.map((post) =>
          post.id === id ? applyPostReaction(previousPost, type, result) : post,
        ),
      );
    } catch (err) {
      setPosts((current) =>
        current.map((post) => (post.id === id ? previousPost : post)),
      );
      setError(
        err instanceof Error ? err.message : "Could not react to post.",
      );
    }
  }

  async function handleDelete(id: string) {
    const previous = posts;

    setPosts((current) => current.filter((post) => post.id !== id));

    try {
      await deletePost(id);
    } catch (err) {
      setPosts(previous);
      setError(
        err instanceof Error ? err.message : "Could not delete post."
      );
    }
  }

  async function handleCreatePost(data: {
    content: string;
    type: import("@/types/systems").PostType;
    visibility: import("@/types/systems").PostVisibility;
    imageFiles: File[];
    tags: string[];
    aiGenerated: boolean;
  }) {
    if (data.imageFiles.length > 0) {
      throw new Error("Image uploads are not supported by the post API yet.");
    }

    const newPost = await createPost({
      content: data.content,
      tags: data.tags,
    });

    setPosts((previous) => uniquePostsById([newPost, ...previous]));
    setShowModal(false);
  }

  return (
    <div className="space-y-4">
      {/* Compose trigger */}
      <div className="flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.02] px-5 py-3.5 transition-all hover:border-white/[0.12] hover:bg-white/[0.04]">
        <Link
          href={user?.username ? `/profile/${encodeURIComponent(user.username)}` : "/profile"}
          aria-label="View your profile"
          className="shrink-0 rounded-full"
        >
          <Avatar
            name={user?.displayName ?? user?.username ?? "You"}
            src={user?.avatarUrl ?? undefined}
            size="sm"
          />
        </Link>

        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="group flex min-w-0 flex-1 items-center text-left"
        >
          <span className="flex-1 text-[14px] text-white/30 transition-colors group-hover:text-white/50">
            What&apos;s on your mind? Share with your world…
          </span>
          <span className="text-[11px] font-medium text-[#4f9fff]/50 transition-colors group-hover:text-[#4f9fff]">
            Post
          </span>
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-red-400/20 bg-red-400/[0.05] px-4 py-3">
          <p className="text-xs text-red-400">{error}</p>
          <button
            onClick={() => {
              setError(null);
              void loadInitialFeed();
            }}
            className="text-xs text-red-300 hover:text-red-200"
          >
            Retry
          </button>
        </div>
      )}

      {/* Posts */}
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((index) => (
            <PostSkeleton key={index} />
          ))}
        </div>
      ) : (
        <>
          <div className="space-y-4">
            {posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                onReaction={handleReaction}
                onDelete={handleDelete}
              />
            ))}
          </div>

          {posts.length === 0 && !error && (
            <div className="py-12 text-center">
              <p className="text-[13px] text-white/40">
                No posts yet. Create the first post.
              </p>
            </div>
          )}

          <div ref={sentinelRef} className="h-4" />

          {isLoadingMore && (
            <div className="space-y-4">
              {[1, 2].map((index) => (
                <PostSkeleton key={index} />
              ))}
            </div>
          )}

          {!hasMore && posts.length > 0 && (
            <div className="py-8 text-center">
              <p className="text-[13px] text-white/25">
                You&apos;ve reached the end.
              </p>
            </div>
          )}
        </>
      )}

      {/* Create post modal */}
      <CreatePostModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        onSubmit={handleCreatePost}
      />
    </div>
  );
}
