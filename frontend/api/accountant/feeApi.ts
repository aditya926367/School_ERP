// api/feeApi.ts
// Accountant fee setup: fee heads and fee structures (/api/accountant/...).
// Tables: fee_heads, fee_structures, fee_structure_items.
// Admin users can call these too (the /accountant routes allow admin + accountant).

import apiClient from "../common/apiClient";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

export type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

const BASE = "/accountant";

// ---------- Dropdown data ----------

export type FeeOptionYear = {
  id: string;
  name: string;
  start_date: string; // YYYY-MM-DD
  end_date: string;
  is_current: boolean;
  status: string; // planned | active | completed
};

export type FeeOptionClass = {
  id: string;
  name: string;
  sections: { id: string; name: string }[];
};

export type FeeOptions = {
  academic_years: FeeOptionYear[];
  classes: FeeOptionClass[];
};

export async function getFeeOptions() {
  const res = await apiClient.get<ApiResponse<FeeOptions>>(`${BASE}/fee-options`);
  return res.data;
}

// ---------- Fee heads (Tuition, Transport, Exam...) ----------

export type FeeStatus = "active" | "inactive";

export type FeeHead = {
  id: string;
  name: string;
  code: string;
  description: string | null;
  is_optional: boolean;
  status: FeeStatus;
};

export type FeeHeadInput = {
  name: string;
  code: string; // letters, digits, - and _; saved in capitals
  description?: string | null;
  is_optional?: boolean;
};

export async function getFeeHeads(params: { status?: FeeStatus; search?: string } = {}) {
  const query = new URLSearchParams({ limit: "100" });
  if (params.status) query.set("status", params.status);
  if (params.search) query.set("search", params.search);
  const res = await apiClient.get<ApiResponse<{ fee_heads: FeeHead[]; pagination: Pagination }>>(
    `${BASE}/fee-heads?${query}`
  );
  return res.data;
}

export async function createFeeHead(input: FeeHeadInput) {
  const res = await apiClient.post<ApiResponse<FeeHead>>(`${BASE}/fee-heads`, input);
  return res.data;
}

export async function updateFeeHead(id: string, input: Partial<Omit<FeeHeadInput, "code">>) {
  const res = await apiClient.patch<ApiResponse<FeeHead>>(`${BASE}/fee-heads/${id}`, input);
  return res.data;
}

export async function setFeeHeadStatus(id: string, status: FeeStatus) {
  const res = await apiClient.patch<ApiResponse<FeeHead>>(`${BASE}/fee-heads/${id}/status`, { status });
  return res.data;
}

// ---------- Fee structures (one per class + academic year + name) ----------

export type FeeFrequency = "monthly" | "quarterly" | "half_yearly" | "yearly" | "one_time";

export const FREQUENCY_LABEL: Record<FeeFrequency, string> = {
  monthly: "Monthly",
  quarterly: "Quarterly",
  half_yearly: "Half-yearly",
  yearly: "Yearly",
  one_time: "One time",
};

export type FeeStructureItem = {
  id: string;
  fee_head_id: string;
  amount: string; // decimal as text, e.g. "1500.00"
  fee_heads: {
    id: string;
    name: string;
    code: string;
    is_optional: boolean;
    status: FeeStatus;
  };
};

export type FeeStructure = {
  id: string;
  academic_year_id: string;
  class_id: string;
  name: string;
  description: string | null;
  frequency: FeeFrequency;
  due_day: number | null;
  status: FeeStatus;
  created_at: string;
  updated_at: string;
  academic_years: { id: string; name: string };
  classes: { id: string; name: string };
  fee_structure_items: FeeStructureItem[];
  total_amount: string;
  mandatory_amount: string;
  optional_amount: string;
};

export type FeeStructureInput = {
  academic_year_id: string;
  class_id: string;
  name: string;
  description?: string | null;
  frequency: FeeFrequency;
  due_day?: number | null;
  items: { fee_head_id: string; amount: number }[];
};

export async function getFeeStructures(
  params: {
    academic_year_id?: string;
    class_id?: string;
    status?: FeeStatus;
    search?: string;
    page?: number;
    limit?: number;
  } = {}
) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") query.set(key, String(value));
  }
  const res = await apiClient.get<
    ApiResponse<{ fee_structures: FeeStructure[]; pagination: Pagination }>
  >(`${BASE}/fee-structures?${query}`);
  return res.data;
}

export async function createFeeStructure(input: FeeStructureInput) {
  const res = await apiClient.post<ApiResponse<FeeStructure>>(`${BASE}/fee-structures`, input);
  return res.data;
}

// One structure per class + year: more fee heads are added into it.
// Compulsory heads also reach students already assigned to it.
export async function addFeeStructureItems(id: string, items: { fee_head_id: string; amount: number }[]) {
  const res = await apiClient.post<ApiResponse<FeeStructure>>(`${BASE}/fee-structures/${id}/items`, { items });
  return res.data;
}

// Only name and description can change; amounts are fixed once created
export async function updateFeeStructure(
  id: string,
  input: { name?: string; description?: string | null }
) {
  const res = await apiClient.patch<ApiResponse<FeeStructure>>(`${BASE}/fee-structures/${id}`, input);
  return res.data;
}

export async function setFeeStructureStatus(id: string, status: FeeStatus) {
  const res = await apiClient.patch<ApiResponse<FeeStructure>>(
    `${BASE}/fee-structures/${id}/status`,
    { status }
  );
  return res.data;
}

// ---------- Amount changes with admin approval ----------
// Accountant: send a request -> admin approves -> change the amounts once (within 7 days).
// Admin: changes amounts directly and approves / rejects requests.

export type EditRequestStatus = "pending" | "approved" | "rejected" | "cancelled" | "used" | "expired";

type PersonRef = { id: string; full_name: string; username: string } | null;
type AmountLine = { fee_head_id: string; fee_head: string; amount: string };

export type FeeEditRequest = {
  id: string;
  fee_structure: {
    id: string;
    name: string;
    status: FeeStatus;
    classes: { id: string; name: string };
    academic_years: { id: string; name: string };
  };
  reason: string;
  status: EditRequestStatus;
  requested_by: PersonRef;
  requested_at: string;
  decided_by: PersonRef;
  decided_at: string | null;
  decision_note: string | null;
  expires_at: string | null;
  used_at: string | null;
  old_amounts: AmountLine[] | null;
  new_amounts: AmountLine[] | null;
};

export async function getFeeEditRequests(params: { status?: EditRequestStatus; fee_structure_id?: string } = {}) {
  const query = new URLSearchParams({ limit: "100" });
  if (params.status) query.set("status", params.status);
  if (params.fee_structure_id) query.set("fee_structure_id", params.fee_structure_id);
  const res = await apiClient.get<ApiResponse<FeeEditRequest[]>>(`${BASE}/fee-edit-requests?${query}`);
  return res.data;
}

export type EditRequestCounts = { received: number; pending: number; approved: number; rejected: number; cancelled: number };

// Requests received today / this month (India time), by what happened to them
export async function getFeeEditRequestSummary() {
  const res = await apiClient.get<ApiResponse<{ today: EditRequestCounts; month: EditRequestCounts }>>(
    `${BASE}/fee-edit-requests/summary`
  );
  return res.data;
}

// Fired after a request is approved / rejected elsewhere (e.g. the header bell)
export const FEE_REQUESTS_CHANGED = "fee-edit-requests-changed";

// Accountant: ask the admin for permission to change the amounts
export async function requestFeeAmountChange(structureId: string, reason: string) {
  const res = await apiClient.post<ApiResponse<FeeEditRequest>>(
    `${BASE}/fee-structures/${structureId}/edit-requests`,
    { reason }
  );
  return res.data;
}

export async function cancelFeeEditRequest(requestId: string) {
  const res = await apiClient.patch<ApiResponse<FeeEditRequest>>(`${BASE}/fee-edit-requests/${requestId}/cancel`, {});
  return res.data;
}

// Admin only
export async function decideFeeEditRequest(requestId: string, decision: "approve" | "reject", note?: string) {
  const res = await apiClient.patch<ApiResponse<FeeEditRequest>>(
    `/admin/fee-edit-requests/${requestId}/decision`,
    { decision, note: note?.trim() || null }
  );
  return res.data;
}

// Admin directly; accountant only with an approved request (which this uses up)
export async function updateFeeStructureAmounts(structureId: string, items: { fee_head_id: string; amount: number }[]) {
  const res = await apiClient.patch<
    ApiResponse<{ fee_structure_id: string; request_id: string | null; total_amount: string }>
  >(`${BASE}/fee-structures/${structureId}/amounts`, { items });
  return res.data;
}
