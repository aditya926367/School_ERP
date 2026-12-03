import {
  getPreviewSubscriptions,
  todayDate,
} from "./subscriptionPreviewStore";
import type {
  SchoolSubscription,
} from "../types/subscription.types";
import type {
  SubscriptionPayment,
  PaymentForm,
  PaymentMethod,
  SubscriptionPaymentSummary,
} from "../types/payment.types";
const STORAGE_KEY =
  "erp_super_admin_payments_preview_v1";
export const paymentMethods: PaymentMethod[] = [
  "UPI",
  "Bank Transfer",
  "Cheque",
  "Cash",
];
function toPaise(value: number): number {
  return Math.round(value * 100);
}
function validAmount(value: number): boolean {
  return Number.isFinite(value) &&
    value > 0 &&
    Number.isSafeInteger(toPaise(value)) &&
    Math.abs(value * 100 - toPaise(value)) < 0.00001;
}
function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value;
}
export function getPreviewPayments(): SubscriptionPayment[] {
  const raw = sessionStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  const records = JSON.parse(raw) as SubscriptionPayment[];
  if (
    !Array.isArray(records) ||
    records.some(item =>
      !item ||
      typeof item.id !== "string" ||
      typeof item.subscriptionId !== "string" ||
      typeof item.schoolId !== "string" ||
      typeof item.receiptNumber !== "string" ||
      typeof item.transactionReference !== "string" ||
      typeof item.remarks !== "string" ||
      typeof item.createdAt !== "string" ||
      !validAmount(item.amount) ||
      !validDate(item.paymentDate) ||
      !paymentMethods.includes(item.paymentMethod)
    )
  ) {
    throw new Error("Invalid payment preview records.");
  }
  if (
    new Set(records.map(item => item.id)).size !== records.length ||
    new Set(records.map(item => item.receiptNumber)).size !== records.length
  ) {
    throw new Error("Duplicate payment records.");
  }
  return records;
}
export function getSubscriptionPaymentSummary(
  subscription: SchoolSubscription,
  payments = getPreviewPayments()
): SubscriptionPaymentSummary {
  const total = toPaise(subscription.amount);
  const paid = payments
    .filter(item =>
      item.subscriptionId === subscription.id
    )
    .reduce(
      (sum, item) => sum + toPaise(item.amount),
      0
    );
  const outstanding = Math.max(0, total - paid);
  return {
    total: total / 100,
    paid: paid / 100,
    outstanding: outstanding / 100,
    status: outstanding === 0
      ? "Paid"
      : paid > 0
      ? "Partial"
      : "Unpaid",
  };
}
export function createPreviewPayment(
  form: PaymentForm
): SubscriptionPayment {
  const subscription = getPreviewSubscriptions()
    .find(item => item.id === form.subscriptionId);
  if (!subscription) {
    throw new Error("Select a valid subscription.");
  }
  if (subscription.cancelledAt) {
    throw new Error(
      "Payments cannot be recorded against cancelled subscriptions."
    );
  }
  if (!validAmount(form.amount)) {
    throw new Error(
      "Enter a positive payment amount with up to two decimal places."
    );
  }
  if (
    !validDate(form.paymentDate) ||
    form.paymentDate > todayDate()
  ) {
    throw new Error("Select a valid non-future payment date.");
  }
  if (!paymentMethods.includes(form.paymentMethod)) {
    throw new Error("Invalid payment method.");
  }
  const reference = form.transactionReference.trim();
  if (
    form.paymentMethod !== "Cash" &&
    !reference
  ) {
    throw new Error("Transaction reference is required.");
  }
  if (reference.length > 100 || form.remarks.length > 500) {
    throw new Error("Payment reference or remarks are too long.");
  }
  const records = getPreviewPayments();
  const summary = getSubscriptionPaymentSummary(
    subscription,
    records
  );
  if (
    toPaise(form.amount) >
    toPaise(summary.outstanding)
  ) {
    throw new Error(
      "Payment amount exceeds the outstanding balance."
    );
  }
  if (
    reference &&
    records.some(item =>
      item.transactionReference.toLowerCase() ===
      reference.toLowerCase()
    )
  ) {
    throw new Error("Transaction reference already exists.");
  }
  const id = crypto.randomUUID();
  const record: SubscriptionPayment = {
    id,
    subscriptionId: subscription.id,
    schoolId: subscription.schoolId,
    receiptNumber:
      "PREVIEW-" + id.slice(0, 12).toUpperCase(),
    amount: toPaise(form.amount) / 100,
    paymentDate: form.paymentDate,
    paymentMethod: form.paymentMethod,
    transactionReference: reference,
    remarks: form.remarks.trim(),
    createdAt: new Date().toISOString(),
  };
  sessionStorage.setItem(
    STORAGE_KEY,
    JSON.stringify([record, ...records])
  );
  return record;
}