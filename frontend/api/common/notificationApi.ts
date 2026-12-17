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

// Header bell: every unread notification, plus read ones from today only
export async function getNotifications(limit = 20) {
  return (await apiClient.get<Response<{ records: AppNotification[] }>>(`/notifications?limit=${limit}&bell=true`)).data.records;
}

// Expense workflow notifications are "general" ones titled "Expense …"
export const isExpenseNotification = (n: AppNotification) =>
  n.notification_type === "general" && n.title.startsWith("Expense ");

// Removes it for good (the Notifications page keeps everything until deleted)
export function deleteNotification(id: string) {
  return apiClient.delete(`/notifications/${id}`);
}

export function markNotificationRead(id: string) {
  return apiClient.patch(`/notifications/${id}/read`, {});
}

export function markAllNotificationsRead() {
  return apiClient.patch("/notifications/read-all", {});
}

export type NotificationPage = {
  records: AppNotification[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
};

// Full list with filters (Admin > Notifications page)
export async function getNotificationPage(
  filters: { notification_type?: NotificationType; unread_only?: boolean; page?: number; limit?: number } = {}
) {
  const params = new URLSearchParams();
  if (filters.notification_type) params.set("notification_type", filters.notification_type);
  if (filters.unread_only) params.set("unread_only", "true");
  params.set("page", String(filters.page ?? 1));
  params.set("limit", String(filters.limit ?? 20));
  return (await apiClient.get<Response<NotificationPage>>(`/notifications?${params}`)).data;
}
