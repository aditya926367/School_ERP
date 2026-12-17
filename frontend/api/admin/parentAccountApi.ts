// Admin > Parents: parent records, their children and their dashboard logins
import apiClient from "../common/apiClient";

type Response<T> = { data: T };
const BASE = "/admin/parents";

export type Relationship = "father" | "mother" | "guardian" | "other";

export const RELATIONSHIPS: { value: Relationship; label: string }[] = [
  { value: "father", label: "Father" },
  { value: "mother", label: "Mother" },
  { value: "guardian", label: "Guardian" },
  { value: "other", label: "Other" },
];

export type ParentChild = {
  is_primary: boolean;
  students: {
    id: string;
    admission_no: string;
    first_name: string;
    last_name: string | null;
    status: string;
    student_enrollments: {
      roll_no: string | null;
      classes: { id: string; name: string };
      sections: { id: string; name: string } | null;
    }[];
  };
};

export type Parent = {
  id: string;
  first_name: string;
  last_name: string | null;
  relationship: Relationship | null;
  phone: string;
  alternate_phone: string | null;
  email: string | null;
  occupation: string | null;
  address: string | null;
  created_at: string;
  users: { id: string; username: string; full_name: string; email: string; status: string } | null;
  student_guardians: ParentChild[];
};

export type ParentCredentials = { username: string; password: string; generated: true };

export type Pagination = { page: number; limit: number; total: number; totalPages: number };

export async function getParents(params: { search?: string; login?: "with" | "without"; page: number; limit: number }) {
  const query = new URLSearchParams({ page: String(params.page), limit: String(params.limit) });
  if (params.search?.trim()) query.set("search", params.search.trim());
  if (params.login) query.set("login", params.login);
  return (await apiClient.get<Response<{ parents: Parent[]; pagination: Pagination }>>(`${BASE}?${query}`)).data;
}

export type NewParentInput = {
  first_name: string;
  last_name: string | null;
  relationship: Relationship;
  phone: string;
  alternate_phone: string | null;
  email: string | null;
  occupation: string | null;
  address: string | null;
  student_ids: string[];
  create_login: boolean;
};

export async function createParentAccount(input: NewParentInput) {
  return (await apiClient.post<Response<{ parent: Parent; credentials: ParentCredentials | null }>>(`${BASE}/accounts`, input)).data;
}

export async function createParentLogin(parentId: string, email: string | null) {
  return (await apiClient.post<Response<{ parent: Parent; credentials: ParentCredentials }>>(`${BASE}/${parentId}/login`, { email })).data;
}

export async function resetParentPassword(parentId: string) {
  return (await apiClient.post<Response<{ credentials: ParentCredentials }>>(`${BASE}/${parentId}/reset-password`, {})).data.credentials;
}

export async function setParentLoginStatus(parentId: string, status: "active" | "inactive") {
  return (await apiClient.patch<Response<Parent>>(`${BASE}/${parentId}/login-status`, { status })).data;
}

export async function linkParentChildren(parentId: string, studentIds: string[]) {
  return (await apiClient.post<Response<Parent>>(`${BASE}/${parentId}/children`, { student_ids: studentIds })).data;
}

export async function unlinkParentChild(parentId: string, studentId: string) {
  return (await apiClient.delete<Response<Parent>>(`${BASE}/${parentId}/children/${studentId}`)).data;
}

// Student search for choosing children
export type StudentOption = {
  id: string;
  admission_no: string;
  first_name: string;
  last_name: string;
  status: string;
  enrollment: { class_name: string; section_name: string | null } | null;
};

export async function searchStudents(search: string) {
  const query = new URLSearchParams({ limit: "10" });
  if (search.trim()) query.set("search", search.trim());
  return (await apiClient.get<Response<{ students: StudentOption[] }>>(`/admin/student-records?${query}`)).data.students;
}

export const parentName = (p: { first_name: string; last_name: string | null }) => `${p.first_name} ${p.last_name ?? ""}`.trim();

export function childLabel(child: ParentChild["students"]) {
  const enrollment = child.student_enrollments[0];
  const cls = enrollment ? ` · Class ${enrollment.classes.name}${enrollment.sections ? `-${enrollment.sections.name}` : ""}` : "";
  return `${`${child.first_name} ${child.last_name ?? ""}`.trim()} (${child.admission_no})${cls}`;
}
