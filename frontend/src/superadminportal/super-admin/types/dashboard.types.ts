import type { SchoolSubscription } from "./subscription.types";
import type { AuditLog } from "./auditLog.types";
export interface DashboardStatistics {
  totalSchools: number;
  activeSchools: number;
  inactiveSchools: number;
  totalOrganizations: number;
  totalStudents: number;
  totalSubscriptions: number;
  activeSubscriptions: number;
  expiredSubscriptions: number;
  upcomingSubscriptions: number;
  totalCollected: number;
  outstandingAmount: number;
  upcomingRenewals: number;
  openTickets: number;
}
export interface DashboardSnapshot {
  stats: DashboardStatistics;
  renewals: SchoolSubscription[];
  activities: AuditLog[];
  schoolNames: Record<string, string>;
}