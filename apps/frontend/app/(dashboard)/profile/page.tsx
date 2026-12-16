
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getCurrentUser } from "@/services/api/user.api";
import type { User, Clone, Clowder } from "@/types";
import { cn, formatNumber, formatRelativeTime } from "@/lib/utils";
import { getMyClone } from "@/services/api/clone.api";
import {
  getUserPosts,
  reactToPost,
  applyPostReaction,
  optimisticallyApplyPostReaction,
  deletePost,
  type BackendPost,
} from "@/services/api/feed.api";
import type { ReactionType } from "@/types/systems";
import {
  getTrainingSessions,
  type TrainingSession,
} from "@/services/api/training.api";
import { getMyClowders } from "@/services/api/clowder.api";
import { ProfileSocialStats } from "@/components/profile/ProfileSocialStats";
import { Avatar } from "@/components/common/Avatar";
import { PostCard } from "@/components/posts/PostCard";

const TABS = ["Posts", "Clones", "Clowders", "Bookmarks"] as const;
type Tab = (typeof TABS)[number];

export default function ProfilePage() {
  const [tab, setTab] = useState<Tab>("Posts");

  const [user, setUser] = useState<User | null>(null);
  const [clone, setClone] = useState<Clone | null>(null);
  const [posts, setPosts] = useState<BackendPost[]>([]);
  const [sessions, setSessions] = useState<TrainingSession[]>([]);
  const [clowders, setClowders] = useState<Clowder[]>([]);

  const [loading, setLoading] = useState(true);

  const [postsLoading, setPostsLoading] = useState(true);
  const [postsError, setPostsError] = useState("");
  const [postReactionError, setPostReactionError] = useState("");

  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [sessionsError, setSessionsError] = useState("");

  const [clowdersLoading, setClowdersLoading] = useState(true);
  const [clowdersError, setClowdersError] = useState("");

  const [deletingPostIds, setDeletingPostIds] = useState<Set<string>>(
    new Set(),
  );

  useEffect(() => {
    async function loadData() {
      try {
        const userData = await getCurrentUser();
        setUser(userData);

        try {
          const userPosts = await getUserPosts(userData.id);
          setPosts(userPosts);
        } catch (error) {
          console.error("Failed to load profile posts:", error);
          setPostsError("Failed to load posts.");
        } finally {
          setPostsLoading(false);
        }

        try {
          const cloneData = await getMyClone();
          setClone(cloneData);
        } catch (error) {
          console.error("Failed to load clone:", error);
        }
      } catch (error) {
        console.error("Failed to load user:", error);
        setPostsError("Could not load your profile.");
        setPostsLoading(false);
      } finally {
        setLoading(false);
      }

      try {
        const result = await getTrainingSessions();
        setSessions(result.data);
      } catch (error) {
        console.error("Failed to load training history:", error);
        setSessionsError("Failed to load training history.");
      } finally {
        setSessionsLoading(false);
      }

      try {
        const myClowders = await getMyClowders();
        setClowders(myClowders);
      } catch (error) {
        console.error("Failed to load joined Clowders:", error);
        setClowdersError("Failed to load your Clowders.");
      } finally {
        setClowdersLoading(false);
      }
    }

    loadData();
  }, []);

  async function handlePostReaction(postId: string, type: ReactionType) {
    const previousPost = posts.find((post) => post.id === postId);
    if (!previousPost) return;

    setPosts((current) =>
      current.map((post) =>
        post.id === postId
          ? optimisticallyApplyPostReaction(post, type)
          : post,
      ),
    );

    try {
      setPostReactionError("");
      const result = await reactToPost(postId, type);
      setPosts((current) =>
        current.map((post) =>
          post.id === postId
            ? applyPostReaction(previousPost, type, result)
            : post,
        ),
      );
    } catch (error) {
      setPosts((current) =>
        current.map((post) => (post.id === postId ? previousPost : post)),
      );
      console.error("Failed to update post reaction:", error);
      setPostReactionError(
        error instanceof Error ? error.message : "Could not react to post.",
      );
    }
  }

  async function handleDeletePost(postId: string) {
    if (deletingPostIds.has(postId)) return;

    setDeletingPostIds((prev) => new Set(prev).add(postId));
    try {
      await deletePost(postId);
      setPosts((prev) => prev.filter((post) => post.id !== postId));
    } catch (error) {
      console.error("Failed to delete post:", error);
      window.alert(
        error instanceof Error ? error.message : "Could not delete post.",
      );
    } finally {
      setDeletingPostIds((prev) => {
        const next = new Set(prev);
        next.delete(postId);
        return next;
      });
    }
  }

  if (loading) {
    return <p className="text-white">Loading profile...</p>;
  }

  if (!user) {
    return (
      <p className="text-red-400 text-center py-10">
        Could not load your profile. Please try again.
      </p>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[760px] px-3 py-4 sm:px-6 sm:py-6">
      {/* Profile header */}
      <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] overflow-hidden mb-5">
        <div className="h-32 bg-gradient-to-r from-[#4f9fff]/20 via-[#a78bfa]/20 to-[#22d3ee]/20 relative">
          <div
            className="absolute inset-0 opacity-30"
            style={{
              backgroundImage:
                "radial-gradient(circle at 30% 50%, rgba(79,159,255,0.4) 0%, transparent 60%)",
            }}
          />
        </div>

        <div className="px-3 pb-5 sm:px-6">
          <div className="flex items-end justify-between -mt-10 mb-4">
            <div className="flex items-end gap-3">
              <Link
                href={`/profile/${encodeURIComponent(user.username)}`}
                aria-label={`View ${user.displayName || user.username}'s profile`}
                className="rounded-full"
              >
                <Avatar
                  name={user.displayName || user.username || "U"}
                  src={user.avatarUrl}
                  size="xl"
                  className="border-4 border-[#080811] ring-2 ring-white/[0.08]"
                />
              </Link>

              <Link
                href={`/messages?cloneUserId=${encodeURIComponent(user.id)}&username=${encodeURIComponent(user.username)}`}
                aria-label={`Open ${clone?.name || "Clone"} chat`}
                className="mb-1 rounded-full"
              >
                <Avatar
                  name={clone?.name || "Clone"}
                  cloneAvatarConfig={clone?.avatarConfig}
                  isClone
                  size="md"
                  className="border-4 border-[#080811] shadow-[0_0_20px_rgba(79,159,255,0.3)]"
                />
              </Link>
            </div>

            <Link
              href="/settings"
              className="mb-1 rounded-[9px] border border-white/[0.12] px-4 py-2 text-[13px] text-white/70 transition-colors hover:bg-white/[0.05] hover:text-white"
            >
              Edit Profile
            </Link>
          </div>

          <div className="flex items-start justify-between flex-wrap gap-3 mb-3">
            <div>
              <div className="flex items-center gap-2">
                <Link
                  href={`/profile/${encodeURIComponent(user.username)}`}
                  className="text-xl font-bold text-white hover:text-[#7cb4ff]"
                >
                  {user.displayName || user.username}
                </Link>

                {user.isVerified && (
                  <span className="text-[#4f9fff] text-sm" title="Verified">
                    ✓
                  </span>
                )}

                {user.isPremium && (
                  <span className="px-2 py-0.5 rounded-full border border-[#a78bfa]/25 bg-[#a78bfa]/10 text-[#a78bfa] text-[10px] font-semibold">
                    Premium
                  </span>
                )}
              </div>

              <p className="text-[13px] text-white/40">
                @{user.username}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href={`/messages?cloneUserId=${encodeURIComponent(user.id)}&username=${encodeURIComponent(user.username)}`}
                aria-label={`Open ${clone?.name || "Clone"} chat`}
                className="rounded-full"
              >
                <Avatar
                  name={clone?.name || "Clone"}
                  cloneAvatarConfig={clone?.avatarConfig}
                  isClone
                  size="sm"
                />
              </Link>

              <div>
                <Link
                  href={`/messages?cloneUserId=${encodeURIComponent(user.id)}&username=${encodeURIComponent(user.username)}`}
                  className="text-[13px] font-semibold text-white hover:text-[#c4b5fd]"
                >
                  {clone?.name || "No Clone"}
                </Link>

                <p className="text-[11px] text-[#4f9fff]">
                  🔍 {clone?.mood || "Unknown"} · Lv.
                  {clone?.level || 1}
                </p>
              </div>
            </div>
          </div>

          <p className="text-[13px] text-white/55 leading-relaxed mb-4">
            {user.bio || "No bio added yet"}
          </p>

          <ProfileSocialStats
            userId={user.id}
            followersCount={user.followersCount}
            followingCount={user.followingCount}
            clowdersCount={user.clowdersCount}
            extraStats={[
              {
                label: "Clone Lv.",
                value: clone?.level || 1,
                color: "text-[#a78bfa]",
              },
              {
                label: "Accuracy",
                value: `${clone?.accuracyPercent || 0}%`,
                color: "text-[#22d3ee]",
              },
            ]}
          />
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-0.5 bg-white/[0.03] border border-white/[0.07] rounded-xl p-1 mb-5">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              "flex-1 py-1.5 rounded-[8px] text-[13px] font-medium transition-all",
              tab === t
                ? "bg-[#4f9fff]/15 text-[#4f9fff]"
                : "text-white/40 hover:text-white/70",
            )}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Posts */}
      {tab === "Posts" && (
        <div className="space-y-4">
          {postReactionError && (
            <p role="alert" className="text-sm text-red-400">
              {postReactionError}
            </p>
          )}
          {postsLoading ? (
            <p className="text-center text-white/40 py-8">
              Loading posts...
            </p>
          ) : postsError ? (
            <p className="text-center text-red-400 py-8">
              {postsError}
            </p>
          ) : posts.length === 0 ? (
            <p className="text-center text-white/40 py-8">
              You haven&apos;t published any posts yet.
            </p>
          ) : (
            posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                onReaction={handlePostReaction}
                onDelete={handleDeletePost}
                showRepostsCount
              />
            ))
          )}
        </div>
      )}

      {/* Clones */}
      {tab === "Clones" && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#4f9fff]/20 bg-gradient-to-br from-[#4f9fff]/[0.04] to-[#a78bfa]/[0.03] p-5">
            <Link
              href={`/messages?cloneUserId=${encodeURIComponent(user.id)}&username=${encodeURIComponent(user.username)}`}
              className="mb-4 flex items-center gap-3 rounded-lg"
              aria-label={`Open ${clone?.name || "Clone"} chat`}
            >
              <Avatar
                name={clone?.name || "Clone"}
                cloneAvatarConfig={clone?.avatarConfig}
                isClone
                size="lg"
              />

              <div className="min-w-0">
                <p className="text-[16px] font-bold text-white">
                  {clone?.name || "No Clone"}
                </p>

                <p className="text-[12px] text-white/40">
                  Level {clone?.level || 1} ·{" "}
                  {clone?.personalityProgress || 0}% trained ·{" "}
                  {clone?.trainingCount || 0} sessions
                </p>
              </div>

              <div className="ml-auto flex items-center gap-1.5">
                <span
                  className={cn(
                    "w-2 h-2 rounded-full",
                    clone?.isOnline ? "bg-emerald-400" : "bg-white/30",
                  )}
                />

                <span
                  className={cn(
                    "text-[11px]",
                    clone?.isOnline
                      ? "text-emerald-400"
                      : "text-white/40",
                  )}
                >
                  {clone?.isOnline ? "Online" : "Offline"}
                </span>
              </div>
            </Link>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {[
                {
                  label: "Personality",
                  value: `${clone?.personalityProgress || 0}%`,
                  color: "#4f9fff",
                },
                {
                  label: "Intelligence",
                  value: String(clone?.intelligenceScore || 0),
                  color: "#a78bfa",
                },
                {
                  label: "Accuracy",
                  value: `${clone?.accuracyPercent || 0}%`,
                  color: "#22d3ee",
                },
              ].map(({ label, value, color }) => (
                <div
                  key={label}
                  className="text-center p-3 rounded-xl bg-white/[0.04] border border-white/[0.07]"
                >
                  <p
                    className="text-[18px] font-bold"
                    style={{ color }}
                  >
                    {value}
                  </p>

                  <p className="text-[10px] text-white/35 mt-0.5">
                    {label}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Real training history */}
          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-white/30 mb-4">
              Recent Training Activity
            </p>

            {sessionsLoading ? (
              <p className="text-sm text-white/40">
                Loading training history...
              </p>
            ) : sessionsError ? (
              <p className="text-sm text-red-400">
                {sessionsError}
              </p>
            ) : sessions.length === 0 ? (
              <p className="text-sm text-white/40">
                No training sessions yet. Train your Clone to see its
                activity here.
              </p>
            ) : (
              <div className="space-y-4">
                {sessions.map((session) => (
                  <div
                    key={session.id}
                    className="flex items-start gap-3 border-b border-white/[0.05] last:border-0 pb-4 last:pb-0"
                  >
                    <span className="text-lg mt-0.5">⚡</span>

                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-medium text-white/75">
                        Training session
                      </p>

                      <p className="text-[12px] text-white/50 mt-1 break-words">
                        {session.prompt}
                      </p>

                      {session.aiAnalysis && (
                        <p className="text-[12px] text-white/40 mt-2 break-words">
                          {session.aiAnalysis}
                        </p>
                      )}

                      <div className="flex items-center flex-wrap gap-2 mt-2">
                        <span className="text-[10px] px-2 py-1 rounded-full bg-[#4f9fff]/10 text-[#4f9fff] capitalize">
                          {session.quality} quality
                        </span>

                        <span className="text-[10px] text-[#a78bfa]">
                          +{session.pointsEarned} points
                        </span>

                        <span className="text-[10px] text-white/30">
                          {formatRelativeTime(session.createdAt)}
                        </span>
                      </div>

                      {Object.keys(session.traitDeltas || {}).length > 0 && (
                        <div className="flex flex-wrap gap-2 mt-2">
                          {Object.entries(session.traitDeltas).map(
                            ([trait, change]) => (
                              <span
                                key={trait}
                                className="text-[10px] text-white/45"
                              >
                                {trait}: {change > 0 ? "+" : ""}
                                {change}
                              </span>
                            ),
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Clowders */}
      {tab === "Clowders" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
            <div>
              <h2 className="text-sm font-semibold text-white">Your Clowders</h2>
              <p className="mt-1 text-xs text-white/40">
                View, join, and create Clowders.
              </p>
            </div>
            <Link
              href="/clowders"
              className="shrink-0 rounded-lg bg-[#4f9fff] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#398be8]"
            >
              Create Clowder
            </Link>
          </div>
          {clowdersLoading ? (
            <p className="text-center text-white/40 py-8">
              Loading your Clowders...
            </p>
          ) : clowdersError ? (
            <p className="text-center text-red-400 py-8">
              {clowdersError}
            </p>
          ) : clowders.length === 0 ? (
            <p className="text-center text-white/40 py-8">
              You haven&apos;t joined any Clowders yet.
            </p>
          ) : (
            clowders.map((clowder) => (
              <div
                key={clowder.id}
                className="flex items-center gap-4 p-4 rounded-xl border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.05] transition-all"
              >
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#a78bfa]/20 to-[#22d3ee]/20 border border-white/[0.08] flex items-center justify-center text-xl shrink-0 overflow-hidden">
                  {clowder.avatarUrl ? (
                    <img
                      src={clowder.avatarUrl}
                      alt={clowder.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>{clowder.name.slice(0, 1).toUpperCase()}</span>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <p className="text-[14px] font-bold text-white">
                    {clowder.name}
                  </p>

                  <p className="text-[11px] text-white/40">
                    {formatNumber(clowder.membersCount)} members
                  </p>

                  {clowder.description && (
                    <p className="text-[11px] text-white/35 mt-1 line-clamp-2">
                      {clowder.description}
                    </p>
                  )}
                </div>

                <span className="px-3 py-1.5 rounded-lg border border-emerald-400/20 bg-emerald-400/5 text-[11px] text-emerald-400 shrink-0">
                  Joined
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {/* Bookmarks */}
      {tab === "Bookmarks" && (
        <div className="text-center py-10 rounded-2xl border border-white/[0.07] bg-white/[0.02]">
          <p className="text-2xl mb-2">🔖</p>

          <p className="text-sm text-white/60">
            Bookmark functionality is not available yet.
          </p>
        </div>
      )}
    </div>
  );
}
