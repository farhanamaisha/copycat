
// apps/frontend/components/notifications/NotificationsPanel.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Avatar } from "@/components/common/Avatar";
import { cn, formatRelativeTime } from "@/lib/utils";
import { useNotifications } from "@/hooks/useDashboard";
import {
  deleteNotification,
  getNotificationHref,
  type Notification,
} from "@/services/api/notifications.api";

const TYPE_CONFIG: Record<
  string,
  { emoji: string; color: string }
> = {
  LIKE: { emoji: "❤️", color: "#ef4444" },
  COMMENT: { emoji: "💬", color: "#4f9fff" },
  FOLLOW: { emoji: "👤", color: "#a78bfa" },
  MESSAGE: { emoji: "💬", color: "#22d3ee" },
  CLONE_UPDATE: { emoji: "🐱", color: "#22d3ee" },
  TRAINING_COMPLETE: { emoji: "⚡", color: "#fbbf24" },
  CLOWDER_INVITE: { emoji: "🐾", color: "#a78bfa" },
  MENTION: { emoji: "@", color: "#4f9fff" },
  SYSTEM: { emoji: "🔔", color: "#6b7280" },
};

export function NotificationsPanel() {
  const router = useRouter();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const {
    notifications,
    unreadCount,
    markAllRead,
    markRead,
    reloadNotifications,
  } = useNotifications();

  async function handleDelete(id: string) {
    if (
      deletingId ||
      !window.confirm("Delete this notification? This cannot be undone.")
    ) {
      return;
    }

    setDeletingId(id);
    setError(null);
    try {
      await deleteNotification(id);
      await reloadNotifications();
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "Could not delete notification.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#0a0a14]/98 backdrop-blur-xl overflow-hidden shadow-[0_16px_48px_rgba(0,0,0,0.5)]">
      
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.07]">
        <div className="flex items-center gap-2">
          <p className="text-[14px] font-semibold text-white">
            Notifications
          </p>

          {unreadCount > 0 && (
            <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[10px] font-bold bg-[#4f9fff] text-white">
              {unreadCount}
            </span>
          )}
        </div>

        {unreadCount > 0 && (
          <button
            onClick={markAllRead}
            className="text-[11px] text-[#4f9fff] hover:text-[#7cb4ff] transition-colors"
          >
            Mark all read
          </button>
        )}
      </div>

      {/* Notifications */}
      <div className="max-h-[400px] overflow-y-auto divide-y divide-white/[0.04]">
        {error && (
          <p role="alert" className="px-4 py-2 text-xs text-red-400">
            {error}
          </p>
        )}
        {notifications.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-4xl mb-2">🔔</p>

            <p className="text-[13px] text-white/40">
              You&apos;re all caught up!
            </p>
          </div>
        ) : (
          notifications.map((notification: Notification) => (
            <NotificationRow
              key={notification.id}
              notification={notification}
              deleting={deletingId === notification.id}
              onDelete={() => void handleDelete(notification.id)}
              onOpen={() => {
                if (!notification.isRead) void markRead(notification.id);
                const href = getNotificationHref(notification);
                if (href) router.push(href);
              }}
            />
          ))
        )}
      </div>
    </div>
  );
}

function NotificationRow({
  notification,
  deleting,
  onDelete,
  onOpen,
}: {
  notification: Notification;
  deleting: boolean;
  onDelete: () => void;
  onOpen: () => void;
}) {
  const config =
    TYPE_CONFIG[notification.type] ??
    TYPE_CONFIG.SYSTEM;

  return (
    <div
      role={getNotificationHref(notification) ? "link" : "button"}
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (
          event.target === event.currentTarget &&
          (event.key === "Enter" || event.key === " ")
        ) {
          event.preventDefault();
          onOpen();
        }
      }}
      className={cn(
        "group flex items-start gap-3 px-4 py-3 hover:bg-white/[0.03] transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#4f9fff]",
        !notification.isRead &&
          "bg-[#4f9fff]/[0.03]"
      )}
    >
      {/* Avatar / Icon */}
      <div className="relative shrink-0 mt-0.5">
        {notification.actor ? (
          <Avatar
            name={
              notification.actor.displayName ??
              notification.actor.username
            }
            src={notification.actor.avatarUrl}
            size="sm"
          />
        ) : (
          <div
            className="w-8 h-8 rounded-full bg-white/[0.06] flex items-center justify-center text-sm"
          >
            {config.emoji}
          </div>
        )}

        {/* Notification type icon */}
        <span
          className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[#080811] border border-white/[0.08] flex items-center justify-center text-[9px]"
          title={notification.type}
        >
          {config.emoji}
        </span>
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <p className="text-[13px] text-white/80 leading-snug">
          {notification.message}
        </p>

        <p className="text-[11px] text-white/30 mt-0.5">
          {formatRelativeTime(notification.createdAt)}
        </p>
      </div>

      {/* Unread indicator */}
      {!notification.isRead && (
        <span className="shrink-0 mt-1.5 w-2 h-2 rounded-full bg-[#4f9fff]" />
      )}
      <button
        type="button"
        aria-label={`Delete notification: ${notification.title}`}
        disabled={deleting}
        onClick={(event) => {
          event.stopPropagation();
          onDelete();
        }}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded text-[12px] text-white/55 transition hover:text-red-300 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 disabled:opacity-50"
      >
        {deleting ? "…" : "✕"}
      </button>
    </div>
  );
}
