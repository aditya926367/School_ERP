// api/announcementApi.ts
// Teacher › Announcements
//  - Feed (what the school publishes for teachers): GET /api/teacher/announcement-feed
//  - Own announcements (manage): /api/teacher/announcements
//    Teachers can only announce to students / parents of a section where they
//    are class teacher. Flow: draft -> published -> archived (no delete).
//    Only drafts can be edited.

import apiClient from "../common/apiClient";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

export type AnnouncementPriority = "normal" | "important" | "urgent";
export type AnnouncementAudience = "student" | "parent" | "students_parents" | string;

type Pagination = { page: number; limit: number; total: number; totalPages: number };

export type FeedAnnouncement = {
  id: string;
  title: string;
  content: string;
  target_audience: string;
  priority: AnnouncementPriority | string;
  published_at: string | null;
  expires_at: string | null;
  published_by_name: string | null;
  class_name: string | null;
  section_name: string | null;
};

export type ManagedAnnouncement = FeedAnnouncement & {
  status: "draft" | "published" | "archived" | string;
  display_status: "draft" | "published" | "expired" | "archived" | string;
  academic_year_id: string | null;
  class_id: string | null;
  section_id: string | null;
  created_at: string;
  created_by_name: string | null;
};

export type ManagedList = {
  records: ManagedAnnouncement[];
  summary: {
    total: number;
    draft_count: number;
    published_count: number;
    expired_count: number;
    archived_count: number;
  };
  pagination: Pagination;
};

export type AnnouncementInput = {
  title: string;
  content: string;
  target_audience: AnnouncementAudience;
  priority: AnnouncementPriority;
  academic_year_id: string;
  class_id: string;
  section_id: string;
  expires_at?: string | null; // ISO date-time with offset
};

export async function getAnnouncementFeed() {
  const res = await apiClient.get<ApiResponse<{ records: FeedAnnouncement[]; pagination: Pagination }>>(
    "/teacher/announcement-feed?limit=100"
  );
  return res.data;
}

export async function getMyAnnouncements() {
  const res = await apiClient.get<ApiResponse<ManagedList>>("/teacher/announcements?limit=100");
  return res.data;
}

export async function createAnnouncement(input: AnnouncementInput) {
  const res = await apiClient.post<ApiResponse<ManagedAnnouncement>>("/teacher/announcements", input);
  return res.data;
}

export async function updateAnnouncement(id: string, input: Partial<AnnouncementInput>) {
  const res = await apiClient.patch<ApiResponse<ManagedAnnouncement>>(`/teacher/announcements/${id}`, input);
  return res.data;
}

export async function publishAnnouncement(id: string) {
  const res = await apiClient.patch<ApiResponse<ManagedAnnouncement>>(`/teacher/announcements/${id}/publish`, {});
  return res.data;
}

export async function archiveAnnouncement(id: string) {
  const res = await apiClient.patch<ApiResponse<ManagedAnnouncement>>(`/teacher/announcements/${id}/archive`, {});
  return res.data;
}
