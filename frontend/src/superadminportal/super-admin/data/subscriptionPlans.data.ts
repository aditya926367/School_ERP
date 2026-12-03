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
export const demoSubscriptionPlans: SubscriptionPlan[] = [
  {
    ...emptyPlanForm,
    id: "demo-plan-basic",
    code: "BASIC",
    name: "Basic",
    description: "Essential school management modules.",
    price: 15000,
    studentLimit: 500,
    staffLimit: 50,
    featureCodes: [
      ...coreFeatureCodes,
      "ADMISSION",
      "ATTENDANCE",
      "TIMETABLE",
      "HOMEWORK",
      "EXAMINATION",
      "HOLIDAY",
      "FEES",
      "ANNOUNCEMENT",
    ],
    status: "Active",
    createdAt: "2026-11-01",
  },
  {
    ...emptyPlanForm,
    id: "demo-plan-standard",
    code: "STANDARD",
    name: "Standard",
    description: "Extended school management modules.",
    price: 30000,
    studentLimit: 1500,
    staffLimit: 150,
    featureCodes: availableFeatureCodes.filter(
      code => ![
        "PAYROLL",
        "EXPENSE",
        "AWARD",
        "MESSAGING",
        "FINANCE_REPORTS",
      ].includes(code)
    ),
    status: "Active",
    createdAt: "2026-11-01",
  },
  {
    ...emptyPlanForm,
    id: "demo-plan-premium",
    code: "PREMIUM",
    name: "Premium",
    description: "All currently available ERP modules.",
    price: 60000,
    studentLimit: 5000,
    staffLimit: 500,
    featureCodes: [...availableFeatureCodes],
    status: "Active",
    createdAt: "2026-11-01",
  },
  {
    ...emptyPlanForm,
    id: "demo-plan-enterprise",
    code: "ENTERPRISE",
    name: "Enterprise",
    description: "Proposed plan for larger schools.",
    price: 100000,
    studentLimit: 10000,
    staffLimit: 1000,
    featureCodes: [...availableFeatureCodes],
    status: "Draft",
    createdAt: "2026-11-15",
  },
];