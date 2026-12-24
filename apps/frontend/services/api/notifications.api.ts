import { apiClient } from "./client";

export interface NotificationActor {
  id: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
}

export interface Notification {
  id: string;
  type:
    | "LIKE"
    | "COMMENT"
    | "FOLLOW"
    | "MESSAGE"
    | "CLONE_UPDATE"
    | "TRAINING_COMPLETE"
    | "SYSTEM";
  title: string;
  message: string;
  isRead: boolean;
  actor: NotificationActor | null;
  actorId: string | null;
  referenceId: string | null;
  createdAt: string;
}

export interface NotificationCursor {
  id: string;
  createdAt: string;
}

export interface NotificationPage {
  success: boolean;
  data: Notification[];
  unreadCount: number;
  nextCursor: NotificationCursor | null;
}

export function getNotificationHref(notification: {
  type: string;
  actor?: { username?: string | null } | null;
  actorId?: string | null;
}): string | null {
  const type = notification.type.toUpperCase();

  if ((type === "MESSAGE" || type === "CLONE_MESSAGE") && notification.actorId) {
    return `/messages?userId=${encodeURIComponent(notification.actorId)}`;
  }

  if (notification.actor?.username) {
    return `/profile/${encodeURIComponent(notification.actor.username)}`;
  }

  if (type === "TRAINING_COMPLETE") return "/train";
  if (type === "CLONE_UPDATE") return "/memory";

  return null;
}

export interface BrowserPushSubscription {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export async function savePushSubscription(
  subscription: BrowserPushSubscription,
): Promise<{ success: boolean }> {
  return apiClient.post<{ success: boolean }>(
    "/notifications/push-subscriptions",
    subscription,
  );
}

export async function removePushSubscription(
  endpoint: string,
): Promise<{ success: boolean }> {
  return apiClient.delete<{ success: boolean }>(
    "/notifications/push-subscriptions",
    { endpoint },
  );
}

export async function getNotifications(
  unreadOnly = false,
  cursor?: NotificationCursor | null,
): Promise<NotificationPage> {
  const query = new URLSearchParams();
  if (unreadOnly) query.set("unreadOnly", "true");
  if (cursor) {
    query.set("before", cursor.createdAt);
    query.set("beforeId", cursor.id);
  }

  const suffix = query.size > 0 ? `?${query.toString()}` : "";
  return apiClient.get<NotificationPage>(`/notifications${suffix}`);
}

export async function getUnreadCount(): Promise<{
  success: boolean;
  data: { count: number };
}> {
  return apiClient.get<{
    success: boolean;
    data: { count: number };
  }>("/notifications/unread-count");
}

export async function markNotificationRead(
  id: string,
): Promise<{
  success: boolean;
  data: Notification;
}> {
  return apiClient.patch<{
    success: boolean;
    data: Notification;
  }>(`/notifications/${id}/read`, {});
}

export async function markAllNotificationsRead(): Promise<{
  success: boolean;
  data: { message: string };
}> {
  return apiClient.patch<{
    success: boolean;
    data: { message: string };
  }>("/notifications/read-all", {});
}

export async function deleteNotification(
  id: string,
): Promise<{
  success: boolean;
  data: { message: string };
}> {
  return apiClient.delete<{
    success: boolean;
    data: { message: string };
  }>(`/notifications/${id}`);
}

export async function deleteAllNotifications(): Promise<{
  success: boolean;
  data: { deletedCount: number };
}> {
  return apiClient.delete<{
    success: boolean;
    data: { deletedCount: number };
  }>("/notifications");
}