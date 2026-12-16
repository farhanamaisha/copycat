
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Avatar } from "@/components/common/Avatar";
import { RelationshipActionButton } from "@/components/social/RelationshipActionButton";
import { Badge } from "@/components/common/Badge";
import { Icons } from "@/components/common/Icons";
import { cn, formatNumber } from "@/lib/utils";
import {
  getSuggestedUsers,
  followUser,
  unfollowUser,
  type SearchedUser,
} from "@/services/api/social.api";
import {
  getSuggestedClowders,
  joinClowder,
} from "@/services/api/clowder.api";
import {
  getFeed,
  type BackendPost,
} from "@/services/api/feed.api";
import type { Clowder } from "@/types";

const TABS = ["Trending", "People", "Clowders", "Posts"] as const;
type Tab = (typeof TABS)[number];

export default function ExplorePage() {
  const [tab, setTab] = useState<Tab>("Trending");
  const [search, setSearch] = useState("");

  const [users, setUsers] = useState<SearchedUser[]>([]);
  const [clowders, setClowders] = useState<Clowder[]>([]);
  const [posts, setPosts] = useState<BackendPost[]>([]);

  const [following, setFollowing] = useState<Set<string>>(new Set());
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadExploreData = useCallback(async () => {
    setLoading(true);
    setError("");

    const results = await Promise.allSettled([
      getSuggestedUsers(),
      getSuggestedClowders(),
      getFeed({ limit: 20, offset: 0 }),
    ]);

    const errors: string[] = [];

    if (results[0].status === "fulfilled") {
      const suggestedUsers = results[0].value.data ?? [];

      setUsers(suggestedUsers);

      setFollowing(
        new Set(
          suggestedUsers
            .filter((user) => user.isFollowedByMe)
            .map((user) => user.id)
        )
      );
    } else {
      errors.push("Could not load suggested users.");
    }

    if (results[1].status === "fulfilled") {
      setClowders(results[1].value);
    } else {
      errors.push("Could not load suggested clowders.");
    }

    if (results[2].status === "fulfilled") {
      setPosts(results[2].value);
    } else {
      errors.push("Could not load posts.");
    }

    if (errors.length > 0) {
      setError(errors.join(" "));
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    void loadExploreData();
  }, [loadExploreData]);

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return users;

    return users.filter(
      (user) =>
        user.username.toLowerCase().includes(query) ||
        (user.displayName ?? "").toLowerCase().includes(query)
    );
  }, [users, search]);

  const filteredClowders = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return clowders;

    return clowders.filter(
      (clowder) =>
        clowder.name.toLowerCase().includes(query) ||
        (clowder.description ?? "").toLowerCase().includes(query)
    );
  }, [clowders, search]);

  const filteredPosts = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return posts;

    return posts.filter(
      (post) =>
        post.content.toLowerCase().includes(query) ||
        post.author.username.toLowerCase().includes(query) ||
        post.author.displayName.toLowerCase().includes(query)
    );
  }, [posts, search]);

  async function updateFollowStatus(
    user: SearchedUser,
    shouldFollow: boolean,
  ) {
    if (updatingId) return;

    setUpdatingId(user.id);
    setError("");

    try {
      const result = shouldFollow
        ? await followUser(user.id)
        : await unfollowUser(user.id);
      const isFollowing = result.data.following;

      setFollowing((previous) => {
        const next = new Set(previous);

        if (isFollowing) {
          next.add(user.id);
        } else {
          next.delete(user.id);
        }

        return next;
      });
      setUsers((previous) =>
        previous.map((item) =>
          item.id === user.id
            ? {
                ...item,
                isFollowedByMe: isFollowing,
                followersCount: Math.max(
                  0,
                  item.followersCount + (isFollowing ? 1 : -1),
                ),
              }
            : item,
        ),
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not update follow status."
      );
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleJoin(clowder: Clowder) {
    if (updatingId) return;

    setUpdatingId(clowder.id);
    setError("");

    try {
      await joinClowder(clowder.id);

      setClowders((previous) =>
        previous.filter((item) => item.id !== clowder.id)
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not join this clowder."
      );
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[900px] px-3 py-4 sm:px-6 sm:py-6">
      <div className="flex items-center gap-3 px-4 py-3 rounded-xl border border-white/[0.1] bg-white/[0.03] mb-6 focus-within:border-[#4f9fff]/40 transition-colors">
        <Icons.Search size={18} className="text-white/30 shrink-0" />

        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search people, clowders, and posts..."
          className="flex-1 bg-transparent text-[14px] text-white placeholder:text-white/25 outline-none"
        />
      </div>

      <div className="flex items-center gap-1 bg-white/[0.03] border border-white/[0.07] rounded-xl p-1 w-fit mb-6">
        {TABS.map((item) => (
          <button
            key={item}
            onClick={() => setTab(item)}
            className={cn(
              "px-4 py-1.5 rounded-[8px] text-[13px] font-medium transition-all",
              tab === item
                ? "bg-[#4f9fff]/15 text-[#4f9fff]"
                : "text-white/40 hover:text-white/70"
            )}
          >
            {item}
          </button>
        ))}
      </div>

      {error && (
        <p className="text-sm text-red-400 mb-4">{error}</p>
      )}

      {loading ? (
        <p className="text-center py-20 text-sm text-white/40">
          Loading Explore...
        </p>
      ) : (
        <>
          {tab === "Trending" && (
            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-widest text-white/30 mb-3">
                Popular Posts
              </h3>

              <PostList posts={filteredPosts.slice(0, 10)} />
            </div>
          )}

          {tab === "People" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {filteredUsers.map((user) => {
                const isFollowing = following.has(user.id);

                return (
                  <div
                    key={user.id}
                    className="flex items-center gap-4 p-4 rounded-xl border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.05] transition-all"
                  >
                    <Avatar
                      name={user.displayName || user.username}
                      src={user.avatarUrl ?? undefined}
                      size="lg"
                    />

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-[14px] font-bold text-white truncate">
                          {user.displayName || user.username}
                        </p>

                        {user.isVerified && (
                          <span className="text-[#4f9fff] text-[11px]">
                            ✓
                          </span>
                        )}

                        {user.isPremium && (
                          <Badge variant="purple" size="sm">
                            Pro
                          </Badge>
                        )}
                      </div>

                      <p className="text-[12px] text-white/40">
                        @{user.username}
                      </p>

                      <p className="text-[12px] text-white/35 mt-1">
                        {formatNumber(user.followersCount)} followers
                      </p>
                    </div>

                    {isFollowing ? (
                      <RelationshipActionButton
                        statusLabel={
                          updatingId === user.id ? "..." : "Following"
                        }
                        actionLabel="Unfollow"
                        disabled={updatingId === user.id}
                        onAction={() =>
                          updateFollowStatus(user, false)
                        }
                        className="shrink-0 rounded-lg border border-white/[0.12] px-3 py-1.5 text-[12px] font-semibold text-white/50 transition-all hover:border-red-400/30 hover:text-red-400 disabled:opacity-50"
                      />
                    ) : (
                      <button
                        onClick={() =>
                          void updateFollowStatus(user, true)
                        }
                        disabled={updatingId === user.id}
                        className={cn(
                          "shrink-0 rounded-lg px-3 py-1.5 text-[12px] font-semibold transition-all disabled:opacity-50",
                          "border border-[#4f9fff]/25 bg-[#4f9fff]/10 text-[#4f9fff] hover:bg-[#4f9fff]/20",
                        )}
                      >
                        {updatingId === user.id ? "..." : "Follow"}
                      </button>
                    )}
                  </div>
                );
              })}

              {filteredUsers.length === 0 && <EmptyState />}
            </div>
          )}

          {tab === "Clowders" && (
            <div className="space-y-4">
              {filteredClowders.map((clowder) => (
                <div
                  key={clowder.id}
                  className="flex items-start gap-4 p-4 rounded-xl border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.05] transition-all"
                >
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#a78bfa]/20 to-[#22d3ee]/20 border border-white/[0.08] flex items-center justify-center text-xl shrink-0 overflow-hidden">
                    {clowder.avatarUrl ? (
                      <img
                        src={clowder.avatarUrl}
                        alt=""
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      "🐾"
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-[14px] font-bold text-white">
                      {clowder.name}
                    </p>

                    <p className="text-[12px] text-white/50 mb-2 line-clamp-1">
                      {clowder.description || "No description provided."}
                    </p>

                    <p className="text-[11px] text-white/30">
                      {formatNumber(clowder.membersCount)} members
                    </p>
                  </div>

                  <button
                    onClick={() => void handleJoin(clowder)}
                    disabled={updatingId === clowder.id}
                    className="shrink-0 px-3 py-1.5 rounded-lg text-[12px] font-semibold bg-[#a78bfa]/10 border border-[#a78bfa]/25 text-[#a78bfa] hover:bg-[#a78bfa]/20 transition-all disabled:opacity-50"
                  >
                    {updatingId === clowder.id ? "..." : "Join"}
                  </button>
                </div>
              ))}

              {filteredClowders.length === 0 && <EmptyState />}
            </div>
          )}

          {tab === "Posts" && (
            <PostList posts={filteredPosts} />
          )}
        </>
      )}
    </div>
  );
}

function PostList({ posts }: { posts: BackendPost[] }) {
  if (posts.length === 0) {
    return <EmptyState />;
  }

  return (
    <div className="space-y-4">
      {posts.map((post) => (
        <div
          key={post.id}
          className="p-5 rounded-2xl border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.04] transition-all"
        >
          <div className="flex items-center gap-3 mb-3">
            <Avatar
              name={post.author.displayName}
              src={post.author.avatarUrl ?? undefined}
              size="md"
            />

            <div>
              <p className="text-[13px] font-semibold text-white">
                {post.author.displayName}
              </p>

              <p className="text-[11px] text-white/35">
                @{post.author.username}
              </p>
            </div>
          </div>

          <p className="text-[14px] text-white/75 leading-relaxed mb-3">
            {post.content}
          </p>

          <div className="flex items-center gap-4 text-[12px] text-white/30">
            <span>❤️ {formatNumber(post.likesCount)}</span>
            <span>💬 {formatNumber(post.commentsCount)}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function EmptyState() {
  return (
    <div className="text-center py-16">
      <p className="text-white/40 text-sm">
        No results found.
      </p>
    </div>
  );
}
