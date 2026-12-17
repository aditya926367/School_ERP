// Campuses the signed-in user may select (decided by the server):
// GET /api/school/header/campuses
import apiClient from "./apiClient";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

export type CampusOption = {
  id: string;
  name: string;
  campus_code: string;
  is_main: boolean;
};

export type CampusScope = {
  scope: "school" | "assigned" | "none";
  campuses: CampusOption[];
  default_campus_id: string | null;
  can_switch: boolean;
};

export async function getCampusScope() {
  const res = await apiClient.get<ApiResponse<CampusScope>>("/school/header/campuses");
  return res.data;
}
