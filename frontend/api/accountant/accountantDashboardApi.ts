// src/services/accountantDashboardApi.ts
// Accountant dashboard data from GET /api/accountant/dashboard.
// The school is taken from the logged-in session on the server.

import { schoolAuthFetch } from "../../src/utils/schoolAuth";

import { API_BASE_URL } from "../../src/config/api";

export type FinanceFeature = "FEES" | "EXPENSE" | "PAYROLL" | "TRANSPORT";

export interface AccountantDashboardData {
  school: {
    id: string;
    name: string;
    school_code: string;
    logo_url: string | null;
    currency: string | null;
  };
  academic_year: {
    id: string;
    name: string;
    start_date: string;
    end_date: string;
  } | null;
  academic_year_scope: "selected_year" | "all_years";
  reporting_month: string;
  today: string;

  fee_overview: {
    total_billed: string;
    total_collected: string;
    total_outstanding: string;
    total_overdue: string;
    invoice_count: number;
    students_with_dues: number;
    overdue_student_count: number;
    inconsistent_count: number;
    collection_efficiency: string;
  };

  collections: {
    today_collection: string;
    today_payment_count: number;
    monthly_collection: string;
    monthly_payment_count: number;
  };

  expenses: {
    monthly_paid_expenses: string;
    approved_unpaid_amount: string;
    submitted_amount: string;
    pending_approval_count: number;
  };

  payroll: {
    monthly_payable: string;
    monthly_payroll_paid: string;
    monthly_payroll_outstanding: string;
    total_salary_outstanding: string;
    approved_staff_count: number;
    inconsistent_count: number;
    selected_month_run: {
      id: string;
      status: string;
      payroll_month: string;
      working_days: number;
    } | null;
    monthly_salary_payments: string;
  };

  financial_summary: {
    monthly_inflow: string;
    monthly_transport_outflow: string;
    monthly_outflow: string;
    collections_less_outflow: string;
  };

  charts?: {
    // Fee collections of the reporting month, one row per payment mode used
    payment_modes: {
      payment_mode: string;
      amount: string;
      payment_count: number;
    }[];
  };

  daily_collection: {
    date: string;
    collection: string;
    payment_count: number;
  }[];

  top_pending_students: {
    student_id: string;
    student_name: string;
    admission_no: string | null;
    class_name: string | null;
    outstanding_amount: string;
    earliest_due_date: string | null;
    is_overdue: boolean;
  }[];

  class_collection: {
    class_id: string | null;
    class_name: string | null;
    total_billed: string;
    total_collected: string;
    student_count: number;
  }[];

  recent_fee_payments: {
    id: string;
    receipt_no: string | null;
    student_name: string;
    amount: string;
    payment_date: string;
    payment_mode: string | null;
  }[];

  alerts: {
    pending_payroll_approvals: number;
    draft_payroll_count: number;
    queued_fee_reminders: number;
    missing_salary_structure_count: number;
    pending_expense_approvals: number;
    overdue_students: number;
    reconciliation_required: boolean;
  };

  // Missing or incomplete: the page treats those modules as disabled
  feature_access?: Partial<Record<FinanceFeature, boolean>>;

  generated_at: string;
}

export class DashboardApiError extends Error {
  public readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "DashboardApiError";
    this.status = status;
  }
}

export async function getAccountantDashboard(
  options: {
    recentLimit?: number;
    signal?: AbortSignal;
    // "admin" reads the same data through GET /api/admin/finance-dashboard
    as?: "accountant" | "admin";
  } = {}
): Promise<AccountantDashboardData> {
  const params = new URLSearchParams();
  if (options.recentLimit) {
    params.set("recent_limit", String(options.recentLimit));
  }
  const query = params.toString();
  const path = options.as === "admin" ? "admin/finance-dashboard" : "accountant/dashboard";

  const response = await schoolAuthFetch(
    `${API_BASE_URL}/${path}${query ? `?${query}` : ""}`,
    { cache: "no-store", signal: options.signal }
  );

  const body = await response.json().catch(() => null);

  if (!response.ok || body?.success !== true || !body.data) {
    throw new DashboardApiError(
      body?.message ||
        (response.status === 403
          ? "You do not have access to the finance dashboard."
          : "Could not load the dashboard."),
      response.status
    );
  }

  return body.data as AccountantDashboardData;
}
