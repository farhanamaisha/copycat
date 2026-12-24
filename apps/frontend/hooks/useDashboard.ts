
"use client";

import { useState, useEffect, useCallback } from "react";

import { useAuth } from "@/contexts/AuthContext";
import { apiClient } from "@/services/api/client";
import {
  getNotifications,
  getUnreadCount,
  type Notification,
} from "@/services/api/notifications.api";
import { CLONE_AVATAR_UPDATED_EVENT } from "@/services/api/clone.api";
import { getSuggestedUsers } from "@/services/api/social.api";
import { getSuggestedClowders } from "@/services/api/clowder.api";

interface CloneTrait {
  id?: string;
  name: string;
  value: number;
}

interface CloneActivity {
  id: string;
  type: string;
  description: string;
  timestamp: string;
}

interface Clone {
  id: string;
  userId: string;
  name: string;
  avatarConfig: string | null;
  mood: string;
  level: number;
  accuracyPercent: number;
  isOnline: boolean;
  trainingCount: number;
  personalityProgress: number;
  traits: CloneTrait[];
  recentActivity: CloneActivity[];
}

export function useCurrentUser() {
  const { user, loading } = useAuth();
  const [clone, setClone] = useState<Clone | null>(null);
  const [cloneLoading, setCloneLoading] = useState(true);

  useEffect(() => {
    let active = true;

    function handleAvatarUpdate(event: Event) {
      const detail = (
        event as CustomEvent<{
          cloneId: string;
          avatarConfig: string | null;
        }>
      ).detail;
      if (!detail) return;

      setClone((current) =>
        current?.id === detail.cloneId
          ? { ...current, avatarConfig: detail.avatarConfig }
          : current,
      );
    }

    window.addEventListener(CLONE_AVATAR_UPDATED_EVENT, handleAvatarUpdate);

    const loadClone = async () => {
      if (!user) {
        setClone(null);
        setCloneLoading(false);
        return;
      }

      setCloneLoading(true);

      try {
        const cloneData = await apiClient.get<Clone>("/clones/me");

        if (active) {
          setClone(cloneData);
        }
      } catch (error) {
        console.error("Failed to load clone:", error);

        if (active) {
          setClone(null);
        }
      } finally {
        if (active) {
          setCloneLoading(false);
        }
      }
    };

    loadClone();

    return () => {
      active = false;
      window.removeEventListener(
        CLONE_AVATAR_UPDATED_EVENT,
        handleAvatarUpdate,
      );
    };
  }, [user]);

  return {
    user,
    clone,
    isLoading: loading || cloneLoading,
  };
}

export function useNotifications() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    try {
      const notificationsResponse = await getNotifications();

      setNotifications(notificationsResponse.data);
      setUnreadCount(notificationsResponse.unreadCount);
    } catch (error) {
      console.error("Failed to load notifications:", error);
      setNotifications([]);
      setUnreadCount(0);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const markRead = useCallback(async (notificationId: string) => {
    try {
      await apiClient.patch(
        `/notifications/${notificationId}/read`,
        {},
      );
      const wasUnread = notifications.some(
        (notification) =>
          notification.id === notificationId && !notification.isRead,
      );

      setNotifications((prev) =>
        prev.map((notification) =>
          notification.id === notificationId
            ? { ...notification, isRead: true }
            : notification,
        ),
      );

      if (wasUnread) {
        setUnreadCount((count) => Math.max(0, count - 1));
      }
    } catch (error) {
      console.error("Failed to mark notification as read:", error);
    }
  }, [notifications]);

  const markAllRead = useCallback(async () => {
    try {
      await apiClient.patch("/notifications/read-all", {});

      setNotifications((prev) =>
        prev.map((notification) => ({
          ...notification,
          isRead: true,
        })),
      );

      setUnreadCount(0);
    } catch (error) {
      console.error("Failed to mark all notifications as read:", error);
    }
  }, []);

  return {
    notifications,
    unreadCount,
    isLoading,
    markRead,
    markAllRead,
    reloadNotifications: loadNotifications,
  };
}

export function useUnreadNotificationCount() {
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadUnreadCount() {
      try {
        const response = await getUnreadCount();
        if (active) setUnreadCount(response.data.count);
      } catch (error) {
        if (active) {
          console.error("Failed to load unread notification count:", error);
        }
      }
    }

    void loadUnreadCount();
    const intervalId = window.setInterval(() => {
      void loadUnreadCount();
    }, 30_000);
    window.addEventListener("focus", loadUnreadCount);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", loadUnreadCount);
    };
  }, []);

  return unreadCount;
}

export function useSuggestions() {
  const [suggestedUsers, setSuggestedUsers] = useState<
    Awaited<ReturnType<typeof getSuggestedUsers>>["data"]
  >([]);

  const [suggestedClowders, setSuggestedClowders] = useState<
    Awaited<ReturnType<typeof getSuggestedClowders>>
  >([]);

  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const loadSuggestions = async () => {
      try {
        setIsLoading(true);

        const [usersResponse, clowdersResponse] = await Promise.all([
          getSuggestedUsers(),
          getSuggestedClowders(),
        ]);

        if (active) {
          setSuggestedUsers(usersResponse.data);
          setSuggestedClowders(clowdersResponse);
        }
      } catch (error) {
        console.error("Failed to load suggestions:", error);

        if (active) {
          setSuggestedUsers([]);
          setSuggestedClowders([]);
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    };

    loadSuggestions();

    return () => {
      active = false;
    };
  }, []);

  return {
    suggestedUsers,
    suggestedClowders,
    isLoading,
  };
}

export function useCloneWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const { clone, isLoading } = useCurrentUser();

  return {
    isOpen,
    setIsOpen,
    currentThought: clone?.recentActivity?.[0]?.description ?? null,
    clone,
    isLoading,
  };
}
