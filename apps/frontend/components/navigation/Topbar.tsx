// apps/frontend/components/navigation/Topbar.tsx
"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { Icons } from "@/components/common/Icons";
import { Avatar } from "@/components/common/Avatar";
import { NotificationsPanel } from "@/components/notifications/NotificationsPanel";
import { CreatePostModal } from "@/components/posts/CreatePostModal";
import {
  useCurrentUser,
  useUnreadNotificationCount,
} from "@/hooks/useDashboard";
import { createPost } from "@/services/api/feed.api";
import { ROUTES } from "@/constants";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";

export function Topbar() {
  const { user, clone, isLoading } = useCurrentUser();
  const { logout } = useAuth();
  const unreadCount = useUnreadNotificationCount();
  const [showPostModal, setShowPostModal] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const notifRef = useRef<HTMLDivElement | null>(null);
  const userRef = useRef<HTMLDivElement | null>(null);

  async function handleLogout() {
    setShowUserMenu(false);
    try {
      await logout();
      window.location.assign(ROUTES.SIGN_IN);
    } catch (error) {
      console.error("Logout failed:", error);
    }
  }

  async function handleCreatePost(data: {
    content: string;
    imageFiles: File[];
    tags: string[];
  }) {
    if (data.imageFiles.length > 0) {
      throw new Error("Image uploads are not supported by the post API yet.");
    }

    await createPost({
      content: data.content,
      tags: data.tags,
    });
    window.dispatchEvent(new Event("copycat:post-created"));
  }

  // Close dropdowns on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
      }
      if (userRef.current && !userRef.current.contains(e.target as Node)) {
        setShowUserMenu(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <>
    <header className="sticky top-0 z-30 flex h-14 min-w-0 items-center justify-between gap-2 border-b border-white/[0.06] bg-[#080811]/90 px-3 backdrop-blur-xl sm:px-6">
    {/* Search */}
<Link
  href="/search"
  className="flex h-8 min-w-0 max-w-[280px] flex-1 items-center gap-2 rounded-[9px] border border-white/[0.08] bg-white/[0.03] px-2.5 text-white/30 transition-all hover:border-white/[0.14] hover:bg-white/[0.05] sm:px-3"
>
  <Icons.Search size={14} className="shrink-0" />
  <span className="truncate text-[13px] select-none">Search Copy Cat…</span>
  <span className="ml-auto hidden shrink-0 rounded border border-white/[0.1] px-1 py-0.5 text-[11px] sm:block">
    ⌘K
  </span>
</Link>

      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        {/* Write post */}
       <button
  onClick={() => setShowPostModal(true)}
  aria-label="Create a post"
  className="hidden sm:flex items-center gap-1.5 px-3 h-8 rounded-[9px] bg-[#4f9fff]/10 border border-[#4f9fff]/20 text-[#4f9fff] text-[12px] font-medium hover:bg-[#4f9fff]/20 transition-all"
>
  <Icons.Plus size={14} />
  Post
</button>

        {/* Notifications */}
        <div ref={notifRef} className="relative">
          <button
            onClick={() => {
              setShowNotifications((v: boolean) => !v);
              setShowUserMenu(false);
            }}
            className={cn(
              "relative flex items-center justify-center w-8 h-8 rounded-[9px] transition-all",
              showNotifications
                ? "bg-[#4f9fff]/15 text-[#4f9fff]"
                : "text-white/40 hover:text-white/80 hover:bg-white/[0.06]"
            )}
          >
            <Icons.Notifications size={18} />
            {unreadCount > 0 && (
              <span className="absolute top-0.5 right-0.5 min-w-[14px] h-3.5 px-0.5 rounded-full bg-[#4f9fff] text-white text-[9px] font-bold flex items-center justify-center">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 top-10 z-50 w-[calc(100vw-24px)] max-w-[360px] animate-in slide-in-from-top-2 fade-in duration-200">
              <NotificationsPanel />
            </div>
          )}
        </div>

        {/* User menu */}
        <div ref={userRef} className="relative">
          <div className="flex items-center gap-2 pl-1 pr-2.5 h-8 rounded-[9px] hover:bg-white/[0.06] transition-all">
            <div className="flex items-center gap-1">
              <Link
                href={
                  user?.username
                    ? `/profile/${encodeURIComponent(user.username)}`
                    : ROUTES.PROFILE
                }
                aria-label="View your profile"
                className="block rounded-full"
              >
                <Avatar
                  name={user?.displayName ?? "Me"}
                  src={user?.avatarUrl}
                  size="xs"
                />
              </Link>
              {isLoading ? (
                <span
                  role="status"
                  aria-label="Loading Clone avatar"
                  className="absolute -bottom-1.5 -right-1.5 h-6 w-6 animate-pulse rounded-full border-2 border-[#080811] bg-white/10"
                />
              ) : (
                <Link
                  href={
                    user
                      ? `/messages?cloneUserId=${encodeURIComponent(user.id)}&username=${encodeURIComponent(user.username)}`
                      : ROUTES.MESSAGES
                  }
                  aria-label={`Open ${clone?.name ?? "Clone"} chat`}
                  className="rounded-full"
                >
                  <Avatar
                    name={clone?.name ?? "Clone"}
                    isClone
                    cloneAvatarConfig={clone?.avatarConfig}
                    size="xs"
                    isOnline={clone?.isOnline}
                    className="scale-75 ring-2 ring-[#080811]"
                  />
                </Link>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setShowUserMenu((v: boolean) => !v);
                setShowNotifications(false);
              }}
              aria-label="Open account menu"
              aria-expanded={showUserMenu}
              className="h-full rounded-[9px] text-left text-white/60 hover:text-white"
            >
              <span className="hidden max-w-[80px] truncate text-[12px] font-medium text-white/70 sm:block">
                {user?.displayName}
              </span>
              <span className="text-lg leading-none sm:hidden" aria-hidden="true">
                ⋯
              </span>
            </button>
          </div>

          {showUserMenu && (
            <div className="absolute top-10 right-0 w-[200px] z-50 rounded-xl border border-white/[0.08] bg-[#0a0a14]/98 backdrop-blur-xl overflow-hidden shadow-[0_16px_48px_rgba(0,0,0,0.5)] animate-in slide-in-from-top-2 fade-in duration-200">
              <div className="px-3 py-2.5 border-b border-white/[0.06]">
                <p className="text-[13px] font-semibold text-white">{user?.displayName}</p>
                <p className="text-[11px] text-white/40">@{user?.username}</p>
              </div>
              <div className="p-1">
                {[
                  { label: "Profile", href: ROUTES.PROFILE },
                  { label: "Settings", href: ROUTES.SETTINGS },
                  { label: "Train Clone", href: ROUTES.TRAIN_CLONE },
                ].map(({ label, href }) => (
                  <Link
                    key={href}
                    href={href}
                    className="flex items-center px-3 py-2 rounded-lg text-[13px] text-white/60 hover:text-white hover:bg-white/[0.05] transition-all"
                    onClick={() => setShowUserMenu(false)}
                  >
                    {label}
                  </Link>
                ))}
                <div className="my-1 border-t border-white/[0.06]" />
                <button
                  type="button"
                  className="flex w-full items-center px-3 py-2 rounded-lg text-[13px] text-red-400/70 hover:text-red-400 hover:bg-red-400/[0.06] transition-all"
                  onClick={() => void handleLogout()}
                >
                  Log out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
    <CreatePostModal
      isOpen={showPostModal}
      onClose={() => setShowPostModal(false)}
      onSubmit={handleCreatePost}
    />
    </>
  );
}
