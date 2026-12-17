// api/messageApi.ts
// Messages between users of the school. Mounted per portal, e.g.
// /api/teacher/messages. Who a teacher may message (backend rule):
// admins, other teachers, and the students / parents of a section where
// they are class teacher. Messages cannot be deleted.

import apiClient from "./apiClient";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

type Pagination = { page: number; limit: number; total: number; totalPages: number };

export type MessagePortal = "teacher" | "admin" | "student" | "parent" | "accountant" | "library";

export type Message = {
  id: string;
  sender_user_id: string;
  receiver_user_id: string;
  subject: string | null;
  body: string;
  is_read: boolean;
  read_at: string | null;
  reply_to_message_id: string | null;
  sent_at: string;
  sender_name: string;
  receiver_name: string;
};

export type MessageContact = {
  id: string; // user id
  full_name: string;
  roles: string[];
};

export type SendMessageInput = {
  receiver_user_id: string;
  subject?: string;
  body: string;
  reply_to_message_id?: string;
};

export async function getMessages(portal: MessagePortal, folder: "inbox" | "sent", signal?: AbortSignal) {
  const res = await apiClient.get<ApiResponse<{ records: Message[]; pagination: Pagination }>>(
    `/${portal}/messages?folder=${folder}&limit=100`,
    { signal }
  );
  return res.data;
}

export async function getLinkedMessage(portal: MessagePortal, id: string, signal: AbortSignal) {
  const response = await apiClient.get<ApiResponse<Message>>(
    `/${portal}/messages/${encodeURIComponent(id)}`, { signal }
  );
  return response.data;
}

export async function getUnreadCount(portal: MessagePortal) {
  const res = await apiClient.get<ApiResponse<{ unread_count: number }>>(`/${portal}/messages/unread-count`);
  return res.data.unread_count;
}

// Teachers only: counts for their class-teacher sections (no names)
export type RecipientSummary = {
  class_teacher_sections: number;
  students: number;
  students_with_login: number;
  guardians: number;
  guardians_with_login: number;
};

export async function getMessageContacts(portal: MessagePortal, signal?: AbortSignal) {
  const res = await apiClient.get<
    ApiResponse<{ records: MessageContact[]; pagination: Pagination; recipient_summary?: RecipientSummary | null }>
  >(
    `/${portal}/messages/contacts?limit=100`,
    { signal }
  );
  return res.data;
}

export async function sendMessage(portal: MessagePortal, input: SendMessageInput) {
  const res = await apiClient.post<ApiResponse<Message>>(`/${portal}/messages`, input);
  return res.data;
}

// Reading a message also marks its bell notification read on the server;
// this event tells the header bell to refresh its unread count right away.
export const NOTIFICATIONS_CHANGED = "notifications:changed";

export async function markMessageRead(portal: MessagePortal, id: string) {
  await apiClient.patch(`/${portal}/messages/${id}/read`, {});
  window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
}

export async function markAllMessagesRead(portal: MessagePortal) {
  await apiClient.patch(`/${portal}/messages/read-all`, {});
  window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
}
