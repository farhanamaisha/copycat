
"use client";

import { useState, useEffect, useCallback } from "react";
import type { Post, FeedFilters, Notification } from "@/types";

import { useAuth } from "@/contexts/AuthContext";
import { apiClient } from "@/services/api/client";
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
    };
  }, [user]);

  return {
    user,
    clone,
    isLoading: loading || cloneLoading,
  };
}

export function useFeed() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [filters, setFilters] = useState<FeedFilters>({
    type: "all",
    sortBy: "latest",
  });

  const loadFeed = useCallback(async () => {
    try {
      setIsLoading(true);

      const response = await apiClient.get<
        { success: boolean; data: Post[] } | Post[]
      >(`/posts/feed?type=${filters.type}&sortBy=${filters.sortBy}`);

      const data = Array.isArray(response)
        ? response
        : response.data;

      setPosts(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Failed to load feed:", error);
      setPosts([]);
    } finally {
      setIsLoading(false);
    }
  }, [filters.type, filters.sortBy]);

  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

  const toggleLike = useCallback(
    async (postId: string) => {
      setPosts((prev) =>
        prev.map((post) =>
          post.id === postId
            ? {
                ...post,
                isLiked: !post.isLiked,
                likesCount: post.isLiked
                  ? post.likesCount - 1
                  : post.likesCount + 1,
              }
            : post,
        ),
      );

      try {
        await apiClient.post(`/posts/${postId}/like`, {});
      } catch (error) {
        console.error("Failed to toggle like:", error);
        await loadFeed();
      }
    },
    [loadFeed],
  );

  const toggleBookmark = useCallback((postId: string) => {
    setPosts((prev) =>
      prev.map((post) =>
        post.id === postId
          ? { ...post, isBookmarked: !post.isBookmarked }
          : post,
      ),
    );
  }, []);

  const toggleRepost = useCallback((postId: string) => {
    setPosts((prev) =>
      prev.map((post) =>
        post.id === postId
          ? {
              ...post,
              isReposted: !post.isReposted,
              repostsCount: post.isReposted
                ? post.repostsCount - 1
                : post.repostsCount + 1,
            }
          : post,
      ),
    );
  }, []);

  return {
    posts,
    isLoading,
    filters,
    setFilters,
    toggleLike,
    toggleBookmark,
    toggleRepost,
  };
}

export function useNotifications() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    try {
      setIsLoading(true);

      const [notificationsResponse, unreadResponse] =
        await Promise.all([
          apiClient.get<{
            success: boolean;
            data: Notification[];
          }>("/notifications"),

          apiClient.get<{
            success: boolean;
            data: { count: number };
          }>("/notifications/unread-count"),
        ]);

      setNotifications(notificationsResponse.data);
      setUnreadCount(unreadResponse.data.count);
    } catch (error) {
      console.error("Failed to load notifications:", error);
      setNotifications([]);
      setUnreadCount(0);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const markRead = useCallback(async (notificationId: string) => {
    try {
      await apiClient.patch(
        `/notifications/${notificationId}/read`,
        {},
      );

      setNotifications((prev) =>
        prev.map((notification) =>
          notification.id === notificationId
            ? { ...notification, isRead: true }
            : notification,
        ),
      );

      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (error) {
      console.error("Failed to mark notification as read:", error);
    }
  }, []);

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
  const { clone } = useCurrentUser();

  return {
    isOpen,
    setIsOpen,
    currentThought: clone?.recentActivity?.[0]?.description ?? null,
    clone,
  };
}
