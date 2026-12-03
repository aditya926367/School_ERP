export const dashboardStats = {
  totalSchools: 24,
  totalOrganizations: 8,
  totalStudents: 18450,
  activeSubscriptions: 21,
  pendingSubscriptions: 1,
  expiredSubscriptions: 2,
  monthlyRevenue: 245000,
  pendingPayments: 48000,
  upcomingRenewals: 3,
};
export interface RecentSchool {
  id: string;
  name: string;
  code: string;
  organization: string;
  students: number;
  status: string;
}
export const recentSchools: RecentSchool[] = [
  {
    id: "demo-1",
    name: "Sunrise Public School",
    code: "SCH001",
    organization: "Sunrise Education Trust",
    students: 1250,
    status: "Active",
  },
  {
    id: "demo-2",
    name: "Green Valley Academy",
    code: "SCH002",
    organization: "Green Valley Group",
    students: 980,
    status: "Active",
  },
  {
    id: "demo-3",
    name: "Oxford Public School",
    code: "SCH003",
    organization: "Oxford Education Trust",
    students: 850,
    status: "Inactive",
  },
  {
    id: "demo-4",
    name: "Delhi Heights School",
    code: "SCH004",
    organization: "Heights Education Group",
    students: 1600,
    status: "Pending",
  },
];
export interface UpcomingRenewal {
  id: string;
  school: string;
  plan: string;
  expiryDate: string;
  status: string;
}
export const upcomingRenewals: UpcomingRenewal[] = [
  {
    id: "renewal-1",
    school: "Sunrise Public School",
    plan: "Professional",
    expiryDate: "12 Dec 2026",
    status: "Pending",
  },
  {
    id: "renewal-2",
    school: "Green Valley Academy",
    plan: "Standard",
    expiryDate: "20 Dec 2026",
    status: "Pending",
  },
  {
    id: "renewal-3",
    school: "Modern International School",
    plan: "Professional",
    expiryDate: "28 Dec 2026",
    status: "Pending",
  },
];