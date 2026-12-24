
"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { getUserByUsername, getCurrentUser } from "@/services/api/user.api";
import { getUserClowders } from "@/services/api/clowder.api";
import {
  deletePost,
  getUserPosts,
  reactToPost,
  applyPostReaction,
  optimisticallyApplyPostReaction,
  type BackendPost,
} from "@/services/api/feed.api";
import {
  followUser,
  unfollowUser,
  getFollowStatus,
  getConnectionStatus,
  sendConnection,
  respondToConnection,
  removeConnection,
} from "@/services/api/social.api";
import type { Clone, Clowder, User } from "@/types";
import type { ReactionType } from "@/types/systems";
import { cn } from "@/lib/utils";
import { openConversation } from "@/services/api/message.api";
import { getCloneByUserId } from "@/services/api/clone.api";
import { ProfileSocialStats } from "@/components/profile/ProfileSocialStats";
import { Avatar } from "@/components/common/Avatar";
import { RelationshipActionButton } from "@/components/social/RelationshipActionButton";
import { PostCard } from "@/components/posts/PostCard";

type ProfileTab = "Posts" | "Clones" | "Clowders";

type ConnectionStatus = {
  status: "NONE" | "PENDING" | "ACCEPTED" | "REJECTED";
  connectionId: string | null;
  isSender: boolean;
};

const initialConnectionStatus: ConnectionStatus = {
  status: "NONE",
  connectionId: null,
  isSender: false,
};

export default function UserProfilePage() {
  const params = useParams();
  const router = useRouter();
  const username = params.username as string;

  const [user, setUser] = useState<User | null>(null);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<ProfileTab>("Posts");
  const [tabLoading, setTabLoading] = useState<ProfileTab | null>("Posts");
  const [tabError, setTabError] = useState<string | null>(null);
  const [postReactionError, setPostReactionError] = useState<string | null>(
    null,
  );
  const [profilePosts, setProfilePosts] = useState<BackendPost[]>([]);
  const [profileClone, setProfileClone] = useState<Clone | null>(null);
  const [profileClowders, setProfileClowders] = useState<Clowder[]>([]);
  const [isFollowing, setIsFollowing] = useState(false);
  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionStatus>(initialConnectionStatus);
  const [relationshipActionError, setRelationshipActionError] = useState<
    string | null
  >(null);

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [openingDirectMessage, setOpeningDirectMessage] = useState(false);
  const [openingCloneChat, setOpeningCloneChat] = useState(false);
  const [chatActionError, setChatActionError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const activeProfileIdRef = useRef<string | null>(null);
  const activeTabRef = useRef<ProfileTab>("Posts");
  const profileLoadIdRef = useRef(0);
  const loadedTabsRef = useRef(new Set<string>());
  const inFlightTabsRef = useRef(new Set<string>());

  const isOwnProfile = !!currentUser && currentUser.id === user?.id;

  async function loadProfileTab(
    tab: ProfileTab,
    targetUser: User,
    profileLoadId = profileLoadIdRef.current,
  ) {
    const key = `${targetUser.id}:${tab}`;
    const requestKey = `${profileLoadId}:${key}`;

    if (
      profileLoadId !== profileLoadIdRef.current ||
      activeProfileIdRef.current !== targetUser.id
    ) {
      return;
    }

    activeTabRef.current = tab;
    setActiveTab(tab);
    setTabError(null);

    if (loadedTabsRef.current.has(key)) {
      setTabLoading(null);
      return;
    }

    if (inFlightTabsRef.current.has(requestKey)) {
      setTabLoading(tab);
      return;
    }

    inFlightTabsRef.current.add(requestKey);
    setTabLoading(tab);

    try {
      if (tab === "Posts") {
        const posts = await getUserPosts(targetUser.id);
        if (profileLoadId !== profileLoadIdRef.current) return;
        setProfilePosts(posts);
      } else if (tab === "Clones") {
        const clone = targetUser.clone
          ? await getCloneByUserId(targetUser.id)
          : null;
        if (profileLoadId !== profileLoadIdRef.current) return;
        setProfileClone(clone);
      } else {
        const clowders = await getUserClowders(targetUser.id);
        if (profileLoadId !== profileLoadIdRef.current) return;
        setProfileClowders(clowders);
      }

      loadedTabsRef.current.add(key);
    } catch (tabLoadError) {
      if (
        profileLoadId === profileLoadIdRef.current &&
        activeTabRef.current === tab
      ) {
        setTabError(
          tabLoadError instanceof Error
            ? tabLoadError.message
            : `Could not load ${tab.toLowerCase()}.`,
        );
      }
    } finally {
      inFlightTabsRef.current.delete(requestKey);
      if (
        profileLoadId === profileLoadIdRef.current &&
        activeTabRef.current === tab
      ) {
        setTabLoading(null);
      }
    }
  }

  function handleTabChange(tab: ProfileTab) {
    activeTabRef.current = tab;
    setActiveTab(tab);
    if (tab === "Posts") setPostReactionError(null);
    if (user) void loadProfileTab(tab, user);
  }

  useEffect(() => {
    let cancelled = false;
    const profileLoadId = ++profileLoadIdRef.current;

    async function loadUser() {
      try {
        setLoading(true);
        setError(null);
        setTabError(null);
        setPostReactionError(null);
        setActiveTab("Posts");
        activeTabRef.current = "Posts";
        activeProfileIdRef.current = null;
        loadedTabsRef.current.clear();
        inFlightTabsRef.current.clear();
        setTabLoading("Posts");
        setProfilePosts([]);
        setProfileClone(null);
        setProfileClowders([]);
        setIsFollowing(false);
        setConnectionStatus(initialConnectionStatus);
        setUser(null);
        setCurrentUser(null);
        const [profile, me] = await Promise.all([
          getUserByUsername(username),
          getCurrentUser(),
        ]);

        if (cancelled) return;

        activeProfileIdRef.current = profile.id;
        setUser(profile);
        setCurrentUser(me);
        void loadProfileTab("Posts", profile, profileLoadId);

        if (profile.id !== me.id) {
          const [followStatus, connection] = await Promise.all([
            getFollowStatus(profile.id),
            getConnectionStatus(profile.id),
          ]);

          if (cancelled) return;

          setIsFollowing(followStatus.data.isFollowing);
          setConnectionStatus(connection.data);
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Failed to load user profile:", err);
          setError(
            err instanceof Error ? err.message : "Failed to load profile."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    if (username) {
      loadUser();
    }

    return () => {
      cancelled = true;
    };
  }, [username]);

  async function handleFollow(shouldFollow: boolean) {
    if (!user || actionLoading || isOwnProfile) return;

    try {
      setActionLoading(true);
      setRelationshipActionError(null);

      if (shouldFollow) await followUser(user.id);
      else await unfollowUser(user.id);

      setIsFollowing(shouldFollow);
      setUser((current) =>
        current
          ? {
              ...current,
              followersCount: Math.max(
                0,
                current.followersCount + (shouldFollow ? 1 : -1),
              ),
            }
          : current,
      );
    } catch (err) {
      console.error("Follow action failed:", err);
      setRelationshipActionError(
        err instanceof Error ? err.message : "Follow action failed.",
      );
    } finally {
      setActionLoading(false);
    }
  }

  async function handleConnectionAction(
    action: "send" | "cancel" | "accept" | "reject" | "remove"
  ) {
    if (!user || actionLoading || isOwnProfile) return;

    try {
      setActionLoading(true);
      setRelationshipActionError(null);

      if (action === "send") {
        const result = await sendConnection(user.id);
        setConnectionStatus({
          status: result.data.connection.status,
          connectionId: result.data.connection.id,
          isSender: true,
        });
      }

      if (action === "cancel" || action === "remove") {
        if (!connectionStatus.connectionId) {
          setRelationshipActionError(
            "Could not find this connection request. Refresh the profile and try again.",
          );
          return;
        }

        const confirmed = window.confirm(
          action === "remove"
            ? "Are you sure you want to remove this connection?"
            : "Cancel this connection request?"
        );

        if (!confirmed) return;

        await removeConnection(connectionStatus.connectionId);
        setConnectionStatus(initialConnectionStatus);
      }

      if (action === "accept" || action === "reject") {
        if (!connectionStatus.connectionId) {
          setRelationshipActionError(
            "Could not find this connection request. Refresh the profile and try again.",
          );
          return;
        }

        await respondToConnection(
          connectionStatus.connectionId,
          action === "accept" ? "ACCEPTED" : "REJECTED"
        );
        setConnectionStatus({
          ...connectionStatus,
          status: action === "accept" ? "ACCEPTED" : "REJECTED",
        });
        if (action === "accept" && !isFollowing) {
          setIsFollowing(true);
          setUser((current) =>
            current
              ? { ...current, followersCount: current.followersCount + 1 }
              : current,
          );
        }
      }
    } catch (err) {
      console.error("Connection action failed:", err);
      setRelationshipActionError(
        err instanceof Error ? err.message : "Connection action failed.",
      );
    } finally {
      setActionLoading(false);
    }
  }

  async function handleOpenDirectMessage() {
    if (
      !user ||
      isOwnProfile ||
      connectionStatus.status !== "ACCEPTED" ||
      openingDirectMessage
    ) return;

    setOpeningDirectMessage(true);
    setChatActionError(null);

    try {
      const conversation = await openConversation(user.id);
      router.push(
        `/messages?conversationId=${encodeURIComponent(conversation.id)}`,
      );
    } catch (err) {
      setChatActionError(
        err instanceof Error
          ? err.message
          : "Could not open this conversation.",
      );
    } finally {
      setOpeningDirectMessage(false);
    }
  }

  async function handleMeetClone() {
    if (
      !user ||
      !user.clone ||
      isOwnProfile ||
      connectionStatus.status !== "ACCEPTED" ||
      openingCloneChat
    ) return;

    setOpeningCloneChat(true);
    setChatActionError(null);

    try {
      const remoteClone = await getCloneByUserId(user.id);
      if (remoteClone.userId !== user.id) {
        throw new Error("The Clone does not belong to this profile.");
      }

      router.push(
        `/messages?cloneUserId=${encodeURIComponent(user.id)}&username=${encodeURIComponent(user.username)}`,
      );
    } catch (err) {
      setChatActionError(
        err instanceof Error
          ? err.message
          : "Could not open this Clone chat.",
      );
      setOpeningCloneChat(false);
    }
  }

  async function handleProfilePostReaction(
    postId: string,
    type: ReactionType,
  ) {
    const previousPost = profilePosts.find((post) => post.id === postId);
    if (!previousPost) return;

    setProfilePosts((posts) =>
      posts.map((post) =>
        post.id === postId
          ? optimisticallyApplyPostReaction(post, type)
          : post,
      ),
    );

    try {
      setPostReactionError(null);
      const result = await reactToPost(postId, type);

      setProfilePosts((posts) =>
        posts.map((post) =>
          post.id === postId
            ? applyPostReaction(previousPost, type, result)
            : post,
        ),
      );
    } catch (reactionError) {
      setProfilePosts((posts) =>
        posts.map((post) => (post.id === postId ? previousPost : post)),
      );
      setPostReactionError(
        reactionError instanceof Error
          ? reactionError.message
          : "Could not react to this post.",
      );
    }
  }

  async function handleDeletePost(postId: string) {
    try {
      await deletePost(postId);
      setProfilePosts((posts) => posts.filter((post) => post.id !== postId));
    } catch (deleteError) {
      setTabError(
        deleteError instanceof Error
          ? deleteError.message
          : "Could not delete post.",
      );
    }
  }

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-[760px] px-3 py-8 text-center sm:px-6 sm:py-10">
        <p className="text-white/50">Loading profile...</p>
      </div>
    );
  }

  if (error || !user) {
    return (
      <div className="mx-auto w-full max-w-[760px] px-3 py-8 text-center sm:px-6 sm:py-10">
        <p className="text-white font-semibold mb-1">Profile not found</p>
        <p className="text-white/40 text-sm mb-5">
          {error || "This user does not exist."}
        </p>

        <button
          onClick={() => router.back()}
          className="px-4 py-2 rounded-lg bg-[#4f9fff]/15 border border-[#4f9fff]/25 text-[#4f9fff] text-sm"
        >
          Go Back
        </button>
      </div>
    );
  }

  const clone = user.clone;

  function renderConnectionButtons() {
    if (isOwnProfile) return null;

    const buttonClass =
      "px-4 py-2 rounded-[9px] border border-white/20 text-[13px] font-semibold transition-all disabled:opacity-50";

    if (connectionStatus.status === "ACCEPTED") {
      return (
        <RelationshipActionButton
          statusLabel={actionLoading ? "Please wait..." : "Connected"}
          actionLabel="Disconnect"
          disabled={actionLoading}
          onAction={() => handleConnectionAction("remove")}
          className={cn(buttonClass, "text-[#4f9fff] hover:bg-white/10")}
        />
      );
    }

    if (connectionStatus.status === "PENDING") {
      if (connectionStatus.isSender) {
        return (
          <button
            onClick={() => handleConnectionAction("cancel")}
            disabled={actionLoading}
            className={cn(buttonClass, "text-white/60 hover:bg-white/10")}
          >
            {actionLoading ? "Please wait..." : "Request Sent"}
          </button>
        );
      }

      return (
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleConnectionAction("accept")}
            disabled={actionLoading}
            className="px-3 py-2 rounded-[9px] bg-gradient-to-br from-[#4f9fff] to-[#7c6dfa] text-white text-[13px] font-semibold disabled:opacity-50"
          >
            Accept
          </button>

          <button
            onClick={() => handleConnectionAction("reject")}
            disabled={actionLoading}
            className={cn(buttonClass, "text-white/60")}
          >
            Decline
          </button>
        </div>
      );
    }

    return (
      <button
        onClick={() => handleConnectionAction("send")}
        disabled={actionLoading}
        className="px-4 py-2 rounded-[9px] border border-[#a78bfa]/30 text-[#a78bfa] text-[13px] font-semibold hover:bg-[#a78bfa]/10 transition-all disabled:opacity-50"
      >
        {actionLoading ? "Please wait..." : "Connect"}
      </button>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[760px] px-3 py-4 sm:px-6 sm:py-6">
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
          <div className="flex flex-col items-stretch -mt-10 mb-4 sm:flex-row sm:items-end sm:justify-between">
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

              {clone && (isOwnProfile || connectionStatus.status === "ACCEPTED") && (
                <Link
                  href={`/messages?cloneUserId=${encodeURIComponent(user.id)}&username=${encodeURIComponent(user.username)}`}
                  aria-label={`Open ${clone.name} chat`}
                  className="mb-1 rounded-full"
                >
                  <Avatar
                    name={clone.name}
                    cloneAvatarConfig={clone.avatarConfig}
                    isClone
                    size="md"
                    className="border-4 border-[#080811] shadow-[0_0_20px_rgba(79,159,255,0.3)]"
                  />
                </Link>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-start gap-2 sm:mb-1 sm:justify-end">
              {!isOwnProfile && (
                <>
                  {isFollowing ? (
                    <RelationshipActionButton
                      statusLabel={actionLoading ? "Please wait..." : "Following"}
                      actionLabel="Unfollow"
                      disabled={actionLoading}
                      onAction={() => handleFollow(false)}
                      className="rounded-[9px] border border-white/20 px-4 py-2 text-[13px] font-semibold text-white/70 transition-all hover:border-red-400/30 hover:bg-red-400/[0.05] hover:text-red-400 disabled:opacity-50"
                    />
                  ) : (
                    <button
                      onClick={() => void handleFollow(true)}
                      disabled={actionLoading}
                      className="rounded-[9px] bg-gradient-to-br from-[#4f9fff] to-[#7c6dfa] px-4 py-2 text-[13px] font-semibold text-white shadow-[0_0_16px_rgba(79,159,255,0.3)] transition-all hover:-translate-y-0.5 disabled:opacity-50"
                    >
                      {actionLoading ? "Please wait..." : "Follow"}
                    </button>
                  )}

                  {renderConnectionButtons()}

                  {connectionStatus.status === "ACCEPTED" && (
                  <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                    <button
                      onClick={handleOpenDirectMessage}
                      disabled={openingDirectMessage || actionLoading}
                      className="min-h-11 min-w-0 flex-1 whitespace-nowrap rounded-[9px] bg-gradient-to-br from-[#4f9fff] to-[#7c6dfa] px-3 py-2 text-[13px] font-semibold text-white shadow-[0_0_16px_rgba(79,159,255,0.2)] transition-all hover:-translate-y-0.5 hover:shadow-[0_0_22px_rgba(79,159,255,0.35)] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 sm:flex-none sm:px-4"
                    >
                      {openingDirectMessage ? "Opening..." : "Message"}
                    </button>
                    <button
                      onClick={handleMeetClone}
                      disabled={!clone || openingCloneChat || actionLoading}
                      title={!clone ? "This user has no Clone available." : undefined}
                      className="min-h-11 min-w-0 flex-1 whitespace-nowrap rounded-[9px] border border-[#a78bfa]/30 px-3 py-2 text-[13px] font-semibold text-[#c4b5fd] transition-all hover:border-[#a78bfa]/60 hover:bg-[#a78bfa]/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-45 sm:flex-none sm:px-4"
                    >
                      {openingCloneChat ? "Opening..." : "Meet their Clone"}
                    </button>
                  </div>
                  )}
                </>
              )}
            </div>
          </div>

          {chatActionError && !isOwnProfile && (
            <p role="alert" className="mb-3 text-right text-[12px] text-red-400">
              {chatActionError}
            </p>
          )}
          {relationshipActionError && !isOwnProfile && (
            <p
              role="alert"
              className="mb-3 text-right text-[12px] text-red-400"
            >
              {relationshipActionError}
            </p>
          )}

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

              <Link
                href={`/profile/${encodeURIComponent(user.username)}`}
                className="text-[13px] text-white/40 hover:text-white/70"
              >
                @{user.username}
              </Link>
            </div>

            {clone && (
              <Link
                href={`/messages?cloneUserId=${encodeURIComponent(user.id)}&username=${encodeURIComponent(user.username)}`}
                className="flex items-center gap-2 rounded-lg"
                aria-label={`Open ${clone.name} chat`}
              >
                <Avatar
                  name={clone.name}
                  cloneAvatarConfig={clone.avatarConfig}
                  isClone
                  size="sm"
                />
                <span>
                  <span className="block text-[13px] font-semibold text-white">
                    {clone.name}
                  </span>
                  <span className="block text-[11px] text-[#4f9fff]">
                    Clone{clone.level ? ` · Lv.${clone.level}` : ""}
                  </span>
                </span>
              </Link>
            )}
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
            ]}
          />
        </div>
      </div>

      <div className="flex items-center gap-1 bg-white/[0.03] border border-white/[0.07] rounded-xl p-1">
        {(["Posts", "Clones", "Clowders"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => handleTabChange(tab)}
            aria-pressed={activeTab === tab}
            className={cn(
              "flex-1 py-1.5 rounded-[8px] text-[13px] font-medium",
              activeTab === tab
                ? "bg-[#4f9fff]/15 text-[#4f9fff]"
                : "text-white/40 hover:text-white/70"
            )}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="mt-4 space-y-4">
        {tabLoading === activeTab && (
          <p role="status" className="py-8 text-center text-sm text-white/40">
            Loading {activeTab.toLowerCase()}...
          </p>
        )}

        {tabError && (
          <div className="rounded-xl border border-red-400/20 bg-red-400/[0.04] p-4 text-center">
            <p role="alert" className="mb-3 text-sm text-red-400">
              {tabError}
            </p>
            <button
              type="button"
              onClick={() => {
                if (user) void loadProfileTab(activeTab, user);
              }}
              className="rounded-lg border border-white/[0.1] px-3 py-2 text-xs text-white/70 hover:bg-white/[0.05]"
            >
              Try again
            </button>
          </div>
        )}

        {tabLoading !== activeTab && !tabError && activeTab === "Posts" && (
          <>
            {postReactionError && (
              <p role="alert" className="text-sm text-red-400">
                {postReactionError}
              </p>
            )}
            {profilePosts.length ? (
              profilePosts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  onReaction={handleProfilePostReaction}
                  onDelete={isOwnProfile ? handleDeletePost : undefined}
                />
              ))
            ) : (
              <p className="rounded-xl border border-white/[0.08] py-10 text-center text-sm text-white/40">
                No posts yet.
              </p>
            )}
          </>
        )}

        {tabLoading !== activeTab && !tabError && activeTab === "Clones" && (
          profileClone ? (
            <section className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Avatar
                    name={profileClone.name}
                    cloneAvatarConfig={profileClone.avatarConfig}
                    isClone
                    size="lg"
                  />
                  <div>
                    <h3 className="text-[15px] font-bold text-white">
                      {profileClone.name}
                    </h3>
                    <p className="mt-1 text-[12px] text-white/45">
                      Level {profileClone.level} · {profileClone.mood}
                    </p>
                  </div>
                </div>
                {!isOwnProfile && connectionStatus.status === "ACCEPTED" ? (
                <button
                  type="button"
                  onClick={handleMeetClone}
                  disabled={openingCloneChat || openingDirectMessage}
                  className="rounded-[9px] border border-[#a78bfa]/30 px-4 py-2 text-[12px] font-semibold text-[#c4b5fd] transition-colors hover:bg-[#a78bfa]/10 disabled:opacity-50"
                >
                  {openingCloneChat ? "Opening..." : "Meet their Clone"}
                </button>
                ) : null}
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div className="rounded-xl bg-white/[0.03] p-3">
                  <p className="text-[10px] uppercase tracking-wide text-white/35">
                    Accuracy
                  </p>
                  <p className="mt-1 text-sm font-semibold text-white">
                    {profileClone.accuracyPercent}%
                  </p>
                </div>
                <div className="rounded-xl bg-white/[0.03] p-3">
                  <p className="text-[10px] uppercase tracking-wide text-white/35">
                    Training sessions
                  </p>
                  <p className="mt-1 text-sm font-semibold text-white">
                    {profileClone.trainingCount}
                  </p>
                </div>
                <div className="rounded-xl bg-white/[0.03] p-3">
                  <p className="text-[10px] uppercase tracking-wide text-white/35">
                    Personality progress
                  </p>
                  <p className="mt-1 text-sm font-semibold text-white">
                    {profileClone.personalityProgress}%
                  </p>
                </div>
              </div>

              {profileClone.traits.length > 0 && (
                <div className="mt-5 space-y-3">
                  {profileClone.traits.map((trait) => (
                    <div key={trait.id}>
                      <div className="mb-1 flex justify-between text-[11px]">
                        <span className="text-white/60">{trait.name}</span>
                        <span className="text-white/35">{trait.value}%</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#4f9fff] to-[#a78bfa]"
                          style={{
                            width: `${Math.min(100, Math.max(0, trait.value))}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ) : (
            <p className="rounded-xl border border-white/[0.08] py-10 text-center text-sm text-white/40">
              This user has not created a Clone yet.
            </p>
          )
        )}

        {tabLoading !== activeTab && !tabError && activeTab === "Clowders" && (
          profileClowders.length ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {profileClowders.map((clowder) => (
                <Link
                  key={clowder.id}
                  href={`/clowders/${encodeURIComponent(clowder.slug)}`}
                  className="flex items-start gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4 transition-colors hover:border-[#4f9fff]/25 hover:bg-white/[0.04]"
                >
                  <Avatar
                    name={clowder.name}
                    src={clowder.avatarUrl}
                    size="md"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-[13px] font-semibold text-white">
                        {clowder.name}
                      </span>
                      {clowder.isCreator && (
                        <span className="rounded-full bg-[#fbbf24]/10 px-2 py-0.5 text-[9px] font-semibold text-[#fbbf24]">
                          CREATOR
                        </span>
                      )}
                    </span>
                    <span className="mt-1 block line-clamp-2 text-[11px] leading-4 text-white/45">
                      {clowder.description || "A Copy Cat community."}
                    </span>
                    <span className="mt-2 block text-[10px] text-white/35">
                      {clowder.memberCount} members · {clowder.role ?? "Member"}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="rounded-xl border border-white/[0.08] py-10 text-center text-sm text-white/40">
              This user has not joined any Clowders yet.
            </p>
          )
        )}
      </div>
    </div>
  );
}
