
"use client";

import { useState } from "react";
import { Avatar } from "@/components/common/Avatar";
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
  const [isUpdating, setIsUpdating] = useState(false);

  async function handleFollow() {
    if (isUpdating) return;

    setIsUpdating(true);

    try {
      if (isFollowing) {
        await unfollowUser(user.id);
        setIsFollowing(false);
      } else {
        await followUser(user.id);
        setIsFollowing(true);
      }
    } catch (error) {
      console.error("Failed to update follow status:", error);
    } finally {
      setIsUpdating(false);
    }
  }

  const displayName = user.displayName || user.username;

  return (
    <div className="flex items-center gap-3">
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
          {formatNumber(user.followersCount)} followers
        </p>
      </div>

      <button
        onClick={handleFollow}
        disabled={isUpdating}
        className={
          isFollowing
            ? "px-3 py-1 rounded-lg text-[11px] font-medium border border-white/[0.12] text-white/50 hover:border-red-400/30 hover:text-red-400 transition-all disabled:opacity-50"
            : "px-3 py-1 rounded-lg text-[11px] font-medium bg-[#4f9fff]/10 border border-[#4f9fff]/20 text-[#4f9fff] hover:bg-[#4f9fff]/20 transition-all disabled:opacity-50"
        }
      >
        {isUpdating ? "..." : isFollowing ? "Following" : "Follow"}
      </button>
    </div>
  );
}
