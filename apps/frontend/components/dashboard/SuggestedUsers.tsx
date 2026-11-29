
"use client";

import { useState } from "react";
import { Avatar } from "@/components/common/Avatar";
import { RelationshipActionButton } from "@/components/social/RelationshipActionButton";
import { formatNumber } from "@/lib/utils";
import { useSuggestions } from "@/hooks/useDashboard";
import {
  followUser,
  unfollowUser,
  type SearchedUser,
} from "@/services/api/social.api";

export function SuggestedUsers() {
  const { suggestedUsers } = useSuggestions();

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4">
      <div className="flex items-center justify-between mb-4">
        <p className="text-[11px] font-semibold tracking-widest uppercase text-white/30">
          Suggested Users
        </p>
        <button className="text-[11px] text-[#4f9fff] hover:text-[#7cb4ff] transition-colors">
          See all
        </button>
      </div>

      <div className="space-y-3">
        {suggestedUsers.map((user) => (
          <SuggestedUserRow key={user.id} user={user} />
        ))}

        {suggestedUsers.length === 0 && (
          <p className="text-xs text-white/40">
            No suggested users available.
          </p>
        )}
      </div>
    </div>
  );
}

function SuggestedUserRow({ user }: { user: SearchedUser }) {
  const [isFollowing, setIsFollowing] = useState(user.isFollowedByMe);
  const [followersCount, setFollowersCount] = useState(user.followersCount);
  const [isUpdating, setIsUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function updateFollowStatus(shouldFollow: boolean) {
    if (isUpdating) return;

    setIsUpdating(true);
    setError(null);

    try {
      const result = shouldFollow
        ? await followUser(user.id)
        : await unfollowUser(user.id);
      setIsFollowing(result.data.following);
      setFollowersCount((count) =>
        Math.max(0, count + (result.data.following ? 1 : -1)),
      );
    } catch (err) {
      console.error("Failed to update follow status:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Could not update follow status.",
      );
    } finally {
      setIsUpdating(false);
    }
  }

  const displayName = user.displayName || user.username;

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Avatar name={displayName} src={user.avatarUrl ?? undefined} size="sm" />

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1">
          <p className="text-[13px] font-medium text-white truncate">
            {displayName}
          </p>

          {user.isVerified && (
            <span className="text-[#4f9fff] text-[10px] shrink-0">✓</span>
          )}
        </div>

        <p className="text-[11px] text-white/35">
          {formatNumber(followersCount)} followers
        </p>
      </div>

      {isFollowing ? (
        <RelationshipActionButton
          statusLabel={isUpdating ? "..." : "Following"}
          actionLabel="Unfollow"
          disabled={isUpdating}
          onAction={() => updateFollowStatus(false)}
          className="rounded-lg border border-white/[0.12] px-3 py-1 text-[11px] font-medium text-white/50 transition-all hover:border-red-400/30 hover:text-red-400 disabled:opacity-50"
        />
      ) : (
        <button
          onClick={() => void updateFollowStatus(true)}
          disabled={isUpdating}
          className="rounded-lg border border-[#4f9fff]/20 bg-[#4f9fff]/10 px-3 py-1 text-[11px] font-medium text-[#4f9fff] transition-all hover:bg-[#4f9fff]/20 disabled:opacity-50"
        >
          {isUpdating ? "..." : "Follow"}
        </button>
      )}
      {error && (
        <p role="alert" className="basis-full text-[11px] text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
