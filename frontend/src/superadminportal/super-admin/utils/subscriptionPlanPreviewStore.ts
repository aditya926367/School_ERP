import {
  demoSubscriptionPlans,
  billingCycles,
  coreFeatureCodes,
} from "../data/subscriptionPlans.data";
import { productFeatures } from "../data/features.data";
import type {
  SubscriptionPlan,
  SubscriptionPlanForm,
} from "../types/subscriptionPlan.types";
const STORAGE_KEY =
  "erp_super_admin_subscription_plans_preview_v1";
export function validatePlan(
  plan: SubscriptionPlanForm
): void {
  if (
    !plan.name.trim() ||
    plan.name.length > 100 ||
    !/^[A-Z0-9-]{3,20}$/.test(plan.code)
  ) {
    throw new Error("Enter a valid plan name and code.");
  }
  if (!Number.isFinite(plan.price) || plan.price < 0) {
    throw new Error("Enter a valid non-negative price.");
  }
  if (
    !Number.isSafeInteger(plan.studentLimit) ||
    plan.studentLimit < 1 ||
    !Number.isSafeInteger(plan.staffLimit) ||
    plan.staffLimit < 1
  ) {
    throw new Error("Usage limits must be positive integers.");
  }
  if (!billingCycles.includes(plan.billingCycle)) {
    throw new Error("Invalid billing cycle.");
  }
  if (!["Active", "Inactive", "Draft"].includes(plan.status)) {
    throw new Error("Invalid plan status.");
  }
  if (
    !Array.isArray(plan.featureCodes) ||
    !coreFeatureCodes.every(code =>
      plan.featureCodes.includes(code)
    )
  ) {
    throw new Error("All core features are required.");
  }
  if (
    new Set(plan.featureCodes).size !== plan.featureCodes.length ||
    plan.featureCodes.some(code =>
      !productFeatures.some(feature =>
        feature.code === code && feature.isAvailable
      )
    )
  ) {
    throw new Error("Invalid or unavailable feature selected.");
  }
}
export function getPreviewSubscriptionPlans(): SubscriptionPlan[] {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SubscriptionPlan[];
      if (Array.isArray(parsed)) {
        parsed.forEach(plan => {
          if (
            typeof plan.id !== "string" ||
            typeof plan.createdAt !== "string" ||
            typeof plan.description !== "string"
          ) {
            throw new Error("Invalid stored record.");
          }
          validatePlan(plan);
        });
        if (
          new Set(parsed.map(p => p.id)).size !== parsed.length ||
          new Set(parsed.map(p => p.code)).size !== parsed.length
        ) {
          throw new Error("Duplicate stored records.");
        }
        return parsed;
      }
    }
  } catch {
    // Restore demonstration defaults.
  }
  return demoSubscriptionPlans.map(plan => ({
    ...plan,
    featureCodes: [...plan.featureCodes],
  }));
}
export function savePreviewSubscriptionPlans(
  records: SubscriptionPlan[]
): void {
  records.forEach(validatePlan);
  if (
    new Set(records.map(plan => plan.code)).size !== records.length ||
    new Set(records.map(plan => plan.id)).size !== records.length
  ) {
    throw new Error("Duplicate subscription plan.");
  }
  sessionStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(records)
  );
}