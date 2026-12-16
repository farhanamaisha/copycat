
"use client";

import { useState } from "react";
import Link from "next/link";
import { formatRelativeTime } from "@/lib/utils";
import { Avatar } from "@/components/common/Avatar";
import { useAuth } from "@/contexts/AuthContext";
import { ReactionPicker } from "@/components/reactions/ReactionPicker";
import type { ApiComment } from "@/services/api/comments.api";
import type { ReactionType } from "@/types/systems";

interface CommentSectionProps {
  postId: string;
  comments: ApiComment[];
  currentUserId: string | null;
  onAddComment: (content: string) => Promise<void>;
  onDeleteComment: (commentId: string) => Promise<void>;
  onReactComment: (commentId: string, type: ReactionType) => Promise<void>;
}

export function CommentSection({
  comments,
  currentUserId,
  onAddComment,
  onDeleteComment,
  onReactComment,
}: CommentSectionProps) {
  const { user } = useAuth();
  const [input, setInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit() {
    const content = input.trim();
    if (!content || submitting) return;

    setSubmitting(true);
    setError(null);

    try {
      await onAddComment(content);
      setInput("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not post comment."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-3">
        <Avatar
          name={user?.displayName || user?.username || "Me"}
          src={user?.avatarUrl}
          size="sm"
        />

        <div className="flex-1 rounded-xl border border-white/[0.1] bg-white/[0.03] focus-within:border-[#4f9fff]/30 transition-colors overflow-hidden">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Write a comment…"
            rows={2}
            className="w-full bg-transparent px-3 py-2.5 text-[13px] text-white/80 placeholder:text-white/25 outline-none resize-none leading-relaxed"
            onKeyDown={(e) => {
              if (e.key === "Enter" && e.metaKey) {
                e.preventDefault();
                handleSubmit();
              }
            }}
          />

          {input.trim() && (
            <div className="flex justify-end px-3 pb-2">
              <button
                onClick={handleSubmit}
                disabled={submitting}
                className="px-3 py-1 rounded-lg bg-[#4f9fff]/15 border border-[#4f9fff]/25 text-[12px] font-semibold text-[#4f9fff] hover:bg-[#4f9fff]/25 disabled:opacity-50 transition-all"
              >
                {submitting ? "Posting…" : "Comment"}
              </button>
            </div>
          )}
        </div>
      </div>

      {error && (
        <p className="text-xs text-red-400">{error}</p>
      )}

      <div className="space-y-4">
        {comments.map((comment) => (
          <CommentItem
            key={comment.id}
            comment={comment}
            canDelete={comment.authorId === currentUserId}
            onDelete={onDeleteComment}
            onReact={onReactComment}
          />
        ))}

        {comments.length === 0 && (
          <p className="text-xs text-white/35 text-center py-3">
            No comments yet.
          </p>
        )}
      </div>
    </div>
  );
}

function CommentItem({
  comment,
  canDelete,
  onDelete,
  onReact,
}: {
  comment: ApiComment;
  canDelete: boolean;
  onDelete: (commentId: string) => Promise<void>;
  onReact: (commentId: string, type: ReactionType) => Promise<void>;
}) {
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const authorName =
    comment.author.displayName?.trim() || comment.author.username || "User";

  async function handleReact(type: ReactionType) {
    if (loading) return;

    setLoading(true);
    setError(null);

    try {
      await onReact(comment.id, type);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not react to comment."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete() {
    if (deleting) return;
    if (
      !window.confirm("Delete this comment? This action cannot be undone.")
    ) {
      return;
    }

    setDeleting(true);
    setError(null);

    try {
      await onDelete(comment.id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not delete comment."
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="flex gap-3">
      <Link
        href={`/profile/${encodeURIComponent(comment.author.username)}`}
        aria-label={`View ${authorName}'s profile`}
        className="mt-0.5 shrink-0 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#4f9fff]"
      >
        <Avatar
          name={authorName}
          src={comment.author.avatarUrl}
          size="sm"
        />
      </Link>

      <div className="flex-1 min-w-0">
        <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] px-3 py-2.5">
          <div className="flex items-center gap-2 mb-1">
            <Link
              href={`/profile/${encodeURIComponent(comment.author.username)}`}
              className="text-[13px] font-semibold text-white hover:text-[#7cb4ff]"
            >
              {authorName}
            </Link>

            <span className="text-[11px] text-white/30">
              {formatRelativeTime(comment.createdAt)}
            </span>
            {canDelete && (
              <button
                type="button"
                onClick={() => void handleDelete()}
                disabled={deleting}
                aria-label="Delete comment"
                className="ml-auto text-[11px] text-white/35 hover:text-red-400 disabled:opacity-50 transition-colors"
              >
                {deleting ? "Deleting…" : "Delete"}
              </button>
            )}
          </div>

          <p className="text-[13px] text-white/75 leading-relaxed">
            {comment.content}
          </p>
        </div>

        <div className="mt-1.5 px-1">
          <ReactionPicker
            reactions={comment.reactions}
            onReact={handleReact}
            size="sm"
          />
        </div>

        {error && (
          <p className="text-xs text-red-400 mt-1">{error}</p>
        )}
      </div>
    </div>
  );
}
