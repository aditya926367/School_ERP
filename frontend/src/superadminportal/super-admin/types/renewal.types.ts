import type {
  SchoolSubscription,
} from "./subscription.types";
export interface RenewalForm {
  previousSubscriptionId: string;
  planId: string;
}
export interface RenewedSubscription
  extends SchoolSubscription {
  renewedFromId: string;
  renewedAt: string;
}
export type SubscriptionWithRenewal =
  SchoolSubscription & {
    renewedFromId?: string;
    renewedAt?: string;
  };