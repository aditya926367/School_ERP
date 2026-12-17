// api/studentApi.ts
// Admin > Students backend calls (/api/admin/student-records).
// Saved in: students, student_enrollments (class/section/roll for the current year),
//           parents_guardians + student_guardians (father / mother).

import apiClient from "../common/apiClient";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

export type StudentGender = "male" | "female" | "other";
export type StudentRecordStatus = "active" | "inactive" | "transferred" | "graduated";

export type ParentRecord = {
  id: string;
  name: string;
  phone: string;
  occupation: string | null;
  email: string | null;
  is_primary: boolean;
};

export type StudentRecord = {
  id: string;
  admission_no: string;
  first_name: string;
  last_name: string;
  gender: StudentGender | null;
  date_of_birth: string | null;
  blood_group: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  admission_date: string | null;
  previous_result: string | null;
  previous_percentage: number | null;
  status: StudentRecordStatus;
  enrollment: {
    id: string;
    academic_year_id: string;
    academic_year_name: string;
    class_id: string;
    class_name: string;
    section_id: string | null;
    section_name: string | null;
    roll_no: string | null;
    status: string;
  } | null;
  father: ParentRecord | null;
  mother: ParentRecord | null;
  guardian_email: string | null;
  // Login account (username = first name, password = admission no.); null = no login yet
  login: {
    username: string;
    status: string; // "active" | "inactive"
    last_login_at: string | null;
  } | null;
};

// Shown to the admin to hand over: first-name username, admission-no. password
export type StudentCredentials = { username: string; password: string };

export type StudentRecordDetail = StudentRecord & {
  attendance: {
    academic_year: string | null;
    total_days: number;
    present_days: number;
    absent_days: number;
    percentage: number | null;
  };
  fees: {
    academic_year: string | null;
    total: number;
    paid: number;
    pending: number;
  };
  documents: { id: string; title: string | null; doc_type: string | null; created_at: string }[];
};

export type ParentInput = { name: string; phone: string | null; occupation: string | null };

export type StudentRecordInput = {
  first_name: string;
  last_name: string | null;
  admission_no: string | null;
  gender: StudentGender;
  date_of_birth: string | null;
  blood_group: string | null;
  admission_date: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  previous_result: string | null;
  previous_percentage: number | null;
  status: "active" | "inactive";
  class_id: string;
  section_id: string;
  roll_no: string | null;
  father: ParentInput | null;
  mother: ParentInput | null;
  guardian_email: string | null;
};

export type Option<T extends string = string> = { value: T; label: string };

export type StudentFormOptions = {
  current_academic_year: { id: string; name: string; start_date: string; end_date: string } | null;
  classes: {
    id: string;
    name: string;
    sections: { id: string; name: string; capacity: number | null; student_count: number; next_roll_no: string }[];
  }[];
  next_admission_no: string;
  genders: Option<StudentGender>[];
  statuses: Option<"active" | "inactive">[];
  blood_groups: string[];
};

export type StudentFilters = {
  search?: string;
  class_id?: string;
  section_id?: string;
  gender?: StudentGender;
  status?: StudentRecordStatus;
  page?: number;
  limit?: number;
};

export type StudentListResult = {
  students: StudentRecord[];
  stats: { total: number; active: number; male: number; female: number };
  pagination: { page: number; limit: number; total: number; totalPages: number };
};

function toQuery(filters: StudentFilters): string {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== "") params.set(key, String(value));
  });
  const query = params.toString();
  return query ? `?${query}` : "";
}

const BASE = "/admin/student-records";

export async function getStudentRecords(filters: StudentFilters = {}) {
  const res = await apiClient.get<ApiResponse<StudentListResult>>(`${BASE}${toQuery(filters)}`);
  return res.data;
}

// All students matching the filters (for Export CSV)
export async function getAllStudentRecords(filters: StudentFilters = {}) {
  const all: StudentRecord[] = [];
  let page = 1;
  let totalPages: number;

  do {
    const data = await getStudentRecords({ ...filters, page, limit: 100 });
    all.push(...data.students);
    totalPages = data.pagination.totalPages;
    page += 1;
  } while (page <= totalPages);

  return all;
}

export async function getStudentRecord(id: string) {
  const res = await apiClient.get<ApiResponse<StudentRecordDetail>>(`${BASE}/${id}`);
  return res.data;
}

// Also creates the student's login; the response carries its username and password
export async function createStudentRecord(input: StudentRecordInput) {
  const res = await apiClient.post<
    ApiResponse<StudentRecord & { credentials: StudentCredentials }>
  >(BASE, input);
  return res.data;
}

// Creates the login (old students without one) or resets it: username back to the
// first name, password back to the admission no. The student's open sessions end.
export async function issueStudentLogin(id: string) {
  const res = await apiClient.post<
    ApiResponse<{ credentials: StudentCredentials; created: boolean }>
  >(`${BASE}/${id}/login`, {});
  return res.data;
}

export async function updateStudentRecord(id: string, input: Partial<StudentRecordInput>) {
  const res = await apiClient.patch<ApiResponse<StudentRecord>>(`${BASE}/${id}`, input);
  return res.data;
}

export async function getStudentFormOptions() {
  const res = await apiClient.get<ApiResponse<StudentFormOptions>>(`${BASE}/form-options`);
  return res.data;
}

export async function addClass(name: string) {
  const res = await apiClient.post<ApiResponse<{ id: string; name: string }>>(
    `${BASE}/form-options/class`,
    { name }
  );
  return res.data;
}

export async function addSection(classId: string, name: string, capacity: number | null) {
  const res = await apiClient.post<ApiResponse<{ id: string; name: string; capacity: number | null }>>(
    `${BASE}/form-options/section`,
    { class_id: classId, name, capacity }
  );
  return res.data;
}

export async function addAcademicYear(name: string, startDate: string, endDate: string) {
  const res = await apiClient.post<ApiResponse<{ id: string; name: string; is_current: boolean }>>(
    `${BASE}/form-options/academic-year`,
    { name, start_date: startDate, end_date: endDate }
  );
  return res.data;
}
