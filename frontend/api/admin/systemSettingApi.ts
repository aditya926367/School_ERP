// api/systemSettingApi.ts
// Admin > Settings (/api/admin/system-settings). Saved in: system_settings (one row per school).
// Every save sends expected_version so two admins cannot overwrite each other.

import apiClient from "../common/apiClient";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

export type DateFormat = "DD/MM/YYYY" | "MM/DD/YYYY" | "YYYY-MM-DD" | "DD-MM-YYYY";

export type SystemSettings = {
  id: string;
  version: number;
  general: { timezone: string; date_format: DateFormat | string };
  academic: { term_start: string | null; term_end: string | null; minimum_attendance_percentage: number };
  finance: { receipt_prefix: string; invoice_prefix: string };
  student: { admission_prefix: string; student_id_prefix: string };
  communication: {
    email_notifications: boolean;
    sms_notifications: boolean;
    whatsapp_notifications: boolean;
    in_app_notifications: boolean;
  };
  security: {
    session_timeout_mins: number;
    require_strong_passwords: boolean;
    two_factor_for_admins: boolean;
    read_only: boolean;
  };
  updated_at: string;
};

export type SettingsUpdate = {
  date_format?: DateFormat;
  term_start?: string | null;
  term_end?: string | null;
  minimum_attendance_percentage?: number;
  admission_prefix?: string;
  student_id_prefix?: string;
  receipt_prefix?: string;
  invoice_prefix?: string;
  email_notifications?: boolean;
  sms_notifications?: boolean;
  whatsapp_notifications?: boolean;
  in_app_notifications?: boolean;
};

export async function getSystemSettings() {
  const res = await apiClient.get<ApiResponse<SystemSettings>>("/admin/system-settings");
  return res.data;
}

export async function updateSystemSettings(expectedVersion: number, changes: SettingsUpdate) {
  const res = await apiClient.patch<ApiResponse<unknown>>("/admin/system-settings", {
    expected_version: expectedVersion,
    ...changes,
  });
  return res.data;
}
