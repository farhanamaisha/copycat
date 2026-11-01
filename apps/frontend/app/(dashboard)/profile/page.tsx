
"use client";

import { useEffect, useState } from "react";
import { getCurrentUser } from "@/services/api/user.api";
import type { User, Clone, Clowder } from "@/types";
import { cn, formatNumber, formatRelativeTime } from "@/lib/utils";
import { getMyClone } from "@/services/api/clone.api";
import {
  getUserPosts,
  likePost,
  type BackendPost,
} from "@/services/api/feed.api";
import {
  getTrainingSessions,
  type TrainingSession,
} from "@/services/api/training.api";
import { getMyClowders } from "@/services/api/clowder.api";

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

  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [sessionsError, setSessionsError] = useState("");

  const [clowdersLoading, setClowdersLoading] = useState(true);
  const [clowdersError, setClowdersError] = useState("");

  const [likingPostIds, setLikingPostIds] = useState<Set<string>>(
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

  async function toggleLike(postId: string) {
    if (likingPostIds.has(postId)) return;

    setLikingPostIds((prev) => new Set(prev).add(postId));

    try {
      const updatedPost = await likePost(postId);

      setPosts((prev) =>
        prev.map((post) =>
          post.id === postId ? updatedPost : post,
        ),
      );
    } catch (error) {
      console.error("Failed to update like:", error);
    } finally {
      setLikingPostIds((prev) => {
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
    <div className="max-w-[760px] mx-auto px-6 py-6">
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

        <div className="px-6 pb-5">
          <div className="flex items-end justify-between -mt-10 mb-4">
            <div className="flex items-end gap-3">
              <div className="w-20 h-20 rounded-full bg-gradient-to-br from-white/10 to-white/5 border-4 border-[#080811] flex items-center justify-center text-2xl font-bold text-white/60 ring-2 ring-white/[0.08]">
                {(user.displayName || user.username || "U")
                  .slice(0, 2)
                  .toUpperCase()}
              </div>

              <div className="w-14 h-14 rounded-full bg-gradient-to-br from-[#4f9fff] via-[#a78bfa] to-[#22d3ee] border-4 border-[#080811] flex items-center justify-center text-xl shadow-[0_0_20px_rgba(79,159,255,0.3)] mb-1">
                🐱
              </div>
            </div>

            <div className="flex items-center gap-2 mb-1">
              <span className="px-4 py-2 rounded-[9px] border border-white/[0.12] text-[13px] text-white/50">
                Your Profile
              </span>
            </div>
          </div>

          <div className="flex items-start justify-between flex-wrap gap-3 mb-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold text-white">
                  {user.displayName || user.username}
                </h2>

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
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#4f9fff] to-[#a78bfa] flex items-center justify-center text-sm">
                🐱
              </div>

              <div>
                <p className="text-[13px] font-semibold text-white">
                  {clone?.name || "No Clone"}
                </p>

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

          <div className="flex items-center gap-0 flex-wrap">
            {[
              {
                label: "Followers",
                value: formatNumber(user.followersCount || 0),
                color: "text-[#4f9fff]",
              },
              {
                label: "Following",
                value: formatNumber(user.followingCount || 0),
                color: "text-white",
              },
              {
                label: "Clowders",
                value: String(user.clowdersCount || 0),
                color: "text-white",
              },
              {
                label: "Clone Lv.",
                value: String(clone?.level || 1),
                color: "text-[#a78bfa]",
              },
              {
                label: "Accuracy",
                value: `${clone?.accuracyPercent || 0}%`,
                color: "text-[#22d3ee]",
              },
            ].map(({ label, value, color }, i, arr) => (
              <div key={label} className="flex items-center">
                <div className="text-center px-4 py-1">
                  <p className={cn("text-[15px] font-bold", color)}>
                    {value}
                  </p>
                  <p className="text-[11px] text-white/35">
                    {label}
                  </p>
                </div>

                {i < arr.length - 1 && (
                  <div className="w-px h-6 bg-white/[0.08]" />
                )}
              </div>
            ))}
          </div>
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
              <div
                key={post.id}
                className="rounded-2xl border border-white/[0.07] bg-white/[0.02] hover:bg-white/[0.035] hover:-translate-y-0.5 transition-all p-5"
              >
                <p className="text-[14px] text-white/82 leading-relaxed mb-3">
                  {post.content}
                </p>

                {post.tags.length > 0 && (
                  <div className="flex gap-2 mb-3 flex-wrap">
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

                <div className="flex items-center justify-between pt-3 border-t border-white/[0.05]">
                  <span className="text-[11px] text-white/25">
                    {formatRelativeTime(post.createdAt)}
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      disabled={likingPostIds.has(post.id)}
                      onClick={() => toggleLike(post.id)}
                      className={cn(
                        "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12px] font-medium transition-all disabled:opacity-50",
                        post.isLiked
                          ? "text-red-400"
                          : "text-white/35 hover:text-white/70 hover:bg-white/[0.05]",
                      )}
                    >
                      {post.isLiked ? "❤️" : "🤍"}{" "}
                      {formatNumber(post.likesCount)}
                    </button>

                    <span className="flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] text-white/35">
                      💬 {formatNumber(post.commentsCount)}
                    </span>

                    <span className="flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] text-white/35">
                      🔁 {formatNumber(post.repostsCount)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Clones */}
      {tab === "Clones" && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#4f9fff]/20 bg-gradient-to-br from-[#4f9fff]/[0.04] to-[#a78bfa]/[0.03] p-5">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#4f9fff] via-[#a78bfa] to-[#22d3ee] flex items-center justify-center text-xl shadow-[0_0_16px_rgba(79,159,255,0.3)]">
                🐱
              </div>

              <div>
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
            </div>

            <div className="grid grid-cols-3 gap-3">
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
