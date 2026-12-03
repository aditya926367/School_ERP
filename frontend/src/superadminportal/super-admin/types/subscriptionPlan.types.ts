export type PlanStatus =
  "Active" | "Inactive" | "Draft";
export type BillingCycle =
  "Monthly" | "Quarterly" | "Half-yearly" | "Yearly";
export interface SubscriptionPlan {
  id: string;
  code: string;
  name: string;
  description: string;
  price: number;
  billingCycle: BillingCycle;
  studentLimit: number;
  staffLimit: number;
  featureCodes: string[];
  status: PlanStatus;
  createdAt: string;
}
export type SubscriptionPlanForm = Omit<
  SubscriptionPlan,
  "id" | "createdAt"
>;