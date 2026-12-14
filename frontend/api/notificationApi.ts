// The header bell: the signed-in user's own notifications (every role)
import apiClient from "./apiClient";

type Response<T> = { data: T };

export type NotificationType =
  | "general" | "message" | "announcement" | "notice" | "attendance" | "homework"
  | "exam" | "result" | "fee" | "library" | "payroll";

export type AppNotification = {
  id: string;
  title: string;
  body: string;
  notification_type: NotificationType;
  reference_id: string | null;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
};

export async function getUnreadNotificationCount() {
  return (await apiClient.get<Response<{ unread_count: number }>>("/notifications/unread-count")).data.unread_count;
}

export async function getNotifications(limit = 10) {
  return (await apiClient.get<Response<{ records: AppNotification[] }>>(`/notifications?limit=${limit}`)).data.records;
}

export function markNotificationRead(id: string) {
  return apiClient.patch(`/notifications/${id}/read`, {});
}

export function markAllNotificationsRead() {
  return apiClient.patch("/notifications/read-all", {});
}
