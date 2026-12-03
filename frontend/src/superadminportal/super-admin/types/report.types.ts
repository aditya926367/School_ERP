export type ReportCategory =
  | "Schools"
  | "Subscriptions"
  | "Revenue"
  | "Outstanding"
  | "Renewals";
export interface ReportRow {
  id: string;
  school: string;
  status: string;
  date: string;
  values: Record<string, string | number>;
}
export interface ReportColumn {
  key: string;
  label: string;
}
export interface ReportDataset {
  columns: ReportColumn[];
  rows: ReportRow[];
  dateLabel?: string;
}
export interface ReportSummary {
  totalSchools: number;
  activeSchools: number;
  totalStudents: number;
  totalSubscriptions: number;
  totalRevenue: number;
  totalOutstanding: number;
  totalRenewals: number;
}
export interface ReportSnapshot {
  summary: ReportSummary;
  datasets: Record<ReportCategory, ReportDataset>;
}