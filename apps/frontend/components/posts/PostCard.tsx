
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { cn, formatNumber, formatRelativeTime } from "@/lib/utils";
import { Avatar } from "@/components/common/Avatar";
import { CommentSection } from "@/components/comments/CommentSection";
import { useAuth } from "@/contexts/AuthContext";
import { ReactionPicker } from "@/components/reactions/ReactionPicker";
import type { ReactionType } from "@/types/systems";
import {
  getComments,
  createComment,
  deleteComment,
  reactToComment,
  type ApiComment,
} from "@/services/api/comments.api";
import type { BackendPost } from "@/services/api/feed.api";

interface PostCardProps {
  post: BackendPost;
  onReaction: (id: string, type: ReactionType) => void | Promise<void>;
  onDelete?: (id: string) => void | Promise<void>;
  showRepostsCount?: boolean;
}

export function PostCard({
  post,
  onReaction,
  onDelete,
  showRepostsCount = false,
}: PostCardProps) {
  const { user } = useAuth();
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<ApiComment[]>([]);
  const [commentsLoaded, setCommentsLoaded] = useState(false);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsError, setCommentsError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [showMenu, setShowMenu] = useState(false);

  useEffect(() => {
    if (!showComments || commentsLoaded) return;

    let cancelled = false;

    async function loadComments() {
      setCommentsLoading(true);
      setCommentsError(null);

      try {
        const result = await getComments(post.id);

        if (!cancelled) {
          setComments(result);
          setCommentsLoaded(true);
        }
      } catch (error) {
        if (!cancelled) {
          setCommentsError(
            error instanceof Error
              ? error.message
              : "Could not load comments."
          );
        }
      } finally {
        if (!cancelled) {
          setCommentsLoading(false);
        }
      }
    }

    loadComments();

    return () => {
      cancelled = true;
    };
  }, [showComments, commentsLoaded, post.id, retryCount]);

  const isLong = post.content.length > 280;

  async function handleAddComment(content: string) {
    const newComment = await createComment(post.id, content);

    setComments((previous) => [...previous, newComment]);
    setCommentsLoaded(true);
  }

  async function handleDeleteComment(commentId: string) {
    await deleteComment(commentId);
    setComments((previous) =>
      previous.filter((comment) => comment.id !== commentId)
    );
  }

  async function handleReactComment(
    commentId: string,
    type: ReactionType,
  ) {
    const comment = comments.find((item) => item.id === commentId);

    if (!comment) return;

    const result = await reactToComment(post.id, commentId, type);
    const previousType = comment.reactions.find(
      (reaction) => reaction.hasReacted,
    )?.type;

    setComments((previous) =>
      previous.map((item) =>
        item.id === commentId
          ? {
              ...item,
              reactions: item.reactions
                .map((reaction) => {
                  let count = reaction.count;
                  if (reaction.type === previousType) count -= 1;
                  if (result.reacted && reaction.type === type) count += 1;

                  return {
                    ...reaction,
                    count,
                    hasReacted: result.reacted && reaction.type === type,
                  };
                })
                .filter((reaction) => reaction.count > 0)
                .concat(
                  result.reacted &&
                    !item.reactions.some((reaction) => reaction.type === type)
                    ? [{ type, count: 1, hasReacted: true }]
                    : [],
                ),
              isReacted: result.reacted,
              reactionType: result.reactionType,
              reactionsCount: result.reactionsCount,
            }
          : item
      )
    );
  }

  const displayedCommentCount = commentsLoaded
    ? comments.length
    : post.commentsCount;

  return (
    <article
      className={cn(
        "group relative rounded-2xl border transition-all duration-300",
        "bg-white/[0.02] hover:bg-white/[0.035]",
        "hover:-translate-y-0.5 hover:shadow-[0_8px_32px_rgba(0,0,0,0.3)]",
        "border-white/[0.07] hover:border-white/[0.12]"
      )}
    >
      <div className="p-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-3.5">
          <div className="flex items-start gap-3">
            <Link
              href={`/profile/${encodeURIComponent(post.author.username)}`}
              aria-label={`View ${post.author.displayName || post.author.username}'s profile`}
              className="shrink-0 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#4f9fff]"
            >
              <Avatar
                name={post.author.displayName || post.author.username}
                src={post.author.avatarUrl}
                size="md"
              />
            </Link>

            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <Link
                  href={`/profile/${encodeURIComponent(post.author.username)}`}
                  className="text-[13px] font-semibold text-white hover:text-[#7cb4ff]"
                >
                  {post.author.displayName}
                </Link>
              </div>

              <div className="flex items-center gap-1.5 mt-0.5">
                <Link
                  href={`/profile/${encodeURIComponent(post.author.username)}`}
                  className="text-[11px] text-white/35 hover:text-white/70"
                >
                  @{post.author.username}
                </Link>

                <span className="text-white/20 text-[11px]">·</span>

                <span className="text-[11px] text-white/30">
                  {formatRelativeTime(post.createdAt)}
                </span>
              </div>
            </div>
          </div>

          {/* Delete menu */}
          {onDelete && user?.id === post.author.id && (
            <div className="relative">
              <button
                onClick={() => setShowMenu((value) => !value)}
                aria-label="Post options"
                className="rounded-lg p-1.5 text-white/40 transition-all hover:bg-white/[0.07] hover:text-white/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#4f9fff] sm:opacity-0 sm:group-hover:opacity-100"
              >
                ···
              </button>

              {showMenu && (
                <div className="absolute right-0 top-8 w-36 rounded-xl border border-white/[0.1] bg-[#0d0d1a]/98 shadow-[0_8px_32px_rgba(0,0,0,0.5)] z-20 overflow-hidden">
                  <button
                    onClick={() => {
                      setShowMenu(false);
                      if (
                        window.confirm(
                          "Delete this post? This action cannot be undone.",
                        )
                      ) {
                        void onDelete(post.id);
                      }
                    }}
                    className="w-full px-3 py-2 text-left text-[13px] text-red-400/80 hover:text-red-400 hover:bg-red-400/[0.05] transition-colors"
                  >
                    Delete post
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Content */}
        <div className="mb-3.5">
          <p className="text-[14px] text-white/82 leading-relaxed whitespace-pre-wrap break-words">
            {isLong && !expanded
              ? post.content.slice(0, 280) + "…"
              : post.content}
          </p>

          {isLong && (
            <button
              onClick={() => setExpanded((value) => !value)}
              className="mt-1.5 text-[12px] text-[#4f9fff] hover:text-[#7cb4ff] transition-colors"
            >
              {expanded ? "Show less" : "Show more"}
            </button>
          )}
        </div>

        {/* Tags */}
        {post.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-3.5">
            {post.tags.map((tag) => (
              <span
                key={tag}
                className="text-[11px] text-[#4f9fff]/60"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        {/* Actions */}
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/[0.05] pt-3">
          <ReactionPicker
            reactions={post.reactions}
            onReact={(type) => onReaction(post.id, type)}
            size="sm"
          />

          <ActionBtn
            onClick={() => setShowComments((value) => !value)}
            active={showComments}
            activeColor="text-[#4f9fff]"
            label="Toggle comments"
          >
            <span className="text-[15px]">💬</span>
            <span>
              {formatNumber(displayedCommentCount)}{" "}
              {displayedCommentCount === 1 ? "comment" : "comments"}
            </span>
          </ActionBtn>
          {showRepostsCount && (
            <span className="whitespace-nowrap px-2.5 py-1.5 text-[12px] text-white/35">
              🔁 {formatNumber(post.repostsCount)}
            </span>
          )}
        </div>

        {/* Comments */}
        {showComments && (
          <div className="mt-4 pt-4 border-t border-white/[0.05]">
            {commentsLoading && (
              <p className="text-xs text-white/40">
                Loading comments…
              </p>
            )}

            {commentsError && (
              <div className="space-y-2">
                <p className="text-xs text-red-400">
                  {commentsError}
                </p>

                <button
                  onClick={() => setRetryCount((count) => count + 1)}
                  className="text-xs text-[#4f9fff] hover:text-[#7cb4ff]"
                >
                  Try again
                </button>
              </div>
            )}

            {commentsLoaded && (
              <CommentSection
                postId={post.id}
                comments={comments}
                currentUserId={user?.id ?? null}
                onAddComment={handleAddComment}
                onDeleteComment={handleDeleteComment}
                onReactComment={handleReactComment}
              />
            )}
          </div>
        )}
      </div>
    </article>
  );
}

function ActionBtn({
  children,
  onClick,
  active,
  activeColor,
  label,
}: {
  children: React.ReactNode;
  onClick: () => void;
  active?: boolean;
  activeColor?: string;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className={cn(
        "flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-[12px] font-medium transition-all duration-200",
        active
          ? cn(activeColor, "bg-white/[0.04]")
          : "text-white/35 hover:text-white/70 hover:bg-white/[0.05]"
      )}
    >
      {children}
    </button>
  );
}
