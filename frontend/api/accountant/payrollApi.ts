import apiClient from "../common/apiClient";
import type { PaymentMode } from "./accountantApi";
import type { Pagination } from "./feeApi";

type Response<T> = { data: T };
const base = "/accountant";

export async function getFinanceUser() {
  return (await apiClient.get<Response<{ roles: string[] }>>("/auth/me")).data;
}

export type PayrollStaff = {
  id: string;
  staff_code: string;
  name: string;
  designation: string | null;
  current_salary: {
    id: string; effective_from: string; gross_salary: string; total_deductions: string; net_salary: string;
  } | null;
};

export const SALARY_COMPONENTS = {
  basic_salary: "Basic salary", hra: "HRA", transport_allowance: "Transport allowance",
  medical_allowance: "Medical allowance", other_allowance: "Other allowance", pf_deduction: "PF",
  esi_deduction: "ESI", tds_deduction: "TDS", professional_tax: "Professional tax", other_deduction: "Other deduction",
};

export type SalaryComponent = keyof typeof SALARY_COMPONENTS;

export async function getPayrollStaff() {
  return (await apiClient.get<Response<PayrollStaff[]>>(`${base}/payroll-staff`)).data;
}

export async function getSalaryStructure(id: string) {
  return (await apiClient.get<Response<Record<SalaryComponent, string>>>(`${base}/salary-structures/${id}`)).data;
}

export function createSalaryStructure(input: Partial<Record<SalaryComponent, string>> & { staff_id: string; effective_from: string }) {
  return apiClient.post("/admin/salary-structures", input);
}

export type PayrollRun = {
  id: string;
  payroll_month: string;
  working_days: number;
  status: "draft" | "submitted" | "approved" | "cancelled";
  staff_count: number;
  net_payable: string;
};

export type PayrollItem = {
  designation: string | null;
  staff_type: string;
  basic: string;
  allowances: string;
  deductions: string;
  id: string;
  staff_name: string;
  staff_code: string;
  attendance_reviewed: boolean;
  present_days: string;
  unpaid_days: string;
  additional_earnings: string;
  additional_deductions: string;
  remarks: string | null;
  net_pay: string;
};

export async function getPayrollRuns(month: string) {
  return (await apiClient.get<Response<{ payrolls: PayrollRun[] }>>(`${base}/payroll?payroll_month=${month}-01`)).data.payrolls;
}

export async function getPayrollItems(id: string, page: number, limit: number) {
  return (await apiClient.get<Response<{ items: PayrollItem[]; pagination: Pagination }>>(
    `${base}/payroll/${id}/items?page=${page}&limit=${limit}`,
  )).data;
}

export function generatePayroll(month: string, days: number) {
  return apiClient.post(`${base}/payroll/generate`, { payroll_month: month + "-01", working_days: days });
}

export function updatePayrollItem(runId: string, itemId: string, input: {
  unpaid_days: number; additional_earnings: string; additional_deductions: string; attendance_reviewed: true; remarks: string;
}) {
  return apiClient.patch(`${base}/payroll/${runId}/items/${itemId}`, input);
}

export function submitPayroll(id: string) {
  return apiClient.patch(`${base}/payroll/${id}/submit`, {});
}

export function approvePayroll(id: string) {
  return apiClient.patch(`/admin/payroll/${id}/approve`, {});
}

export type PendingSalary = {
  payroll_item_id: string; payroll_month: string; staff_name: string; staff_code: string;
  net_pay: string; paid_amount: string; outstanding_amount: string;
};

export type SalaryPayment = {
  id: string; payment_no: string; payment_date: string; staff_name: string;
  payment_mode: PaymentMode; amount: string;
};

export async function getPendingSalaries(page: number, limit: number) {
  return (await apiClient.get<Response<{ salaries: PendingSalary[]; pagination: Pagination }>>(
    `${base}/salary-payments/pending?page=${page}&limit=${limit}`,
  )).data;
}

export async function getSalaryPayments(page: number, limit: number) {
  return (await apiClient.get<Response<{ payments: SalaryPayment[]; pagination: Pagination; summary: { total_paid: string } }>>(
    `${base}/salary-payments?page=${page}&limit=${limit}`,
  )).data;
}

export function recordSalaryPayment(input: {
  payroll_item_id: string; payment_date: string; idempotency_key: string;
  amount: string; payment_mode: PaymentMode; transaction_reference: string | null;
}) {
  return apiClient.post(`${base}/salary-payments`, input);
}

export type Payslip = {
  id: string; payslip_no: string; payroll_month: string; staff_name: string; staff_code: string;
  designation: string | null; salary: { gross_pay: string; total_deductions: string; net_pay: string };
  payment: { paid_amount: string; outstanding_amount: string; payment_status: string };
};

export type PayslipDocument = Payslip & {
  school: { name: string; address: string | null };
  earnings_breakdown: { name: string; amount: string }[];
  deduction_breakdown: { name: string; amount: string }[];
};

export async function getPayslips(month: string, search: string, page: number, limit: number) {
  const query = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (month) query.set("payroll_month", month + "-01");
  if (search.trim()) query.set("search", search.trim());
  return (await apiClient.get<Response<{ payslips: Payslip[]; pagination: Pagination }>>(`${base}/payslips?${query}`)).data;
}

export async function getPayslip(id: string) {
  return (await apiClient.get<Response<PayslipDocument>>(`${base}/payslips/${id}`)).data;
}
