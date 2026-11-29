
"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { getUserByUsername, getCurrentUser } from "@/services/api/user.api";
import {
  followUser,
  unfollowUser,
  getFollowStatus,
  getConnectionStatus,
  sendConnection,
  respondToConnection,
  removeConnection,
} from "@/services/api/social.api";
import type { User } from "@/types";
import { cn } from "@/lib/utils";
import { openConversation } from "@/services/api/message.api";
import { getCloneByUserId } from "@/services/api/clone.api";
import { ProfileSocialStats } from "@/components/profile/ProfileSocialStats";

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
  const [isFollowing, setIsFollowing] = useState(false);
  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionStatus>(initialConnectionStatus);

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [openingDirectMessage, setOpeningDirectMessage] = useState(false);
  const [openingCloneChat, setOpeningCloneChat] = useState(false);
  const [chatActionError, setChatActionError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isOwnProfile = !!currentUser && currentUser.id === user?.id;

  useEffect(() => {
    let cancelled = false;

    async function loadUser() {
      try {
        setLoading(true);
        setError(null);
        setIsFollowing(false);
        setConnectionStatus(initialConnectionStatus);
        setUser(null);
        setCurrentUser(null);
        const [profile, me] = await Promise.all([
          getUserByUsername(username),
          getCurrentUser(),
        ]);

        if (cancelled) return;

        setUser(profile);
        setCurrentUser(me);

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

  async function refreshRelationship() {
    if (!user || !currentUser || user.id === currentUser.id) return;

    const [profile, followStatus, connection] = await Promise.all([
      getUserByUsername(username),
      getFollowStatus(user.id),
      getConnectionStatus(user.id),
    ]);

    setUser(profile);
    setIsFollowing(followStatus.data.isFollowing);
    setConnectionStatus(connection.data);
  }

  async function handleFollow() {
    if (!user || actionLoading || isOwnProfile) return;

    try {
      setActionLoading(true);

      if (isFollowing) {
        await unfollowUser(user.id);
      } else {
        await followUser(user.id);
      }

      await refreshRelationship();
    } catch (err) {
      console.error("Follow action failed:", err);
      alert(err instanceof Error ? err.message : "Follow action failed.");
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

      if (action === "send") {
        await sendConnection(user.id);
      }

      if (action === "cancel" || action === "remove") {
        if (!connectionStatus.connectionId) return;

        const confirmed = window.confirm(
          action === "remove"
            ? "Are you sure you want to remove this connection?"
            : "Cancel this connection request?"
        );

        if (!confirmed) return;

        await removeConnection(connectionStatus.connectionId);
      }

      if (action === "accept" || action === "reject") {
        if (!connectionStatus.connectionId) return;

        await respondToConnection(
          connectionStatus.connectionId,
          action === "accept" ? "ACCEPTED" : "REJECTED"
        );
      }

      await refreshRelationship();
    } catch (err) {
      console.error("Connection action failed:", err);
      alert(
        err instanceof Error ? err.message : "Connection action failed."
      );
    } finally {
      setActionLoading(false);
    }
  }

  async function handleOpenDirectMessage() {
    if (!user || isOwnProfile || openingDirectMessage) return;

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
    if (!user || !user.clone || isOwnProfile || openingCloneChat) return;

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

  if (loading) {
    return (
      <div className="max-w-[760px] mx-auto px-6 py-10 text-center">
        <p className="text-white/50">Loading profile...</p>
      </div>
    );
  }

  if (error || !user) {
    return (
      <div className="max-w-[760px] mx-auto px-6 py-10 text-center">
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
        <button
          onClick={() => handleConnectionAction("remove")}
          disabled={actionLoading}
          className={cn(
            buttonClass,
            "text-[#4f9fff] hover:bg-white/10"
          )}
        >
          {actionLoading ? "Please wait..." : "Connected"}
        </button>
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
    <div className="max-w-[760px] mx-auto px-6 py-6">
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
              <div className="w-20 h-20 rounded-full bg-gradient-to-br from-white/10 to-white/5 border-4 border-[#080811] flex items-center justify-center text-2xl font-bold text-white/60 ring-2 ring-white/[0.08] overflow-hidden">
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.displayName || user.username}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  (user.displayName || user.username || "U")
                    .slice(0, 2)
                    .toUpperCase()
                )}
              </div>

              <div className="w-14 h-14 rounded-full bg-gradient-to-br from-[#4f9fff] via-[#a78bfa] to-[#22d3ee] border-4 border-[#080811] flex items-center justify-center text-xl shadow-[0_0_20px_rgba(79,159,255,0.3)] mb-1">
                🐱
              </div>
            </div>

            <div className="flex items-center gap-2 mb-1 flex-wrap justify-end">
              {!isOwnProfile && (
                <>
                  <button
                    onClick={handleFollow}
                    disabled={actionLoading}
                    className={cn(
                      "px-4 py-2 rounded-[9px] text-[13px] font-semibold transition-all disabled:opacity-50",
                      isFollowing
                        ? "border border-white/20 text-white/70 hover:bg-white/10"
                        : "bg-gradient-to-br from-[#4f9fff] to-[#7c6dfa] text-white shadow-[0_0_16px_rgba(79,159,255,0.3)] hover:-translate-y-0.5"
                    )}
                  >
                    {actionLoading
                      ? "Please wait..."
                      : isFollowing
                        ? "Following"
                        : "Follow"}
                  </button>

                  {renderConnectionButtons()}

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      onClick={handleOpenDirectMessage}
                      disabled={openingDirectMessage || actionLoading}
                      className="whitespace-nowrap rounded-[9px] bg-gradient-to-br from-[#4f9fff] to-[#7c6dfa] px-4 py-2 text-[13px] font-semibold text-white shadow-[0_0_16px_rgba(79,159,255,0.2)] transition-all hover:-translate-y-0.5 hover:shadow-[0_0_22px_rgba(79,159,255,0.35)] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
                    >
                      {openingDirectMessage ? "Opening..." : "Message"}
                    </button>
                    <button
                      onClick={handleMeetClone}
                      disabled={!clone || openingCloneChat || actionLoading}
                      title={!clone ? "This user has no Clone available." : undefined}
                      className="whitespace-nowrap rounded-[9px] border border-[#a78bfa]/30 px-4 py-2 text-[13px] font-semibold text-[#c4b5fd] transition-all hover:border-[#a78bfa]/60 hover:bg-[#a78bfa]/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {openingCloneChat ? "Opening..." : "Meet their Clone"}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>

          {chatActionError && !isOwnProfile && (
            <p role="alert" className="mb-3 text-right text-[12px] text-red-400">
              {chatActionError}
            </p>
          )}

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

              <p className="text-[13px] text-white/40">@{user.username}</p>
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
                  Clone{clone?.level ? ` · Lv.${clone.level}` : ""}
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
            ]}
          />
        </div>
      </div>

      <div className="flex items-center gap-1 bg-white/[0.03] border border-white/[0.07] rounded-xl p-1">
        {["Posts", "Clones", "Clowders"].map((tab, index) => (
          <button
            key={tab}
            className={cn(
              "flex-1 py-1.5 rounded-[8px] text-[13px] font-medium",
              index === 0
                ? "bg-[#4f9fff]/15 text-[#4f9fff]"
                : "text-white/40 hover:text-white/70"
            )}
          >
            {tab}
          </button>
        ))}
      </div>
    </div>
  );
}
