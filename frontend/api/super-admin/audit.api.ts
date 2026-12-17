import { superAdminRequest } from "./auth.api";

export interface AuditLogApiRecord {
  id: string;
  action: string;
  module: string;
  description: string | null;
  school_id: string | null;
  created_at: string;
  actor_name: string;
  school_name: string | null;
}

export interface AuditLogListResponse {
  records: AuditLogApiRecord[];
  summary: {
    total_activities: number;
    activities_today: number;
    activities_last_7_days: number;
    modules: number;
  };
  filter_options: {
    modules: string[];
    actions: string[];
  };
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface AuditLogFilters {
  page?: number;
  limit?: number;
  search?: string;
  module?: string;
  action?: string;
  from_date?: string;
  to_date?: string;
}

export function getAuditLogs(
  filters: AuditLogFilters,
  signal?: AbortSignal
) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== "") {
      params.set(key, String(value));
    }
  }
  const query = params.toString();
  return superAdminRequest<AuditLogListResponse>(
    `/audit-logs${query ? `?${query}` : ""}`,
    { signal }
  );
}
