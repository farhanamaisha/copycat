
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PostCard } from "./PostCard";
import { PostSkeleton } from "./PostSkeleton";
import { CreatePostModal } from "./CreatePostModal";
import { Avatar } from "@/components/common/Avatar";
import { useAuth } from "@/contexts/AuthContext";
import {
  getFeed,
  createPost,
  reactToPost,
  deletePost,
  type BackendPost,
} from "@/services/api/feed.api";
import type { ReactionType } from "@/types/systems";

const PAGE_SIZE = 20;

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

      setPosts(result);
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

      setPosts((previous) => [...previous, ...result]);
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

  async function handleLike(id: string) {
    await handleReaction(id, "❤️");
  }

  async function handleReaction(id: string, type: ReactionType) {
    try {
      const result = await reactToPost(id, type);

      setPosts((current) =>
        current.map((post) => {
          if (post.id !== id) return post;

          const previousType = post.reactions.find(
            (reaction) => reaction.hasReacted,
          )?.type;
          const sameReaction = previousType === type;
          const reactions = post.reactions
            .map((reaction) => {
              const isSelectedType = reaction.type === type;
              let count = reaction.count;

              if (reaction.type === previousType) count -= 1;
              if (result.liked && isSelectedType) count += 1;

              return {
                ...reaction,
                count,
                hasReacted: result.liked && isSelectedType,
              };
            })
            .filter((reaction) => reaction.count > 0);

          if (result.liked && !sameReaction && !reactions.some(
            (reaction) => reaction.type === type,
          )) {
            reactions.push({
              type,
              count: 1,
              hasReacted: true,
            });
          }

          return {
            ...post,
            reactions,
            likesCount: result.likesCount,
            isLiked: result.liked,
          };
        }),
      );
    } catch (err) {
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

    setPosts((previous) => [newPost, ...previous]);
    setShowModal(false);
  }

  return (
    <div className="space-y-4">
      {/* Compose trigger */}
      <button
        onClick={() => setShowModal(true)}
        className="w-full flex items-center gap-3 px-5 py-3.5 rounded-2xl border border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.04] hover:border-white/[0.12] transition-all text-left group"
      >
        <Avatar
          name={user?.displayName ?? user?.username ?? "You"}
          src={user?.avatarUrl ?? undefined}
          size="sm"
        />

        <span className="text-[14px] text-white/30 group-hover:text-white/50 transition-colors flex-1">
          What&apos;s on your mind? Share with your world…
        </span>

        <span className="text-[11px] text-[#4f9fff]/50 group-hover:text-[#4f9fff] transition-colors font-medium">
          Post
        </span>
      </button>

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
                onLike={handleLike}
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
