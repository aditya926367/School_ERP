// api/auditLogApi.ts
// Admin > Audit Log (/api/admin/audit-logs). Read-only: entries are written by the backend.

import apiClient from "../common/apiClient";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

export type AuditLogEntry = {
  id: string;
  user_id: string | null;
  actor_name: string | null;
  role_name: string | null;
  action: string;
  module: string;
  description: string;
  status: "Success" | "Failed" | string;
  entity_type: string | null;
  entity_id: string | null;
  request_id: string | null;
  created_at: string;
};

export type AuditLogDetail = AuditLogEntry & {
  ip_address?: string | null;
  old_values?: unknown;
  new_values?: unknown;
};

export type AuditFilters = {
  search?: string;
  module?: string;
  action?: string;
  status?: "Success" | "Failed";
  from_date?: string;
  to_date?: string;
  page?: number;
  limit?: number;
};

export type AuditLogList = {
  records: AuditLogEntry[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
};

export type AuditSummary = {
  summary: {
    total_activities: number;
    successful_activities: number;
    failed_activities: number;
    active_actors: number;
    active_modules: number;
  };
};

export type AuditFilterOptions = {
  modules: { module: string }[];
  actions: { action: string }[];
  statuses: { status: string }[];
};

function toQuery(filters: Record<string, unknown>): string {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== "") params.set(key, String(value));
  });
  const query = params.toString();
  return query ? `?${query}` : "";
}

const BASE = "/admin/audit-logs";

export async function getAuditLogs(filters: AuditFilters = {}) {
  const res = await apiClient.get<ApiResponse<AuditLogList>>(`${BASE}${toQuery(filters)}`);
  return res.data;
}

export async function getAuditLog(id: string) {
  const res = await apiClient.get<ApiResponse<AuditLogDetail>>(`${BASE}/${id}`);
  return res.data;
}

export async function getAuditSummary(range: { from_date?: string; to_date?: string } = {}) {
  const res = await apiClient.get<ApiResponse<AuditSummary>>(`${BASE}/summary${toQuery(range)}`);
  return res.data;
}

export async function getAuditFilterOptions() {
  const res = await apiClient.get<ApiResponse<AuditFilterOptions>>(`${BASE}/filters`);
  return res.data;
}

// Every entry matching the filters (for Export CSV), at most `max` rows
export async function getAllAuditLogs(filters: AuditFilters = {}, max = 5000) {
  const all: AuditLogEntry[] = [];
  let page = 1;
  let totalPages = 1;
  do {
    const data = await getAuditLogs({ ...filters, page, limit: 100 });
    all.push(...data.records);
    totalPages = data.pagination.totalPages;
    page += 1;
  } while (page <= totalPages && all.length < max);
  return all.slice(0, max);
}
