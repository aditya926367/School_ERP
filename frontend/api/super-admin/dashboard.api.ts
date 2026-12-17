import { superAdminRequest } from "./auth.api";
import type { AuditLog } from "../../src/superadminportal/super-admin/types/auditLog.types";
export const SUPER_ADMIN_DASHBOARD_API = "/dashboard";
export interface DashboardRenewal {
  id: string;
  school_id: string;
  school_name: string;
  plan_name: string;
  end_date: string;
  currency: string;
  invoiced_amount: string | null;
  status: string;
}
interface DashboardResponse {
  summary: {
    total_schools: number;
    active_schools: number;
    inactive_schools: number;
    total_organizations: number;
    total_students: number;
    total_subscriptions: number;
    active_subscriptions: number;
    expired_subscriptions: number;
    upcoming_subscriptions: number;
    total_collected: string;
    outstanding_amount: string;
    upcoming_renewals: number;
    open_tickets: number;
  };
  upcoming_renewals: DashboardRenewal[];
  recent_activity: {
    id: string;
    module: string;
    action: string;
    actor_name: string;
    description: string | null;
    created_at: string;
  }[];
}
function numeric(value: unknown): number {
  if (
    (typeof value !== "number" &&
      typeof value !== "string") ||
    value === "" ||
    !Number.isFinite(Number(value))
  ) {
    throw new Error("Invalid dashboard API response.");
  }
  return Number(value);
}
export async function getDashboardSnapshot(
  signal?: AbortSignal
) {
  const data =
    await superAdminRequest<DashboardResponse>(
      SUPER_ADMIN_DASHBOARD_API,
      { signal }
    );
  const s = data.summary;
  const activities: AuditLog[] =
    data.recent_activity.map(item => ({
      id: item.id,
      module: item.module,
      action: item.action,
      actor: item.actor_name,
      description: item.description ?? item.action,
      createdAt: item.created_at,
    }));
  return {
    stats: {
      totalSchools: numeric(s.total_schools),
      activeSchools: numeric(s.active_schools),
      inactiveSchools: numeric(s.inactive_schools),
      totalOrganizations: numeric(s.total_organizations),
      totalStudents: numeric(s.total_students),
      totalSubscriptions: numeric(s.total_subscriptions),
      activeSubscriptions: numeric(s.active_subscriptions),
      expiredSubscriptions: numeric(s.expired_subscriptions),
      upcomingSubscriptions: numeric(s.upcoming_subscriptions),
      totalCollected: numeric(s.total_collected),
      outstandingAmount: numeric(s.outstanding_amount),
      upcomingRenewals: numeric(s.upcoming_renewals),
      openTickets: numeric(s.open_tickets),
    },
    renewals: data.upcoming_renewals,
    activities,
  };
}
export type LiveDashboardSnapshot =
  Awaited<ReturnType<typeof getDashboardSnapshot>>;