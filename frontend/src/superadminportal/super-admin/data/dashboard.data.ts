export const dashboardStats = {
  totalSchools: 0,
  totalOrganizations: 0,
  totalStudents: 0,
  activeSubscriptions: 0,
  pendingSubscriptions: 0,
  expiredSubscriptions: 0,
  monthlyRevenue: 0,
  pendingPayments: 0,
  upcomingRenewals: 0,
};
export interface RecentSchool {
  id: string;
  name: string;
  code: string;
  organization: string;
  students: number;
  status: string;
}
export const recentSchools: RecentSchool[] = [];
export interface UpcomingRenewal {
  id: string;
  school: string;
  plan: string;
  expiryDate: string;
  status: string;
}
export const upcomingRenewals: UpcomingRenewal[] = [];