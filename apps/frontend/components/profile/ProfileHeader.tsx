// apps/frontend/components/profile/ProfileHeader.tsx
"use client";

import Link from "next/link";
import { Avatar } from "@/components/common/Avatar";
import { Badge } from "@/components/common/Badge";
import { Skeleton } from "@/components/common/Skeleton";
import { CLONE_MOODS, ROUTES } from "@/constants";
import { useCurrentUser } from "@/hooks/useDashboard";
import { ProfileSocialStats } from "@/components/profile/ProfileSocialStats";

export function ProfileHeader() {
  const { user, clone, isLoading } = useCurrentUser();

  if (isLoading||!user|| !clone) {
    return (
      <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-6">
        <div className="flex items-start gap-5">
          <Skeleton className="w-20 h-20 rounded-full" />
          <div className="flex-1 space-y-3">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-4 w-24" />
            <div className="flex gap-4">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-8 w-16" />
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const moodConfig = CLONE_MOODS[clone.mood];
  const cloneChatHref = `/messages?cloneUserId=${encodeURIComponent(user.id)}&username=${encodeURIComponent(user.username)}`;

  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-gradient-to-br from-white/[0.04] to-white/[0.02]">
      {/* Banner gradient */}
      <div className="h-24 bg-gradient-to-r from-[#4f9fff]/20 via-[#a78bfa]/20 to-[#22d3ee]/20 relative">
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIHZpZXdCb3g9IjAgMCA0MCA0MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZGVmcz48cGF0dGVybiBpZD0iZ3JpZCIgd2lkdGg9IjQwIiBoZWlnaHQ9IjQwIiBwYXR0ZXJuVW5pdHM9InVzZXJTcGFjZU9uVXNlIj48cGF0aCBkPSJNIDQwIDAgTCAwIDAgMCA0MCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSJyZ2JhKDI1NSwyNTUsMjU1LDAuMDMpIiBzdHJva2Utd2lkdGg9IjEiLz48L3BhdHRlcm4+PC9kZWZzPjxyZWN0IHdpZHRoPSIxMDAlIiBoZWlnaHQ9IjEwMCUiIGZpbGw9InVybCgjZ3JpZCkiLz48L3N2Zz4=')] opacity-40" />
      </div>

      <div className="px-3 pb-5 sm:px-6">
        {/* Avatars */}
        <div className="flex flex-wrap items-end justify-between gap-3 -mt-10 mb-4">
          <div className="flex items-end gap-3">
            <Link
              href={`/profile/${encodeURIComponent(user.username)}`}
              aria-label={`View ${user.displayName}'s profile`}
              className="rounded-full"
            >
              <Avatar
                name={user.displayName}
                src={user.avatarUrl}
                size="xl"
                className="ring-4 ring-[#080811]"
              />
            </Link>
            <Link
              href={cloneChatHref}
              aria-label={`Open ${clone.name} chat`}
              className="mb-1 rounded-full"
            >
              <Avatar
                name={clone.name}
                size="lg"
                isClone
                cloneAvatarConfig={clone.avatarConfig}
                isOnline={clone.isOnline}
                className="ring-4 ring-[#080811]"
              />
            </Link>
          </div>

          <Link
            href={ROUTES.SETTINGS}
            className="mb-1 px-4 py-2 rounded-[9px] border border-white/[0.12] bg-white/[0.05] text-[13px] font-medium text-white/70 hover:text-white hover:bg-white/[0.08] hover:border-white/[0.18] transition-all"
          >
            Edit Profile
          </Link>
        </div>

        {/* Names */}
        <div className="flex items-start gap-3 flex-wrap mb-3">
          <div>
            <div className="flex items-center gap-2">
              <Link
                href={`/profile/${encodeURIComponent(user.username)}`}
                className="text-lg font-bold text-white hover:text-[#7cb4ff]"
              >
                {user.displayName}
              </Link>
              {user.isVerified && (
                <span className="text-[#4f9fff] text-sm" title="Verified">✓</span>
              )}
              {user.isPremium && (
                <Badge variant="purple" size="sm">Premium</Badge>
              )}
            </div>
            <p className="text-[13px] text-white/40">@{user.username}</p>
          </div>

          <div className="ml-auto flex min-w-0 items-center gap-2">
            <span className="text-lg">{moodConfig.emoji}</span>
            <div>
              <Link
                href={cloneChatHref}
                className="text-[13px] font-semibold text-white hover:text-[#c4b5fd]"
              >
                {clone.name}
              </Link>
              <p className="text-[11px]" style={{ color: moodConfig.color }}>
                {moodConfig.label}
              </p>
            </div>
          </div>
        </div>

        {/* Bio */}
        {user.bio && (
          <p className="text-[13px] text-white/55 mb-4 leading-relaxed">
            {user.bio}
          </p>
        )}

        {/* Stats row */}
        <ProfileSocialStats
          userId={user.id}
          followersCount={user.followersCount}
          followingCount={user.followingCount}
          clowdersCount={user.clowdersCount}
          extraStats={[
            { label: "Clone Lv.", value: clone.level },
            {
              label: "Accuracy",
              value: `${clone.accuracyPercent}%`,
            },
          ]}
        />
      </div>
    </div>
  );
}
