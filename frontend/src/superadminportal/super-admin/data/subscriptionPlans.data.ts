import { productFeatures } from "./features.data";
import type {
  SubscriptionPlan,
  SubscriptionPlanForm,
  BillingCycle,
} from "../types/subscriptionPlan.types";
export const coreFeatureCodes = productFeatures
  .filter(feature => feature.isCore)
  .map(feature => feature.code);
const availableFeatureCodes = productFeatures
  .filter(feature => feature.isAvailable)
  .map(feature => feature.code);
export const billingCycles: BillingCycle[] = [
  "Monthly",
  "Quarterly",
  "Half-yearly",
  "Yearly",
];
export const emptyPlanForm: SubscriptionPlanForm = {
  name: "",
  code: "",
  description: "",
  price: 0,
  billingCycle: "Yearly",
  studentLimit: 500,
  staffLimit: 50,
  featureCodes: [...coreFeatureCodes],
  status: "Draft",
};
export const demoSubscriptionPlans: SubscriptionPlan[] = [];