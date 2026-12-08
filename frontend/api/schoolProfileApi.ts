// api/schoolProfileApi.ts
// Admin > School Profile backend calls (/api/admin/school-profile).
// Saved in: schools (information, board, logo) and system_settings
// (signature, stamp, letterhead); files themselves in file_assets.

import apiClient from "./apiClient";
import { schoolAuthFetch } from "../src/utils/schoolAuth";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api";
const BASE = "/admin/school-profile";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

export type BrandingKind = "logo" | "signature" | "stamp" | "letterhead";

export type BrandingFile = {
  id: string;
  file_name: string;
  mime_type: string;
  file_size: number;
};

export type SchoolProfileData = {
  profile: {
    id: string;
    school_code: string;
    name: string;
    legal_name: string | null;
    email: string | null;
    phone: string | null;
    website: string | null;
    address: string | null;
    city: string | null;
    state: string | null;
    postal_code: string | null;
    country: string;
    affiliation_number: string | null;
    education_board_id: string | null;
    education_board_name: string | null;
    status: string;
    updated_at: string;
  };
  branding: Record<BrandingKind, BrandingFile | null>;
  boards: { id: string; name: string }[];
  branding_rules: Record<BrandingKind, { max_bytes: number; mime_types: string[] }>;
};

export type SchoolProfileInput = {
  name: string;
  legal_name: string;
  education_board_id: string | null;
  affiliation_number: string;
  address: string;
  city: string;
  state: string;
  postal_code: string;
  phone: string;
  email: string;
  website: string;
};

export async function getSchoolProfile() {
  const res = await apiClient.get<ApiResponse<SchoolProfileData>>(BASE);
  return res.data;
}

export async function updateSchoolProfile(data: SchoolProfileInput) {
  const res = await apiClient.patch<ApiResponse<SchoolProfileData>>(BASE, data);
  return res.data;
}

export async function uploadBrandingFile(kind: BrandingKind, fileName: string, dataUrl: string) {
  const res = await apiClient.put<ApiResponse<SchoolProfileData>>(`${BASE}/branding/${kind}`, {
    file_name: fileName,
    data_url: dataUrl,
  });
  return res.data;
}

export async function removeBrandingFile(kind: BrandingKind) {
  const res = await apiClient.delete<ApiResponse<SchoolProfileData>>(`${BASE}/branding/${kind}`);
  return res.data;
}

// The file itself (needs the login token, so it is fetched, not linked)
export async function fetchBrandingFile(kind: BrandingKind): Promise<Blob | null> {
  const res = await schoolAuthFetch(`${API_BASE_URL}${BASE}/branding/${kind}/file`);
  if (!res.ok) return null;
  return res.blob();
}
