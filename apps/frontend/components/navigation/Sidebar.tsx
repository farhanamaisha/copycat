// apps/frontend/components/navigation/Sidebar.tsx
"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/common/Avatar";
import { Icons } from "@/components/common/Icons";
import { ROUTES } from "@/constants";
import { useCurrentUser, useNotifications } from "@/hooks/useDashboard";
import { getConversations } from "@/services/api/message.api";

const NAV_ITEMS = [
  { id: "home", label: "Home", href: ROUTES.DASHBOARD, Icon: Icons.Home },
  { id: "feed", label: "Feed", href: ROUTES.FEED, Icon: Icons.Feed },
  { id: "messages", label: "Messages", href: ROUTES.MESSAGES, Icon: Icons.Messages },
  { id: "clowders", label: "Clowders", href: ROUTES.CLOWDERS, Icon: Icons.Clowders },
  { id: "explore", label: "Explore", href: ROUTES.EXPLORE, Icon: Icons.Explore },
  { id: "search", label: "Search", href: "/search", Icon: Icons.Search },
  { id: "connections", label: "Connections", href: "/connections", Icon: Icons.Connections },
  { id: "notifications", label: "Notifications", href: ROUTES.NOTIFICATIONS, Icon: Icons.Notifications },
] as const;

const BOTTOM_NAV = [
  { id: "train", label: "Train Clone", href: ROUTES.TRAIN_CLONE, Icon: Icons.Train },
  { id: "memory", label: "Clone Memory", href: ROUTES.CLONE_MEMORY, Icon: Icons.Memory },
  { id: "settings", label: "Settings", href: ROUTES.SETTINGS, Icon: Icons.Settings },
] as const;

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, clone, isLoading } = useCurrentUser();
  const { unreadCount } = useNotifications();
  const userId = user?.id;
  const [unreadMessageData, setUnreadMessageData] = useState<{
    userId: string;
    count: number;
  } | null>(null);
  const unreadMessageCount =
    unreadMessageData && unreadMessageData.userId === userId
      ? unreadMessageData.count
      : 0;

  useEffect(() => {
    if (!userId) return;

    let active = true;
    let requestInFlight = false;

    const loadUnreadMessages = async () => {
      if (requestInFlight) return;
      requestInFlight = true;

      try {
        const conversations = await getConversations();
        if (active) {
          setUnreadMessageData({
            userId,
            count: conversations.reduce(
              (total, conversation) => total + conversation.unreadCount,
              0,
            ),
          });
        }
      } catch (error) {
        if (active) {
          console.error("Failed to load unread message count:", error);
        }
      } finally {
        requestInFlight = false;
      }
    };

    void loadUnreadMessages();
    const intervalId = window.setInterval(() => {
      void loadUnreadMessages();
    }, 15_000);
    window.addEventListener("focus", loadUnreadMessages);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", loadUnreadMessages);
    };
  }, [pathname, userId]);

  return (
    <aside className="fixed left-0 top-0 h-screen w-64 flex flex-col border-r border-white/[0.06] bg-[#080811]/95 backdrop-blur-xl z-40">
      {/* Logo */}
      <div className="flex items-center gap-2.5 px-5 py-5 border-b border-white/[0.06]">
        <Image
          src="/copycat-mark.webp"
          alt=""
          aria-hidden="true"
          width={700}
          height={400}
          className="h-[30px] w-[52px] shrink-0 rounded-[7px] object-cover"
        />
        <span className="text-[15px] font-bold tracking-tight text-white">
          Copy Cat
        </span>
      </div>

      {/* User + Clone profile card */}
      <div className="mx-3 mt-4 p-3 rounded-xl border border-white/[0.07] bg-white/[0.03]">
        {isLoading ? (
          <div className="flex gap-3 animate-pulse">
            <div className="w-9 h-9 rounded-full bg-white/10" />
            <div className="flex-1 space-y-1.5 pt-0.5">
              <div className="h-3 bg-white/10 rounded w-24" />
              <div className="h-2.5 bg-white/10 rounded w-16" />
            </div>
          </div>
        ) : !clone ? (
  null
) : (
          <>
            <div className="flex items-center gap-3 mb-3">
              <div className="relative">
                <Avatar
                  name={user?.displayName ?? "User"}
                  src={user?.avatarUrl}
                  size="sm"
                />
                <Avatar
                  name={clone.name}
                  size="xs"
                  isClone
                  cloneAvatarConfig={clone.avatarConfig}
                  isOnline={clone.isOnline}
                  className="absolute -bottom-1 -right-1 ring-2 ring-[#080811]"
                />
              </div>
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-white truncate">
                  {user?.displayName ?? "user"}
                </p>
                <p className="text-[11px] text-white/40 truncate">
                  @{user?.username?? "user"}
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-white/40">Clone: {clone.name}</span>
                <span className="text-[#4f9fff] font-semibold">
                  Lv.{clone.level}
                </span>
              </div>
              <div className="h-1 rounded-full bg-white/[0.06] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#4f9fff] to-[#a78bfa] transition-all duration-700"
                  style={{ width: `${clone.personalityProgress}%` }}
                />
              </div>
              <p className="text-[10px] text-white/30">
                {clone.personalityProgress}% trained
              </p>
            </div>
          </>
        )}
      </div>

      {/* Main nav */}
      <nav className="flex-1 overflow-y-auto px-3 mt-4 space-y-0.5">
        {NAV_ITEMS.map(({ id, label, href, Icon }) => {
          const isNotifications = id === "notifications";
          const resolvedBadge = isNotifications
            ? unreadCount
            : id === "messages"
              ? unreadMessageCount
              : undefined;
          const isActive = pathname === href || pathname?.startsWith(href + "/");

          return (
            <Link
              key={id}
              href={href}
              className={cn(
                "group flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-[13px] font-medium transition-all duration-200",
                isActive
                  ? "bg-[#4f9fff]/10 text-[#4f9fff] shadow-[inset_0_0_0_1px_rgba(79,159,255,0.2)]"
                  : "text-white/50 hover:text-white hover:bg-white/[0.05]"
              )}
            >
              <Icon
                size={18}
                className={cn(
                  "shrink-0 transition-colors",
                  isActive ? "text-[#4f9fff]" : "text-white/40 group-hover:text-white/70"
                )}
              />
              <span className="flex-1">{label}</span>
              {resolvedBadge != null && resolvedBadge > 0 && (
                <span className="ml-auto inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold bg-[#4f9fff] text-white">
                  {resolvedBadge > 99 ? "99+" : resolvedBadge}
                </span>
              )}
            </Link>
          );
        })}

        <div className="my-3 border-t border-white/[0.06]" />

        {BOTTOM_NAV.map(({ id, label, href, Icon }) => {
          const isActive = pathname === href;
          return (
            <Link
              key={id}
              href={href}
              className={cn(
                "group flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-[13px] font-medium transition-all duration-200",
                isActive
                  ? "bg-[#a78bfa]/10 text-[#a78bfa]"
                  : "text-white/40 hover:text-white hover:bg-white/[0.05]"
              )}
            >
              <Icon
                size={18}
                className={cn(
                  "shrink-0",
                  isActive ? "text-[#a78bfa]" : "text-white/30 group-hover:text-white/60"
                )}
              />
              {label}
            </Link>
          );
        })}
      </nav>

      {/* Logout */}
      <div className="px-3 py-4 border-t border-white/[0.06]">
        <button
          onClick={() => router.push(ROUTES.SIGN_IN)}
          className="group flex w-full items-center gap-3 px-3 py-2.5 rounded-[10px] text-[13px] font-medium text-white/30 hover:text-red-400 hover:bg-red-400/[0.06] transition-all duration-200"
        >
          <Icons.Logout
            size={18}
            className="shrink-0 text-white/20 group-hover:text-red-400 transition-colors"
          />
          Log out
        </button>
      </div>
    </aside>
  );
}
