import type {
  BillingCycle,
} from "./subscriptionPlan.types";
export type SubscriptionStatus =
  | "Upcoming"
  | "Active"
  | "Expiring Soon"
  | "Expired"
  | "Cancelled";
export interface SchoolSubscription {
  id: string;
  schoolId: string;
  planId: string;
  planName: string;
  planCode: string;
  billingCycle: BillingCycle;
  amount: number;
  studentLimit: number;
  staffLimit: number;
  featureCodes: string[];
  startDate: string;
  endDate: string;
  cancelledAt: string | null;
  createdAt: string;
}
export interface SubscriptionForm {
  schoolId: string;
  planId: string;
  startDate: string;
}