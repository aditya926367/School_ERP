export type PaymentMethod =
  | "UPI"
  | "Bank Transfer"
  | "Cheque"
  | "Cash";
export type PaymentStatus =
  | "Paid"
  | "Partial"
  | "Unpaid";
export interface SubscriptionPayment {
  id: string;
  subscriptionId: string;
  schoolId: string;
  receiptNumber: string;
  amount: number;
  paymentDate: string;
  paymentMethod: PaymentMethod;
  transactionReference: string;
  remarks: string;
  createdAt: string;
}
export interface PaymentForm {
  subscriptionId: string;
  amount: number;
  paymentDate: string;
  paymentMethod: PaymentMethod;
  transactionReference: string;
  remarks: string;
}
export interface SubscriptionPaymentSummary {
  total: number;
  paid: number;
  outstanding: number;
  status: PaymentStatus;
}