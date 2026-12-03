import { getPreviewSchools } from "./schoolPreviewStore";
import {
  getPreviewSubscriptionPlans,
} from "./subscriptionPlanPreviewStore";
import type {
  SchoolSubscription,
  SubscriptionForm,
  SubscriptionStatus,
} from "../types/subscription.types";
import type {
  BillingCycle,
} from "../types/subscriptionPlan.types";
const STORAGE_KEY =
  "erp_super_admin_subscriptions_preview_v1";
const cycleMonths: Record<BillingCycle, number> = {
  Monthly: 1,
  Quarterly: 3,
  "Half-yearly": 6,
  Yearly: 12,
};
const DAY = 86400000;
export function todayDate(): string {
  const date = new Date();
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}
function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value;
}
export function calculateEndDate(
  startDate: string,
  cycle: BillingCycle
): string {
  if (!validDate(startDate)) return "";
  const date = new Date(startDate + "T00:00:00Z");
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(
    date.getUTCMonth() + cycleMonths[cycle]
  );
  const lastDay = new Date(Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth() + 1,
    0
  )).getUTCDate();
  date.setUTCDate(Math.min(day, lastDay));
  // End date is exclusive.
  return date.toISOString().slice(0, 10);
}
export function getSubscriptionStatus(
  record: SchoolSubscription,
  today = todayDate()
): SubscriptionStatus {
  if (record.cancelledAt) return "Cancelled";
  if (today < record.startDate) return "Upcoming";
  if (today >= record.endDate) return "Expired";
  const remaining = Math.round(
    (
      Date.parse(record.endDate) -
      Date.parse(today)
    ) / DAY
  );
  return remaining <= 30
    ? "Expiring Soon"
    : "Active";
}
export function formatSubscriptionDate(
  value: string
): string {
  if (!validDate(value)) return "-";
  return new Date(value + "T00:00:00Z")
    .toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
}
export function formatSubscriptionAmount(
  value: number
): string {
  return value.toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
  });
}
export function getPreviewSubscriptions(): SchoolSubscription[] {
  const raw = sessionStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  const records = JSON.parse(raw) as SchoolSubscription[];
  if (
    !Array.isArray(records) ||
    records.some(record =>
      !record ||
      typeof record.id !== "string" ||
      typeof record.schoolId !== "string" ||
      typeof record.planId !== "string" ||
      typeof record.planName !== "string" ||
      !Number.isFinite(record.amount) ||
      record.amount < 0 ||
      !validDate(record.startDate) ||
      !validDate(record.endDate) ||
      record.startDate >= record.endDate ||
      !Array.isArray(record.featureCodes)
    )
  ) {
    throw new Error("Invalid subscription preview records.");
  }
  return records;
}
export function savePreviewSubscriptions(
  records: SchoolSubscription[]
): void {
  sessionStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(records)
  );
}
export function createPreviewSubscription(
  form: SubscriptionForm
): SchoolSubscription {
  const school = getPreviewSchools().find(
    item => item.id === form.schoolId
  );
  const plan = getPreviewSubscriptionPlans().find(
    item => item.id === form.planId
  );
  if (!school || school.status !== "Active") {
    throw new Error("Select an active school.");
  }
  if (!plan || plan.status !== "Active") {
    throw new Error("Select an active subscription plan.");
  }
  if (school.studentCount > plan.studentLimit) {
    throw new Error(
      "The school's student count exceeds this plan's limit."
    );
  }
  if (!validDate(form.startDate)) {
    throw new Error("Select a valid start date.");
  }
  if (form.startDate < todayDate()) {
    throw new Error("Start date cannot be in the past.");
  }
  const endDate = calculateEndDate(
    form.startDate,
    plan.billingCycle
  );
  const records = getPreviewSubscriptions();
  const overlaps = records.some(record =>
    record.schoolId === school.id &&
    !record.cancelledAt &&
    form.startDate < record.endDate &&
    endDate > record.startDate
  );
  if (overlaps) {
    throw new Error(
      "This school already has a subscription overlapping the selected dates."
    );
  }
  const record: SchoolSubscription = {
    id: crypto.randomUUID(),
    schoolId: school.id,
    planId: plan.id,
    planName: plan.name,
    planCode: plan.code,
    billingCycle: plan.billingCycle,
    amount: plan.price,
    studentLimit: plan.studentLimit,
    staffLimit: plan.staffLimit,
    featureCodes: [...plan.featureCodes],
    startDate: form.startDate,
    endDate,
    cancelledAt: null,
    createdAt: new Date().toISOString(),
  };
  savePreviewSubscriptions([
    record,
    ...records,
  ]);
  return record;
}
export function cancelPreviewSubscription(
  id: string
): void {
  const records = getPreviewSubscriptions();
  const record = records.find(item => item.id === id);
  if (!record) {
    throw new Error("Subscription not found.");
  }
  const status = getSubscriptionStatus(record);
  if (status === "Cancelled" || status === "Expired") {
    throw new Error("This subscription cannot be cancelled.");
  }
  savePreviewSubscriptions(
    records.map(item =>
      item.id === id
        ? {
            ...item,
            cancelledAt: new Date().toISOString(),
          }
        : item
    )
  );
}