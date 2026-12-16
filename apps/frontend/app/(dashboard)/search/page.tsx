
// apps/frontend/app/(dashboard)/search/page.tsx
"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/common/Avatar";
import {
  searchUsers,
  getSuggestedUsers,
  followUser,
  unfollowUser,
  sendConnection,
  removeConnection,
  type SearchedUser,
} from "@/services/api/social.api";
import { RelationshipActionButton } from "@/components/social/RelationshipActionButton";

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchedUser[]>([]);
  const [suggested, setSuggested] = useState<SearchedUser[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isLoadingSuggested, setIsLoadingSuggested] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const debounceRef = useRef<NodeJS.Timeout | null>(null);

  // Load suggested users on mount
  useEffect(() => {
    async function load() {
      try {
        const res = await getSuggestedUsers();
        setSuggested(res.data);
      } catch (err) {
        console.error("Failed to load suggestions:", err);
      } finally {
        setIsLoadingSuggested(false);
      }
    }
    load();
  }, []);

  // Debounced search
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (!query.trim()) {
      setResults([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    debounceRef.current = setTimeout(async () => {
      try {
        setError(null);
        const res = await searchUsers(query.trim());
        setResults(res.data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Search failed.");
      } finally {
        setIsSearching(false);
      }
    }, 400);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query]);

  function updateUser(userId: string, updates: Partial<SearchedUser>) {
    setResults((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, ...updates } : u))
    );
    setSuggested((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, ...updates } : u))
    );
  }

  async function handleFollow(user: SearchedUser, shouldFollow: boolean) {
    try {
      const result = shouldFollow
        ? await followUser(user.id)
        : await unfollowUser(user.id);
      updateUser(user.id, {
        isFollowedByMe: result.data.following,
        followersCount: Math.max(
          0,
          user.followersCount + (result.data.following ? 1 : -1),
        ),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    }
  }

  async function handleDisconnect(user: SearchedUser) {
    const connectionId = user.connectionStatus.connectionId;
    if (!connectionId) {
      setError("Could not find the connection to disconnect.");
      return;
    }

    try {
      await removeConnection(connectionId);
      updateUser(user.id, {
        connectionStatus: {
          status: "NONE",
          connectionId: null,
          isSender: false,
        },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not disconnect.");
    }
  }

  async function handleConnect(user: SearchedUser) {
    try {
      await sendConnection(user.id);
      updateUser(user.id, {
        connectionStatus: {
          status: "PENDING",
          connectionId: null,
          isSender: true,
        },
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to send connection."
      );
    }
  }

  const showResults = query.trim().length > 0;
  const displayUsers = showResults ? results : suggested;

  return (
    <div className="mx-auto w-full max-w-[700px] px-3 py-4 sm:px-6 sm:py-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white tracking-tight">
          Search
        </h1>
        <p className="text-[13px] text-white/40 mt-1">
          Find people, follow them, or add them as a close connection.
        </p>
      </div>

      {/* Search input */}
      <div className="flex items-center gap-3 px-4 py-3.5 rounded-xl border border-white/[0.1] bg-white/[0.03] focus-within:border-[#4f9fff]/40 transition-colors mb-6">
        <span className="text-white/30 text-lg shrink-0">🔍</span>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name or username..."
          autoFocus
          className="flex-1 bg-transparent text-[14px] text-white placeholder:text-white/25 outline-none"
        />
        {isSearching && (
          <span className="w-4 h-4 border-2 border-white/20 border-t-[#4f9fff] rounded-full animate-spin shrink-0" />
        )}
        {query && !isSearching && (
          <button
            onClick={() => setQuery("")}
            className="text-white/30 hover:text-white/60 transition-colors text-sm shrink-0"
          >
            ✕
          </button>
        )}
      </div>

      {/* Error */}
      {error && (
        <div className="mb-4 px-4 py-3 rounded-xl border border-red-400/20 bg-red-400/[0.06] flex items-center justify-between">
          <p className="text-[13px] text-red-400">{error}</p>
          <button
            onClick={() => setError(null)}
            className="text-red-400/50 hover:text-red-400 ml-3 text-[11px]"
          >
            ✕
          </button>
        </div>
      )}

      {/* Section label */}
      <p className="text-[11px] font-semibold uppercase tracking-widest text-white/30 mb-3">
        {showResults
          ? `${results.length} result${results.length !== 1 ? "s" : ""} for "${query}"`
          : "People you may know"}
      </p>

      {/* Loading skeletons */}
      {isLoadingSuggested && !showResults && (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="flex items-center gap-4 p-4 rounded-2xl border border-white/[0.07] bg-white/[0.02] animate-pulse"
            >
              <div className="w-12 h-12 rounded-full bg-white/[0.08]" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 w-32 rounded bg-white/[0.08]" />
                <div className="h-3 w-20 rounded bg-white/[0.05]" />
              </div>
              <div className="h-8 w-20 rounded-lg bg-white/[0.05]" />
            </div>
          ))}
        </div>
      )}

      {/* No results */}
      {showResults && !isSearching && results.length === 0 && (
        <div className="py-16 text-center">
          <p className="text-4xl mb-3">🔍</p>
          <p className="text-[14px] text-white/40">
            No users found for &quot;{query}&quot;
          </p>
          <p className="text-[12px] text-white/25 mt-1">
            Try a different name or username
          </p>
        </div>
      )}

      {/* User cards */}
      <div className="space-y-3">
        {displayUsers.map((user) => (
          <UserCard
            key={user.id}
            user={user}
            onFollow={() => handleFollow(user, true)}
            onUnfollow={() => handleFollow(user, false)}
            onConnect={() => handleConnect(user)}
            onDisconnect={() => handleDisconnect(user)}
          />
        ))}
      </div>
    </div>
  );
}

// ─── UserCard ─────────────────────────────────────────────────────────────────

function UserCard({
  user,
  onFollow,
  onUnfollow,
  onConnect,
  onDisconnect,
}: {
  user: SearchedUser;
  onFollow: () => Promise<void>;
  onUnfollow: () => Promise<void>;
  onConnect: () => Promise<void>;
  onDisconnect: () => Promise<void>;
}) {
  const [followLoading, setFollowLoading] = useState(false);
  const [connectLoading, setConnectLoading] = useState(false);

  async function runFollowAction(action: () => Promise<void>) {
    setFollowLoading(true);
    try {
      await action();
    } finally {
      setFollowLoading(false);
    }
  }

  async function handleConnect() {
    setConnectLoading(true);
    try {
      await onConnect();
    } finally {
      setConnectLoading(false);
    }
  }

  async function handleDisconnect() {
    setConnectLoading(true);
    try {
      await onDisconnect();
    } finally {
      setConnectLoading(false);
    }
  }

  const connStatus = user.connectionStatus.status ?? "NONE";

  return (
    <div className="flex items-start gap-4 p-4 rounded-2xl border border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.04] hover:border-white/[0.14] hover:-translate-y-0.5 transition-all">
      {/* Avatar */}
      <Link
        href={`/profile/${encodeURIComponent(user.username)}`}
        aria-label={`View ${user.username}'s profile`}
        className="relative shrink-0"
      >
        <Avatar
          name={user.displayName ?? user.username}
          src={user.avatarUrl}
          size="lg"
        />

        {user.clone && (
          <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-gradient-to-br from-[#4f9fff] to-[#a78bfa] border-2 border-[#080811] flex items-center justify-center text-[9px]">
            🐱
          </div>
        )}
      </Link>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <Link
            href={`/profile/${encodeURIComponent(user.username)}`}
            className="text-left text-[14px] font-bold text-white transition-colors hover:text-[#4f9fff]"
          >
            {user.displayName ?? user.username}
          </Link>

          {user.isVerified && (
            <span className="text-[#4f9fff] text-[11px]">✓</span>
          )}

          {user.isPremium && (
            <span className="px-1.5 py-0.5 rounded-full bg-[#a78bfa]/10 border border-[#a78bfa]/20 text-[#a78bfa] text-[9px] font-semibold">
              PRO
            </span>
          )}
        </div>

        <Link
          href={`/profile/${encodeURIComponent(user.username)}`}
          className="text-[12px] text-white/40 transition-colors hover:text-white/60"
        >
          @{user.username}
        </Link>

        {user.bio && (
          <p className="text-[12px] text-white/50 mt-1 line-clamp-1">
            {user.bio}
          </p>
        )}

        <div className="flex items-center gap-3 mt-1.5 text-[11px] text-white/30">
          <span>{user.followersCount.toLocaleString()} followers</span>

          {user.clone && (
            <Link
              href={`/messages?cloneUserId=${encodeURIComponent(user.id)}&username=${encodeURIComponent(user.username)}`}
              className="flex items-center gap-1.5 hover:text-[#c4b5fd]"
              aria-label={`Open ${user.clone.name} chat`}
            >
              <span>·</span>
              <Avatar
                name={user.clone.name}
                cloneAvatarConfig={user.clone.avatarConfig}
                isClone
                size="xs"
              />
              <span>
                {user.clone.name} Lv.{user.clone.level}
              </span>
            </Link>
          )}
        </div>
      </div>

      {/* Action buttons */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Follow button */}
        {user.isFollowedByMe ? (
          <RelationshipActionButton
            statusLabel={followLoading ? "Updating..." : "Following"}
            actionLabel="Unfollow"
            disabled={followLoading}
            onAction={() => runFollowAction(onUnfollow)}
            className="rounded-lg border border-white/[0.12] px-3 py-1.5 text-[12px] font-semibold text-white/50 transition-all hover:border-red-400/30 hover:text-red-400 disabled:opacity-50"
          />
        ) : (
          <button
            onClick={() => void runFollowAction(onFollow)}
            disabled={followLoading}
            className={cn(
              "rounded-lg border border-[#4f9fff]/25 bg-[#4f9fff]/10 px-3 py-1.5 text-[12px] font-semibold text-[#4f9fff] transition-all hover:bg-[#4f9fff]/20 disabled:opacity-50",
            )}
          >
            {followLoading ? (
              <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-current/30 border-t-current" />
            ) : (
              "Follow"
            )}
          </button>
        )}

        {/* Connect button */}
        {connStatus === "ACCEPTED" ? (
          <RelationshipActionButton
            statusLabel={connectLoading ? "Please wait..." : "Connected ✓"}
            actionLabel="Disconnect"
            disabled={connectLoading}
            onAction={() => handleDisconnect()}
            className="rounded-lg border border-emerald-400/20 bg-emerald-400/[0.08] px-3 py-1.5 text-[12px] font-semibold text-emerald-400 transition-all hover:border-red-400/30 hover:text-red-400 disabled:cursor-not-allowed disabled:opacity-50"
          />
        ) : (
          <button
            onClick={() => void handleConnect()}
            disabled={connectLoading || connStatus === "PENDING"}
            className={cn(
              "rounded-lg px-3 py-1.5 text-[12px] font-semibold transition-all disabled:cursor-not-allowed",
              connStatus === "PENDING"
                ? "border border-white/[0.1] text-white/30"
                : "border border-[#a78bfa]/25 bg-[#a78bfa]/10 text-[#a78bfa] hover:bg-[#a78bfa]/20",
            )}
          >
            {connectLoading ? (
              <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-current/30 border-t-current" />
            ) : connStatus === "PENDING" ? (
              "Pending..."
            ) : (
              "Connect"
            )}
          </button>
        )}
      </div>
    </div>
  );
}
