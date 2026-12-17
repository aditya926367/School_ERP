// api/expenseApi.ts
// Expense Management: school expenses (outflow), with a maker-checker flow:
//   draft --submit--> submitted --admin approves--> approved --pay--> paid
//   (admin may cancel any expense that is not paid)
// Backend: /api/accountant/expenses (accountant and admin)
//          /api/admin/expenses/:id/approve | /cancel (admin only)
// Money comes as text ("1500.00"); dates as ISO text.

import apiClient from "../common/apiClient";
import type { PaymentMode } from "./accountantApi";

type ApiResponse<T> = { success: boolean; message?: string; data: T };
type Pagination = { page: number; limit: number; total: number; totalPages: number };

export type ExpenseStatus = "draft" | "submitted" | "approved" | "paid" | "cancelled";

export const EXPENSE_STATUSES: { value: ExpenseStatus; label: string }[] = [
  { value: "draft", label: "Draft" },
  { value: "submitted", label: "Waiting for approval" },
  { value: "approved", label: "Approved" },
  { value: "paid", label: "Paid" },
  { value: "cancelled", label: "Cancelled" },
];

export type Expense = {
  id: string;
  expense_no: string;
  expense_date: string;
  category: string;
  payee: string | null;
  description: string | null;
  amount: string;
  payment_mode: PaymentMode | null;
  reference_no: string | null;
  status: ExpenseStatus;
  submitted_at: string | null;
  approved_at: string | null;
  paid_at: string | null;
  payment_date: string | null;
  cancelled_at: string | null;
  created_at?: string;
};

export type ExpenseFields = {
  expense_date: string;
  category: string;
  payee?: string | null;
  description: string;
  amount: string;
};

export type ExpenseFilters = {
  status?: ExpenseStatus;
  search?: string;
  from_date?: string;
  to_date?: string;
};

export type ExpenseSummary = {
  summary: {
    total_expenses: string;
    total_paid: string;
    total_approved: string;
    total_submitted: string;
    total_draft: string;
    total_cancelled: string;
    expense_count: number;
  };
  categories: { category: string; total_amount: string; paid_amount: string; expense_count: number }[];
};

const BASE = "/accountant/expenses";

function qs(params: Record<string, string | number | undefined>) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") query.set(key, String(value));
  }
  const text = query.toString();
  return text ? `?${text}` : "";
}

export async function getExpenses(filters: ExpenseFilters & { page?: number }) {
  const res = await apiClient.get<ApiResponse<{ expenses: Expense[]; pagination: Pagination }>>(
    `${BASE}${qs({ ...filters, limit: 20 })}`
  );
  return res.data;
}

export async function getExpenseSummary(filters: Pick<ExpenseFilters, "from_date" | "to_date">) {
  return (await apiClient.get<ApiResponse<ExpenseSummary>>(`${BASE}/summary${qs(filters)}`)).data;
}

export async function createExpense(input: ExpenseFields) {
  return (await apiClient.post<ApiResponse<Expense>>(BASE, input)).data;
}

export async function updateExpense(id: string, input: Partial<ExpenseFields>) {
  return (await apiClient.patch<ApiResponse<Expense>>(`${BASE}/${id}`, input)).data;
}

export async function submitExpense(id: string) {
  return (await apiClient.patch<ApiResponse<Expense>>(`${BASE}/${id}/submit`, {})).data;
}

export async function payExpense(id: string, input: { payment_date: string; payment_mode: PaymentMode; reference_no?: string | null }) {
  return (await apiClient.patch<ApiResponse<Expense>>(`${BASE}/${id}/pay`, input)).data;
}

// Admin only
export async function approveExpense(id: string) {
  return (await apiClient.patch<ApiResponse<Expense>>(`/admin/expenses/${id}/approve`, {})).data;
}

export async function cancelExpense(id: string, reason: string) {
  return (await apiClient.patch<ApiResponse<Expense>>(`/admin/expenses/${id}/cancel`, { reason })).data;
}
