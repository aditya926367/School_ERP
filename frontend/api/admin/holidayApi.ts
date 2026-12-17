// api/holidayApi.ts
// Admin > Academic Calendar backend calls (/api/admin/holidays).
// Saved in: holidays (linked to an academic year).

import apiClient from "../common/apiClient";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

export type ApiHoliday = {
  id: string;
  title: string;
  holiday_date: string; // ISO; first 10 chars are the date
  end_date: string | null;
  holiday_type: string;
  description: string | null;
  academic_year_id: string | null;
  academic_years: { id: string; name: string; is_current?: boolean } | null;
};

export type HolidayInput = {
  title: string;
  holiday_date: string; // YYYY-MM-DD
  end_date: string | null;
  holiday_type: string;
  description: string | null;
  academic_year_id: string;
};

export type CalendarOptions = {
  academic_years: {
    id: string;
    name: string;
    start_date: string;
    end_date: string;
    is_current: boolean;
    status: string;
  }[];
  holiday_types: { value: string; label: string }[];
};

const BASE = "/admin/holidays";

export async function getCalendarOptions() {
  const res = await apiClient.get<ApiResponse<CalendarOptions>>(`${BASE}/options`);
  return res.data;
}

export async function getHolidays(academicYearId?: string) {
  const query = academicYearId ? `?academic_year_id=${encodeURIComponent(academicYearId)}` : "";
  const res = await apiClient.get<ApiResponse<ApiHoliday[]>>(`${BASE}${query}`);
  return res.data;
}

export async function createHoliday(data: HolidayInput) {
  await apiClient.post(BASE, data);
}

export async function updateHoliday(id: string, data: HolidayInput) {
  await apiClient.patch(`${BASE}/${id}`, data);
}

export async function deleteHoliday(id: string) {
  await apiClient.delete(`${BASE}/${id}`);
}
