import {
  getPreviewSubscriptions,
  savePreviewSubscriptions,
  calculateEndDate,
  getSubscriptionStatus,
  todayDate,
} from "./subscriptionPreviewStore";
import {
  getPreviewSubscriptionPlans,
} from "./subscriptionPlanPreviewStore";
import {
  getPreviewSchools,
} from "./schoolPreviewStore";
import type {
  SchoolSubscription,
} from "../types/subscription.types";
import type {
  RenewalForm,
  RenewedSubscription,
  SubscriptionWithRenewal,
} from "../types/renewal.types";
export function getRenewalStartDate(
  subscription: SchoolSubscription
): string {
  const today = todayDate();
  return subscription.endDate > today
    ? subscription.endDate
    : today;
}
export function getRenewalHistory():
  RenewedSubscription[] {
  const records =
    getPreviewSubscriptions() as SubscriptionWithRenewal[];
  return records.filter(
    (item): item is RenewedSubscription =>
      typeof item.renewedFromId === "string" &&
      typeof item.renewedAt === "string"
  );
}
export function isRenewalEligible(
  subscription: SchoolSubscription,
  records: SchoolSubscription[]
): boolean {
  const status = getSubscriptionStatus(subscription);
  if (![
    "Active",
    "Expiring Soon",
    "Expired",
  ].includes(status)) {
    return false;
  }
  const hasLaterSubscription = records.some(item =>
    item.id !== subscription.id &&
    item.schoolId === subscription.schoolId &&
    !item.cancelledAt &&
    item.endDate > subscription.endDate
  );
  return !hasLaterSubscription;
}
export function createPreviewRenewal(
  form: RenewalForm
): RenewedSubscription {
  const records = getPreviewSubscriptions();
  const previous = records.find(
    item => item.id === form.previousSubscriptionId
  );
  if (!previous) {
    throw new Error("Previous subscription not found.");
  }
  if (!isRenewalEligible(previous, records)) {
    throw new Error(
      "This subscription is not eligible for renewal."
    );
  }
  const school = getPreviewSchools().find(
    item => item.id === previous.schoolId
  );
  if (!school || school.status !== "Active") {
    throw new Error("The assigned school is not active.");
  }
  const plan = getPreviewSubscriptionPlans().find(
    item => item.id === form.planId
  );
  if (!plan || plan.status !== "Active") {
    throw new Error("Select an active subscription plan.");
  }
  if (school.studentCount > plan.studentLimit) {
    throw new Error(
      "The school exceeds the selected plan's student limit."
    );
  }
  const startDate = getRenewalStartDate(previous);
  const endDate = calculateEndDate(
    startDate,
    plan.billingCycle
  );
  if (!endDate || endDate <= startDate) {
    throw new Error("Invalid renewal period.");
  }
  const overlaps = records.some(item =>
    item.schoolId === school.id &&
    !item.cancelledAt &&
    startDate < item.endDate &&
    endDate > item.startDate
  );
  if (overlaps) {
    throw new Error(
      "The renewal overlaps an existing subscription."
    );
  }
  const renewal: RenewedSubscription = {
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
    startDate,
    endDate,
    cancelledAt: null,
    createdAt: new Date().toISOString(),
    renewedFromId: previous.id,
    renewedAt: new Date().toISOString(),
  };
  // Preserve the old subscription and its payments.
  // Save renewal and its relationship in one storage write.
  savePreviewSubscriptions([
    renewal,
    ...records,
  ]);
  return renewal;
}