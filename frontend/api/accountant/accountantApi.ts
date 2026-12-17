// api/accountantApi.ts
// Accountant fee pages: students, fee assignment, bills (invoices), challan,
// fee collection, receipts, pending dues, reports, logs, projection, reconciliation.
// Backend: /api/accountant/... (admin users may call these too).
// Fee heads / fee structures live in feeApi.ts; payroll in payrollApi.ts.
// Money comes as text ("1500.00"); dates as ISO text.

import apiClient from "../common/apiClient";
import type { Pagination } from "./feeApi";

type ApiResponse<T> = { success: boolean; message?: string; data: T };

const BASE = "/accountant";

function qs(params: Record<string, string | number | undefined | null>) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
  }
  const text = query.toString();
  return text ? `?${text}` : "";
}

const get = async <T>(path: string) => (await apiClient.get<ApiResponse<T>>(`${BASE}${path}`)).data;
const post = async <T>(path: string, body: unknown) => (await apiClient.post<ApiResponse<T>>(`${BASE}${path}`, body)).data;
const put = async <T>(path: string, body: unknown) => (await apiClient.put<ApiResponse<T>>(`${BASE}${path}`, body)).data;
const del = async <T>(path: string) => (await apiClient.delete<ApiResponse<T>>(`${BASE}${path}`)).data;

// ---------- Common ----------

export type StudentRef = { id: string; admission_no: string; first_name: string; last_name: string | null };

export const studentName = (s: Pick<StudentRef, "first_name" | "last_name">) =>
  `${s.first_name} ${s.last_name ?? ""}`.trim();

export type PaymentMode = "cash" | "upi" | "bank_transfer" | "cheque" | "card" | "dd";

export const PAYMENT_MODES: { value: PaymentMode; label: string }[] = [
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
  { value: "bank_transfer", label: "Bank Transfer" },
  { value: "cheque", label: "Cheque" },
  { value: "card", label: "Card" },
  { value: "dd", label: "Demand Draft" },
];

export const modeLabel = (mode: string) => PAYMENT_MODES.find((m) => m.value === mode)?.label ?? mode;

type SchoolInfo = {
  id: string;
  name: string;
  school_code?: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  logo_url: string | null;
  currency: string | null;
};

// ---------- Students ----------

export type FeeStudent = {
  id: string;
  admission_no: string;
  name: string;
  roll_no: string | null;
  class: { id: string; name: string };
  section: { id: string; name: string } | null;
};

export function getFeeStudents(params: { class_id?: string; section_id?: string; search?: string; limit?: number } = {}) {
  return get<FeeStudent[]>(`/fee-students${qs(params)}`);
}

// ---------- Fee assignment (structure -> students) ----------

export type FeeAssignment = {
  id: string;
  student_id: string;
  fee_structure_id: string;
  assigned_date: string;
  status: "active" | "inactive";
  students: StudentRef & { status: string };
  fee_structures: {
    id: string;
    name: string;
    frequency: string;
    due_day: number | null;
    academic_year_id: string;
    class_id: string;
    academic_years: { id: string; name: string };
    classes: { id: string; name: string };
  };
  student_fee_assignment_items: { id: string; fee_head_id: string; fee_head_name: string; amount: string; is_optional: boolean }[];
  gross_amount: string;
  discount_amount: string;
  net_amount: string;
  discount_status: string | null;
};

export function getFeeAssignments(params: { fee_structure_id?: string; student_id?: string; academic_year_id?: string; class_id?: string; status?: string; page?: number; limit?: number }) {
  return get<{ assignments: FeeAssignment[]; pagination: Pagination }>(`/fee-assignments${qs({ limit: 100, ...params })}`);
}

// Every eligible student of the structure's class (or section / chosen students)
export function assignFeeStructure(input: {
  fee_structure_id: string;
  section_id?: string;
  student_ids?: string[];
  optional_fee_head_ids?: string[];
}) {
  return post<{ assigned_count: number; assignments: FeeAssignment[] }>(`/fee-assignments/bulk`, input);
}

// ---------- Bills (student invoices) ----------

export type InvoiceStatus = "unpaid" | "partially_paid" | "paid" | "cancelled";

export type Invoice = {
  id: string;
  invoice_no: string;
  invoice_date: string;
  due_date: string | null;
  student_id: string;
  assignment_id: string | null;
  billing_cycle: number | null;
  period_start: string | null;
  period_end: string | null;
  status: string;
  subtotal: string | null;
  discount_amount: string | null;
  fine_amount: string;
  total_amount: string;
  paid_amount: string;
  outstanding_amount: string;
  payment_status: InvoiceStatus | "inconsistent";
  is_overdue: boolean;
  students: StudentRef;
  academic_years: { id: string; name: string };
  invoice_items: { id: string; fee_head_id: string; description: string | null; line_total: string }[];
};

export function getInvoices(params: { academic_year_id?: string; student_id?: string; assignment_id?: string; status?: InvoiceStatus; search?: string; page?: number; limit?: number }) {
  return get<{ invoices: Invoice[]; pagination: Pagination }>(`/fee-bills${qs({ limit: 20, ...params })}`);
}

export function generateInvoice(input: { assignment_id: string; billing_cycle: number; due_date: string }) {
  return post<Invoice>(`/fee-bills/generate`, input);
}

export type Challan = {
  challan_no: string;
  invoice_id: string;
  invoice_no: string;
  school: SchoolInfo | null;
  student: StudentRef;
  academic_year: { id: string; name: string };
  billing_cycle: number | null;
  period_start: string | null;
  period_end: string | null;
  due_date: string | null;
  items: { id: string; description: string | null; line_total: string }[];
  subtotal: string | null;
  discount_amount: string | null;
  fine_amount: string;
  total_amount: string;
  paid_amount: string;
  amount_payable: string;
  payment_status: string;
  is_overdue: boolean;
  generated_at: string;
};

export function getChallan(invoiceId: string) {
  return get<Challan>(`/fee-bills/${invoiceId}/challan`);
}

// ---------- Fee collection ----------

export type OutstandingInvoice = {
  id: string;
  invoice_no: string;
  invoice_date: string;
  due_date: string | null;
  billing_cycle: number | null;
  period_start: string | null;
  period_end: string | null;
  total_amount: string;
  paid_amount: string;
  outstanding_amount: string;
  status: string;
  is_overdue: boolean;
};

export type StudentOutstanding = {
  student: StudentRef;
  summary: {
    total_outstanding: string;
    total_overdue: string;
    outstanding_invoice_count: number;
    reconciliation_required: boolean;
  };
  invoices: OutstandingInvoice[];
  pagination: Pagination;
};

export function getStudentOutstanding(studentId: string, page = 1, limit = 10) {
  return get<StudentOutstanding>(`/fee-payments/students/${studentId}/outstanding${qs({ page, limit })}`);
}

export type Payment = {
  id: string;
  receipt_no: string;
  student_id?: string;
  student: StudentRef;
  payment_date: string;
  payment_mode: PaymentMode;
  transaction_reference: string | null;
  amount: string;
  allocated_amount: string;
  unallocated_amount: string;
  status: string;
  remarks: string | null;
  created_at: string;
  allocations: {
    invoice_id: string;
    invoice_no: string;
    amount: string;
    invoice_total: string;
    billing_cycle?: number | null;
    period_start?: string | null;
    period_end?: string | null;
    academic_year?: { id: string; name: string };
  }[];
};

export type CollectPaymentInput = {
  student_id: string;
  idempotency_key: string; // new UUID per payment; a retry with the same key is not charged twice
  payment_date: string;
  amount: string;
  payment_mode: PaymentMode;
  transaction_reference?: string | null;
  remarks?: string | null;
  allocations: { invoice_id: string; amount: string }[];
};

export function collectPayment(input: CollectPaymentInput) {
  return post<{ replayed: boolean; payment: Payment }>(`/fee-payments/collect`, input);
}

// ---------- Receipts / payment history ----------

export type PaymentHistoryParams = {
  status?: string;
  student_id?: string;
  payment_mode?: PaymentMode;
  from_date?: string;
  to_date?: string;
  search?: string;
  page?: number;
  limit?: number;
};

export function getPaymentHistory(params: PaymentHistoryParams) {
  return get<{ summary: { total_collected: string; successful_payment_count: number }; payments: Payment[]; pagination: Pagination }>(
    `/payment-history${qs({ limit: 20, ...params })}`
  );
}

export function getCollectionSummary(params: PaymentHistoryParams) {
  return get<{ total_collected: string; payment_count: number; payment_modes: { payment_mode: PaymentMode; amount: string; payment_count: number }[] }>(
    `/payment-history/summary${qs(params)}`
  );
}

export type Receipt = Payment & { document_type: string; school: SchoolInfo; collected_by: string | null; generated_at: string };

export function getReceipt(paymentId: string) {
  return get<Receipt>(`/payment-history/${paymentId}/receipt`);
}

// ---------- Pending dues ----------

export type DueStatus = "all" | "overdue" | "upcoming" | "due_today" | "undated";

export type PendingDuesParams = {
  academic_year_id?: string;
  class_id?: string;
  section_id?: string;
  due_status?: DueStatus;
  search?: string;
  page?: number;
  limit?: number;
};

export type PendingInvoice = {
  reminded_today: boolean;
  invoice_id: string;
  invoice_no: string;
  student_id: string;
  admission_no: string;
  student_name: string;
  academic_year: string;
  class_id: string | null;
  class_name: string | null;
  section_id: string | null;
  section_name: string | null;
  due_date: string | null;
  total_amount: string;
  paid_amount: string;
  outstanding_amount: string;
  days_overdue: number;
  due_status: Exclude<DueStatus, "all">;
  payment_status: string;
};

export function getPendingDues(params: PendingDuesParams) {
  return get<{
    summary: {
      total_outstanding: string;
      total_overdue: string;
      total_upcoming: string;
      total_due_today: string;
      total_undated: string;
      outstanding_invoice_count: number;
      students_with_dues: number;
      overdue_student_count: number;
    };
    invoices: PendingInvoice[];
    pagination: Pagination;
  }>(`/pending-dues${qs({ limit: 20, ...params })}`);
}

export function getClassWiseDues(params: PendingDuesParams) {
  return get<{
    classes: { class_id: string | null; class_name: string | null; academic_year: string; total_outstanding: string; total_overdue: string; student_count: number; invoice_count: number }[];
  }>(`/pending-dues/class-wise${qs(params)}`);
}

export type ReminderChannel = "email" | "sms" | "whatsapp" | "in_app";

export function sendReminders(invoiceIds: string[], channel: ReminderChannel = "in_app") {
  return post<{ queued_count: number; sent_count: number; duplicate_count: number }>(`/pending-dues/reminders/bulk`, { invoice_ids: invoiceIds, channel });
}

// ---------- Finance reports ----------

export type FinanceSummary = {
  total_billed: string;
  total_collected: string;
  total_outstanding: string;
  total_overdue: string;
  total_discount: string;
  total_fine: string;
  invoice_count: number;
  paid_invoice_count: number;
  partial_invoice_count: number;
  unpaid_invoice_count: number;
  inconsistent_invoice_count: number;
  collection_efficiency: string;
  reconciliation_required: boolean;
};

export function getFinanceSummary(params: { academic_year_id?: string; class_id?: string } = {}) {
  return get<FinanceSummary>(`/finance-reports/summary${qs(params)}`);
}

export type ClassFinanceRow = {
  academic_year: string;
  class_id: string | null;
  class_name: string | null;
  total_billed: string;
  total_collected: string;
  total_outstanding: string;
  student_count: number;
  collection_efficiency: string;
};

export function getClassWiseFinance(params: { academic_year_id?: string; class_id?: string } = {}) {
  return get<{ classes: ClassFinanceRow[] }>(`/finance-reports/class-wise${qs(params)}`);
}

export type DateRange = { from_date: string; to_date: string };

export function getDailyCollection(range: DateRange) {
  return get<{ from_date: string; to_date: string; total_collected: string; records: { payment_date: string; total_collected: string; payment_count: number }[] }>(
    `/finance-reports/daily-collection${qs(range)}`
  );
}

export function getPaymentModeReport(range: DateRange) {
  return get<{ records: { payment_mode: PaymentMode; total_collected: string; payment_count: number }[] }>(
    `/finance-reports/payment-modes${qs(range)}`
  );
}

export function getCashFlowSummary(range: DateRange) {
  return get<{
    total_fee_collections: string;
    total_paid_expenses: string;
    total_salary_payments: string;
    // Bus fuel + bus expenses (Transport module; "0.00" when it is off)
    total_transport_expenses?: string;
    total_outflow: string;
    collections_less_expenses: string;
    collections_less_total_outflow: string;
    feature_access: Record<string, boolean>;
  }>(`/finance-reports/financial-summary${qs(range)}`);
}

export function getReconciliationIssues() {
  return get<{
    reconciliation_status: string;
    total_issues: number;
    summary: { issue_type: string; issue_count: number }[];
    issues: { issue_type: string; description?: string; invoice_no?: string; receipt_no?: string; student_name?: string; amount?: string }[];
  }>(`/finance-reports/reconciliation?limit=50`);
}

// ---------- Fee logs, monthly projection, bank reconciliation ----------

export type FeeLog = {
  time: string;
  user: string | null;
  action: string;
  detail: string;
  amount: string | null;
  reference: string | null;
};

export function getFeeLogs(params: DateRange & { search?: string }) {
  return get<{ logs: FeeLog[]; truncated: boolean }>(`/fee-logs${qs(params)}`);
}

export type ProjectionMonth = {
  month: string; // YYYY-MM
  billed: string;
  outstanding: string;
  overdue: string;
  bill_count: number;
  collected: string;
  payment_count: number;
};

export function getFeeProjection(academicYearId?: string) {
  return get<{
    academic_year: { id: string; name: string; start_date: string; end_date: string };
    months: ProjectionMonth[];
    totals: { billed: string; outstanding: string; overdue: string; collected: string };
  }>(`/fee-projection${qs({ academic_year_id: academicYearId })}`);
}

export type ReconciliationDay = {
  date: string;
  recorded_total: string;
  cash: string;
  non_cash: string;
  payment_count: number;
  bank_amount: string | null;
  difference: string | null;
  result: "matched" | "mismatch" | "not_entered";
  updated_by: string | null;
  updated_at: string | null;
};

export function getReconciliationDays(range: DateRange) {
  return get<{ summary: { days: number; matched: number; mismatch: number; not_entered: number }; records: ReconciliationDay[] }>(
    `/fee-reconciliations${qs(range)}`
  );
}

export function saveBankAmount(date: string, bankAmount: string) {
  return put<{ date: string; bank_amount: string }>(`/fee-reconciliations/${date}`, { bank_amount: bankAmount });
}

export function clearBankAmount(date: string) {
  return del<{ date: string }>(`/fee-reconciliations/${date}`);
}
