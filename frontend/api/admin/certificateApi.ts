// api/certificateApi.ts
// Admin > Certificates (/api/admin/certificates).
// Templates hold the wording with {{placeholders}}; issuing fills them for one student and
// creates a draft; locking makes it final (it cannot be unlocked); revoking cancels it.

import apiClient from "../common/apiClient";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

export type CertificateType = "bonafide" | "character" | "transfer" | "participation" | "achievement" | "custom";
export type CertificateStatus = "draft" | "issued" | "revoked";

export const CERTIFICATE_TYPES: { value: CertificateType; label: string }[] = [
  { value: "bonafide", label: "Bonafide" },
  { value: "character", label: "Character" },
  { value: "transfer", label: "Transfer" },
  { value: "participation", label: "Participation" },
  { value: "achievement", label: "Achievement" },
  { value: "custom", label: "Custom" },
];

// Placeholders the backend fills in when a certificate is issued
export const CERTIFICATE_PLACEHOLDERS = [
  "student_name",
  "admission_no",
  "date_of_birth",
  "class_name",
  "section_name",
  "academic_year",
  "school_name",
  "school_code",
  "school_address",
  "certificate_no",
  "issue_date",
] as const;

export type CertificateTemplate = {
  id: string;
  code: string;
  title: string;
  certificate_type: CertificateType | string;
  body_template: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type IssuedCertificate = {
  id: string;
  template_id: string;
  student_id: string;
  academic_year_id: string | null;
  certificate_no: string;
  issue_date: string;
  is_locked: boolean;
  remarks: string | null;
  rendered_body: string | null;
  created_at: string;
  locked_at: string | null;
  revoked_at: string | null;
  revocation_reason: string | null;
  display_title: string;
  display_type: CertificateType | string;
  student_name: string;
  admission_no: string;
  issued_by_name: string | null;
  status: CertificateStatus;
};

type Pagination = { page: number; limit: number; total: number; totalPages: number };

export type CertificateList = {
  records: IssuedCertificate[];
  summary: { total: number; draft_count: number; issued_count: number; revoked_count: number };
  pagination: Pagination;
};

function toQuery(params: Record<string, unknown>): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== "") search.set(key, String(value));
  });
  const query = search.toString();
  return query ? `?${query}` : "";
}

const BASE = "/admin/certificates";

// ---------- Templates ----------

export async function getCertificateTemplates(
  filters: { certificate_type?: CertificateType; active_only?: boolean; search?: string; page?: number; limit?: number } = {}
) {
  const res = await apiClient.get<ApiResponse<{ records: CertificateTemplate[]; pagination: Pagination }>>(
    `${BASE}/templates${toQuery({ limit: 100, ...filters })}`
  );
  return res.data;
}

export async function createCertificateTemplate(input: {
  code: string;
  certificate_type: CertificateType;
  title: string;
  body_template: string;
}) {
  const res = await apiClient.post<ApiResponse<CertificateTemplate>>(`${BASE}/templates`, input);
  return res.data;
}

export async function updateCertificateTemplate(id: string, input: { title?: string; body_template?: string }) {
  const res = await apiClient.patch<ApiResponse<CertificateTemplate>>(`${BASE}/templates/${id}`, input);
  return res.data;
}

export async function setCertificateTemplateActive(id: string, isActive: boolean) {
  const res = await apiClient.patch<ApiResponse<CertificateTemplate>>(`${BASE}/templates/${id}/status`, { is_active: isActive });
  return res.data;
}

// ---------- Issued certificates ----------

export async function getCertificates(
  filters: {
    student_id?: string;
    academic_year_id?: string;
    certificate_type?: CertificateType;
    status?: CertificateStatus;
    search?: string;
    page?: number;
    limit?: number;
  } = {}
) {
  const res = await apiClient.get<ApiResponse<CertificateList>>(`${BASE}${toQuery(filters)}`);
  return res.data;
}

export async function getCertificate(id: string) {
  const res = await apiClient.get<ApiResponse<IssuedCertificate>>(`${BASE}/${id}`);
  return res.data;
}

// Creates a draft certificate with the template filled in for the student
export async function issueCertificate(input: {
  template_id: string;
  student_id: string;
  academic_year_id: string;
  remarks?: string | null;
}) {
  const res = await apiClient.post<ApiResponse<IssuedCertificate>>(`${BASE}/issue`, input);
  return res.data;
}

export async function updateCertificateRemarks(id: string, remarks: string | null) {
  const res = await apiClient.patch<ApiResponse<IssuedCertificate>>(`${BASE}/${id}`, { remarks });
  return res.data;
}

export async function lockCertificate(id: string) {
  const res = await apiClient.patch<ApiResponse<IssuedCertificate>>(`${BASE}/${id}/lock`, {});
  return res.data;
}

export async function revokeCertificate(id: string, reason: string) {
  const res = await apiClient.patch<ApiResponse<IssuedCertificate>>(`${BASE}/${id}/revoke`, { reason });
  return res.data;
}
