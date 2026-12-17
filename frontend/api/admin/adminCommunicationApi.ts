// api/adminCommunicationApi.ts
// Admin > Communication: announcements (/api/admin/announcements) and
// notices / circulars (/api/admin/notices). Both follow draft -> published -> archived;
// only drafts can be edited.

import apiClient from "../common/apiClient";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

export type BoardKind = "announcements" | "notices";

export type Audience =
  | "all"
  | "admin"
  | "teacher"
  | "student"
  | "parent"
  | "accountant"
  | "librarian"
  | "students_parents"
  | "staff";

export type Priority = "normal" | "important" | "urgent";
export type PostStatus = "draft" | "published" | "archived";
export type DisplayStatus = PostStatus | "expired";
export type NoticeType = "notice" | "circular";

export type BoardPost = {
  id: string;
  title: string;
  // announcements use `content`, notices use `body`
  content?: string;
  body?: string;
  target_audience: Audience | string;
  priority: Priority | string;
  status: PostStatus | string;
  display_status: DisplayStatus | string;
  expires_at: string | null;
  published_at: string | null;
  created_at: string;
  created_by_name: string | null;
  published_by_name: string | null;
  // announcements only
  academic_year_id?: string | null;
  class_id?: string | null;
  section_id?: string | null;
  class_name?: string | null;
  section_name?: string | null;
  // notices only
  notice_type?: NoticeType | string;
  reference_no?: string | null;
  attachment_count?: number;
};

export type BoardSummary = {
  total: number;
  draft_count: number;
  published_count: number;
  expired_count: number;
  archived_count: number;
};

export type BoardList = {
  records: BoardPost[];
  summary: BoardSummary;
  pagination: { page: number; limit: number; total: number; totalPages: number };
};

export type BoardFilters = {
  search?: string;
  status?: PostStatus;
  target_audience?: Audience;
  priority?: Priority;
  page?: number;
  limit?: number;
};

export type BoardInput = {
  title: string;
  text: string;
  target_audience: Audience;
  priority: Priority;
  expires_at: string | null;
  // announcements
  academic_year_id?: string | null;
  class_id?: string | null;
  section_id?: string | null;
  // notices
  notice_type?: NoticeType;
};

function toQuery(filters: BoardFilters): string {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== "") params.set(key, String(value));
  });
  const query = params.toString();
  return query ? `?${query}` : "";
}

// The backend field names differ a little between the two boards
function toBody(kind: BoardKind, input: BoardInput) {
  const common = {
    title: input.title,
    target_audience: input.target_audience,
    priority: input.priority,
    expires_at: input.expires_at,
  };
  if (kind === "notices") {
    return { ...common, body: input.text, notice_type: input.notice_type ?? "notice" };
  }
  return {
    ...common,
    content: input.text,
    academic_year_id: input.academic_year_id ?? null,
    class_id: input.class_id ?? null,
    section_id: input.section_id ?? null,
  };
}

export async function getBoardPosts(kind: BoardKind, filters: BoardFilters = {}) {
  const res = await apiClient.get<ApiResponse<BoardList>>(`/admin/${kind}${toQuery(filters)}`);
  return res.data;
}

export async function createBoardPost(kind: BoardKind, input: BoardInput) {
  const res = await apiClient.post<ApiResponse<BoardPost>>(`/admin/${kind}`, toBody(kind, input));
  return res.data;
}

export async function updateBoardPost(kind: BoardKind, id: string, input: BoardInput) {
  const body: Record<string, unknown> = toBody(kind, input);
  // A notice's type is fixed once created
  if (kind === "notices") delete body.notice_type;
  const res = await apiClient.patch<ApiResponse<BoardPost>>(`/admin/${kind}/${id}`, body);
  return res.data;
}

export async function publishBoardPost(kind: BoardKind, id: string) {
  const res = await apiClient.patch<ApiResponse<BoardPost>>(`/admin/${kind}/${id}/publish`, {});
  return res.data;
}

export async function archiveBoardPost(kind: BoardKind, id: string) {
  const res = await apiClient.patch<ApiResponse<BoardPost>>(`/admin/${kind}/${id}/archive`, {});
  return res.data;
}
