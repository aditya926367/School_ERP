import { getPreviewSchools } from "./schoolPreviewStore";
import {
  getPreviewSubscriptions,
  getSubscriptionStatus,
} from "./subscriptionPreviewStore";
import {
  getPreviewPayments,
  getSubscriptionPaymentSummary,
} from "./paymentPreviewStore";
import {
  getRenewalHistory,
} from "./renewalPreviewStore";
import type {
  ReportSnapshot,
  ReportCategory,
  ReportDataset,
  ReportRow,
} from "../types/report.types";
export const reportCategories: ReportCategory[] = [
  "Schools",
  "Subscriptions",
  "Revenue",
  "Outstanding",
  "Renewals",
];
function sumMoney(values: number[]): number {
  return values.reduce(
    (sum, value) => sum + Math.round(value * 100),
    0
  ) / 100;
}
export function getReportSnapshot(): ReportSnapshot {
  const schools = getPreviewSchools();
  const subscriptions = getPreviewSubscriptions();
  const payments = getPreviewPayments();
  const renewals = getRenewalHistory();
  const billableSubscriptions = subscriptions.filter(
    item => !item.cancelledAt
  );
  function schoolName(id: string): string {
    return schools.find(
      item => item.id === id
    )?.name ?? "School unavailable";
  }
  function planName(id: string): string {
    return subscriptions.find(
      item => item.id === id
    )?.planName ?? "Subscription unavailable";
  }
  const schoolDataset: ReportDataset = {
    columns: [
      { key: "code", label: "School Code" },
      { key: "school", label: "School Name" },
      { key: "city", label: "City" },
      { key: "board", label: "Board" },
      { key: "students", label: "Students" },
      { key: "status", label: "Status" },
    ],
    dateLabel: "School creation date",
    rows: schools.map(item => ({
      id: item.id,
      school: item.name,
      status: item.status,
      date: item.createdAt.slice(0, 10),
      values: {
        code: item.code,
        school: item.name,
        city: item.city,
        board: item.board,
        students: item.studentCount,
        status: item.status,
      },
    })),
  };
  const subscriptionDataset: ReportDataset = {
    columns: [
      { key: "school", label: "School" },
      { key: "plan", label: "Plan" },
      { key: "startDate", label: "Start Date" },
      { key: "endDate", label: "Expiry Date" },
      { key: "amount", label: "Amount (INR)" },
      { key: "status", label: "Status" },
    ],
    dateLabel: "Subscription start date",
    rows: subscriptions.map(item => ({
      id: item.id,
      school: schoolName(item.schoolId),
      status: getSubscriptionStatus(item),
      date: item.startDate,
      values: {
        school: schoolName(item.schoolId),
        plan: item.planName,
        startDate: item.startDate,
        endDate: item.endDate,
        amount: item.amount,
        status: getSubscriptionStatus(item),
      },
    })),
  };
  const revenueDataset: ReportDataset = {
    columns: [
      { key: "receipt", label: "Receipt Number" },
      { key: "school", label: "School" },
      { key: "plan", label: "Plan" },
      { key: "date", label: "Payment Date" },
      { key: "method", label: "Payment Method" },
      { key: "amount", label: "Amount (INR)" },
      { key: "status", label: "Status" },
    ],
    dateLabel: "Payment date",
    rows: payments.map(item => ({
      id: item.id,
      school: schoolName(item.schoolId),
      status: "Recorded",
      date: item.paymentDate,
      values: {
        receipt: item.receiptNumber,
        school: schoolName(item.schoolId),
        plan: planName(item.subscriptionId),
        date: item.paymentDate,
        method: item.paymentMethod,
        amount: item.amount,
        status: "Recorded",
      },
    })),
  };
  const outstandingDataset: ReportDataset = {
    columns: [
      { key: "school", label: "School" },
      { key: "plan", label: "Plan" },
      { key: "total", label: "Total (INR)" },
      { key: "paid", label: "Paid (INR)" },
      { key: "outstanding", label: "Outstanding (INR)" },
      { key: "status", label: "Status" },
    ],
    rows: billableSubscriptions
      .map(item => {
        const balance =
          getSubscriptionPaymentSummary(
            item,
            payments
          );
        return {
          id: item.id,
          school: schoolName(item.schoolId),
          date: item.startDate,
          status: balance.status,
          values: {
            school: schoolName(item.schoolId),
            plan: item.planName,
            total: balance.total,
            paid: balance.paid,
            outstanding: balance.outstanding,
            status: balance.status,
          },
        };
      })
      .filter(item =>
        item.values.outstanding > 0
      ),
  };
  const renewalDataset: ReportDataset = {
    columns: [
      { key: "school", label: "School" },
      { key: "plan", label: "Renewed Plan" },
      { key: "renewedAt", label: "Renewal Date" },
      { key: "startDate", label: "Start Date" },
      { key: "endDate", label: "Expiry Date" },
      { key: "amount", label: "Amount (INR)" },
      { key: "status", label: "Status" },
    ],
    dateLabel: "Renewal recording date",
    rows: renewals.map(item => ({
      id: item.id,
      school: schoolName(item.schoolId),
      status: getSubscriptionStatus(item),
      date: item.renewedAt.slice(0, 10),
      values: {
        school: schoolName(item.schoolId),
        plan: item.planName,
        renewedAt: item.renewedAt.slice(0, 10),
        startDate: item.startDate,
        endDate: item.endDate,
        amount: item.amount,
        status: getSubscriptionStatus(item),
      },
    })),
  };
  return {
    summary: {
      totalSchools: schools.length,
      activeSchools: schools.filter(
        item => item.status === "Active"
      ).length,
      totalStudents: schools.reduce(
        (sum, item) => sum + item.studentCount,
        0
      ),
      totalSubscriptions: subscriptions.length,
      totalRevenue: sumMoney(
        payments.map(item => item.amount)
      ),
      totalOutstanding: sumMoney(
        billableSubscriptions.map(item =>
          getSubscriptionPaymentSummary(
            item,
            payments
          ).outstanding
        )
      ),
      totalRenewals: renewals.length,
    },
    datasets: {
      Schools: schoolDataset,
      Subscriptions: subscriptionDataset,
      Revenue: revenueDataset,
      Outstanding: outstandingDataset,
      Renewals: renewalDataset,
    },
  };
}
// Prevent spreadsheet formula injection from text fields.
function csvCell(value: string | number): string {
  let text = String(value);
  if (
    typeof value === "string" &&
    /^[\s]*[=+\-@]/.test(text)
  ) {
    text = "'" + text;
  }
  return '"' + text.replace(/"/g, '""') + '"';
}
export function exportReportCSV(
  category: ReportCategory,
  dataset: ReportDataset,
  rows: ReportRow[]
): void {
  const header = dataset.columns
    .map(column => csvCell(column.label))
    .join(",");
  const lines = rows.map(row =>
    dataset.columns.map(column =>
      csvCell(row.values[column.key] ?? "")
    ).join(",")
  );
  const content = [
    header,
    ...lines,
  ].join("\r\n");
  const blob = new Blob(
    ["\uFEFF", content],
    { type: "text/csv;charset=utf-8;" }
  );
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download =
    `school-erp-${category.toLowerCase()}-report.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(
    () => URL.revokeObjectURL(url),
    1000
  );
}