// api/awardApi.ts
// Admin > Awards (/api/admin/awards). Draft -> published -> archived.

import apiClient from "../common/apiClient";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

export type AwardCategory = "academic" | "sports" | "cultural" | "discipline" | "leadership" | "attendance" | "competition" | "other";
export type AchievementLevel = "school" | "inter_school" | "district" | "state" | "national" | "international";
export type AwardStatus = "draft" | "published" | "archived";

export const AWARD_CATEGORIES: { value: AwardCategory; label: string }[] = [
  { value: "academic", label: "Academic" },
  { value: "sports", label: "Sports" },
  { value: "cultural", label: "Cultural" },
  { value: "discipline", label: "Discipline" },
  { value: "leadership", label: "Leadership" },
  { value: "attendance", label: "Attendance" },
  { value: "competition", label: "Competition" },
  { value: "other", label: "Other" },
];

export const ACHIEVEMENT_LEVELS: { value: AchievementLevel; label: string }[] = [
  { value: "school", label: "School" },
  { value: "inter_school", label: "Inter-school" },
  { value: "district", label: "District" },
  { value: "state", label: "State" },
  { value: "national", label: "National" },
  { value: "international", label: "International" },
];

export type Award = {
  id: string;
  student_id: string;
  academic_year_id: string;
  title: string;
  category: AwardCategory | string;
  description: string | null;
  award_date: string;
  achievement_level: AchievementLevel | string;
  position: string | null;
  organized_by: string | null;
  status: AwardStatus | string;
  created_at: string;
  student_name: string;
  admission_no?: string;
  academic_year: string | null;
  class_name: string | null;
  section_name: string | null;
  created_by_name: string | null;
  published_by_name: string | null;
};

export type AwardList = {
  records: Award[];
  summary: {
    total: number;
    draft_count: number;
    published_count: number;
    archived_count: number;
    academic_count: number;
    sports_count: number;
    cultural_count: number;
  };
  pagination: { page: number; limit: number; total: number; totalPages: number };
};

export type AwardFields = {
  title: string;
  category: AwardCategory;
  description: string | null;
  award_date: string;
  achievement_level: AchievementLevel;
  position: string | null;
  organized_by: string | null;
};

function toQuery(params: Record<string, unknown>): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== "") search.set(key, String(value));
  });
  const query = search.toString();
  return query ? `?${query}` : "";
}

const BASE = "/admin/awards";

export async function getAwards(
  filters: { search?: string; category?: AwardCategory; status?: AwardStatus; academic_year_id?: string; page?: number; limit?: number } = {}
) {
  const res = await apiClient.get<ApiResponse<AwardList>>(`${BASE}${toQuery(filters)}`);
  return res.data;
}

export async function createAward(input: AwardFields & { student_id: string; academic_year_id: string }) {
  const res = await apiClient.post<ApiResponse<Award>>(BASE, input);
  return res.data;
}

export async function updateAward(id: string, input: Partial<AwardFields>) {
  const res = await apiClient.patch<ApiResponse<Award>>(`${BASE}/${id}`, input);
  return res.data;
}

export async function publishAward(id: string) {
  const res = await apiClient.patch<ApiResponse<Award>>(`${BASE}/${id}/publish`, {});
  return res.data;
}

export async function archiveAward(id: string) {
  const res = await apiClient.patch<ApiResponse<Award>>(`${BASE}/${id}/archive`, {});
  return res.data;
}
