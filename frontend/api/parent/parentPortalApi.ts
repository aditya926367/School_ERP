// api/parentPortalApi.ts
// Parent portal: typed calls to the existing /api/parent/* endpoints.
// The backend identifies the parent from the login session and checks, on
// every request, that the child belongs to this parent (same school, active
// parent login, linked guardian). The child id sent from the browser is
// only a choice; it never grants access by itself.
// Timetable calls live in timetableApi.ts and messages in messageApi.ts.

import apiClient from "../common/apiClient";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

export type Pagination = { page: number; limit: number; total: number; totalPages: number };

// Money comes from the API as decimal strings ("2500.00"); keep it as text
// and only format it for display.
export type Money = string;

const q = (params: Record<string, string | number | undefined | null>) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
};

const id = (value: string) => encodeURIComponent(value);

// ---------- Calendar (school today + current academic year) ----------

export type ParentCalendar = {
  school_today: string; // YYYY-MM-DD in the school's timezone
  school_timezone: string;
  academic_year: { id: string; name: string; start_date: string; end_date: string; status: string } | null;
};

export async function getParentCalendar(signal?: AbortSignal) {
  const res = await apiClient.get<ApiResponse<ParentCalendar>>("/parent/calendar", { signal });
  return res.data;
}

// ---------- Profile ----------

export type ParentProfile = {
  id: string;
  first_name: string;
  last_name: string | null;
  relationship: string | null;
  phone: string | null;
  alternate_phone: string | null;
  email: string | null;
  occupation: string | null;
  address: string | null;
  users: { id: string; username: string; full_name: string; email: string | null; status: string } | null;
  student_guardians: ApiChildLink[];
};

export async function getParentProfile(signal?: AbortSignal) {
  const res = await apiClient.get<ApiResponse<ParentProfile>>("/parent/profile", { signal });
  return res.data;
}

// ---------- Children ----------

type ApiChildLink = {
  is_primary: boolean;
  students: {
    id: string;
    admission_no: string | null;
    first_name: string;
    last_name: string | null;
    status: string;
    photo_file_id: string | null;
    student_enrollments: {
      id: string;
      roll_no: string | null;
      academic_years: { id: string; name: string } | null;
      classes: { id: string; name: string } | null;
      sections: { id: string; name: string } | null;
    }[];
  };
};

export type ParentChildSummary = {
  id: string;
  name: string;
  first_name: string;
  admission_no: string | null;
  status: string;
  is_primary: boolean;
  // Active enrollment in the current academic year (null = not enrolled)
  enrollment: {
    academic_year_id: string | null;
    academic_year_name: string | null;
    class_name: string | null;
    section_name: string | null;
    roll_no: string | null;
  } | null;
};

export function toChildSummary({ is_primary, students: s }: ApiChildLink): ParentChildSummary {
  const e = s.student_enrollments[0];
  return {
    id: s.id,
    name: `${s.first_name} ${s.last_name ?? ""}`.trim(),
    first_name: s.first_name,
    admission_no: s.admission_no,
    status: s.status,
    is_primary,
    enrollment: e
      ? {
          academic_year_id: e.academic_years?.id ?? null,
          academic_year_name: e.academic_years?.name ?? null,
          class_name: e.classes?.name ?? null,
          section_name: e.sections?.name ?? null,
          roll_no: e.roll_no,
        }
      : null,
  };
}

// Primary child first, then by name (stable order for every page)
export async function getParentChildren(signal?: AbortSignal): Promise<ParentChildSummary[]> {
  const res = await apiClient.get<ApiResponse<ApiChildLink[]>>("/parent/children", { signal });
  return res.data
    .map(toChildSummary)
    .sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.name.localeCompare(b.name));
}

export async function getParentChild(studentId: string, signal?: AbortSignal) {
  const res = await apiClient.get<ApiResponse<ApiChildLink>>(`/parent/children/${id(studentId)}`, { signal });
  return toChildSummary(res.data);
}

// ---------- Dashboard ----------

export type DashboardChild = {
  id: string;
  admission_no: string | null;
  full_name: string;
  class_name: string | null;
  section_name: string | null;
  roll_no: string | null;
  is_primary: boolean;
};

export type DashboardPeriod = {
  id: string;
  period_no: number;
  period_type: string;
  title: string | null;
  start_time: string | null;
  end_time: string | null;
  room_no: string | null;
  subject_name: string | null;
  teacher_name: string | null;
};

export type ChildDashboard = {
  student: { id: string; admission_no: string | null; full_name: string; status: string };
  enrollment: {
    class_name: string | null;
    section_name: string | null;
    roll_no: string | null;
    class_teacher_name: string | null;
  } | null;
  academic_year: { id: string; name: string } | null;
  setup_required: boolean;
  attendance: {
    recorded_days: number;
    present_days: number;
    absent_days: number;
    late_days: number;
    leave_days: number;
    attendance_percentage: number | null;
    minimum_required_percentage: number | null;
  } | null;
  homework: {
    summary: {
      total_homework: number;
      pending_homework: number;
      submitted_homework: number;
      evaluated_homework: number;
      overdue_homework: number;
    };
  } | null;
  finance: {
    summary: {
      total_invoices: number;
      total_billed: Money;
      total_paid: Money;
      total_outstanding: Money;
      overdue_amount: Money;
      pending_invoices: number;
    };
  } | null;
  today_timetable: DashboardPeriod[] | null;
  upcoming_exams: { exam_id?: string; exam_name?: string; subject_name?: string; exam_date?: string | null }[] | null;
  recent_results: {
    exam_id: string;
    exam_name: string;
    subject_count: number;
    maximum_marks: Money | null;
    obtained_marks: Money | null;
    percentage: number | null;
    result_status: string | null;
  }[] | null;
  recent_awards: { id: string; title: string; category: string | null; award_date: string | null }[] | null;
  recent_certificates: { id: string; certificate_no: string; certificate_title: string; issue_date: string | null }[] | null;
};

export type ParentDashboard = {
  school: { id: string; name: string; school_code: string };
  parent: { id: string; full_name: string; relationship: string | null };
  academic_year: { id: string; name: string; start_date: string; end_date: string } | null;
  setup_required: boolean;
  summary: {
    total_children: number;
    children_with_enrollment: number;
    unread_messages: number;
    unread_notifications: number;
  };
  children: DashboardChild[];
  selected_child_id: string | null;
  child_dashboard: ChildDashboard | null;
  family_finance: {
    total_billed: Money;
    total_paid: Money;
    total_outstanding: Money;
    pending_invoices: number;
  } | null;
  communication: {
    recent_announcements: { id: string; title: string; content: string; priority: string; published_at: string | null }[];
    recent_notices: { id: string; reference_no: string | null; title: string; notice_type: string; priority: string; published_at: string | null }[];
  } | null;
  feature_access: Record<string, boolean>;
};

export async function getParentDashboard(studentId?: string, signal?: AbortSignal) {
  const res = await apiClient.get<ApiResponse<ParentDashboard>>(`/parent/dashboard${q({ student_id: studentId })}`, { signal });
  return res.data;
}

// ---------- Attendance ----------

export type AttendanceStatus = "present" | "absent" | "late" | "leave";

export type ChildAttendance = {
  student: { id: string; first_name: string; last_name: string | null; admission_no: string | null };
  summary: {
    total_marked_days: number;
    present: number;
    absent: number;
    late: number;
    leave: number;
    attendance_percentage: number | null;
  };
  records: { id: string; attendance_date: string; status: AttendanceStatus | string }[];
};

export async function getChildAttendance(
  studentId: string,
  params: { academic_year_id: string; from_date: string; to_date: string },
  signal?: AbortSignal
) {
  const res = await apiClient.get<ApiResponse<ChildAttendance>>(`/parent/attendance/children/${id(studentId)}${q(params)}`, { signal });
  return res.data;
}

// ---------- Homework ----------

export type ChildHomework = {
  id: string;
  title: string;
  instructions: string | null;
  assigned_date: string;
  due_date: string;
  attachment_url: string | null;
  status: string; // published | closed (drafts are never returned)
  max_marks: string | null;
  subjects: { id: string; name: string; code: string | null } | null;
  staff: { id: string; first_name: string; last_name: string | null } | null;
  homework_documents: { id: string }[];
  submission_status: string; // pending | submitted | evaluated | ...
  submission: {
    submitted_at: string | null;
    marks: string | null;
    feedback: string | null;
    status: string;
    homework_submission_documents: { id: string }[];
  } | null;
};

export async function getChildHomework(studentId: string, academicYearId: string, signal?: AbortSignal) {
  const res = await apiClient.get<ApiResponse<ChildHomework[]>>(`/parent/homework/children/${id(studentId)}${q({ academic_year_id: academicYearId })}`, { signal });
  return res.data;
}

// ---------- Exams and results ----------

export type ChildExamSubject = {
  id: string;
  exam_date: string | null;
  start_time: string | null;
  end_time: string | null;
  room_no: string | null;
  max_marks: string | null;
  subjects: { id: string; name: string } | null;
  exams: { id: string; name: string; status: string } | null;
};

export async function getChildExamSchedule(studentId: string, signal?: AbortSignal) {
  const res = await apiClient.get<ApiResponse<ChildExamSubject[]>>(`/parent/exams/children/${id(studentId)}`, { signal });
  return res.data;
}

export type PublishedExam = {
  id: string;
  name: string;
  status: string;
  published_at: string | null;
  start_date: string | null;
  end_date: string | null;
};

export async function getChildResults(studentId: string, academicYearId: string, signal?: AbortSignal) {
  const res = await apiClient.get<ApiResponse<PublishedExam[]>>(`/parent/results/children/${id(studentId)}${q({ academic_year_id: academicYearId })}`, { signal });
  return res.data;
}

export type ReportCard = {
  exam: PublishedExam;
  report_card: {
    student: { id: string; admission_no: string | null; first_name: string; last_name: string | null };
    section: { name: string; classes: { name: string } | null } | null;
    subjects: {
      exam_subject_id: string;
      subject: { id: string; name: string } | null;
      max_marks: string | null;
      pass_marks: string | null;
      marks_obtained: string | null;
      attendance_status: string | null;
      grade: string | null;
      remarks: string | null;
      result_status: string | null;
    }[];
    total_maximum_marks: string | null;
    total_obtained_marks: string | null;
    percentage: number | null;
    overall_grade: string | null;
    overall_status: string | null;
  };
};

export async function getChildReportCard(studentId: string, examId: string, signal?: AbortSignal) {
  const res = await apiClient.get<ApiResponse<ReportCard>>(`/parent/results/children/${id(studentId)}/exams/${id(examId)}`, { signal });
  return res.data;
}

// ---------- Fees (read only) ----------

export type InvoiceStatus = "unpaid" | "partially_paid" | "paid" | "cancelled";

export type ChildInvoice = {
  id: string;
  invoice_no: string;
  invoice_date: string;
  due_date: string | null;
  total_amount: Money;
  subtotal: Money | null;
  discount_amount: Money | null;
  fine_amount: Money | null;
  status: InvoiceStatus | string;
  billing_cycle: string | null;
  period_start: string | null;
  period_end: string | null;
  academic_years: { id: string; name: string } | null;
  invoice_items: { id: string; description: string | null; quantity: string; unit_amount: Money; line_total: Money }[];
  paid_amount: Money;
  outstanding_amount: Money;
  payment_status: string;
  is_overdue: boolean;
};

export async function getChildInvoices(
  studentId: string,
  params: { page?: number; limit?: number; status?: InvoiceStatus } = {},
  signal?: AbortSignal
) {
  const res = await apiClient.get<ApiResponse<{ invoices: ChildInvoice[]; pagination: Pagination }>>(
    `/parent/fee-bills/children/${id(studentId)}${q(params)}`, { signal }
  );
  return res.data;
}

export async function getChildInvoice(studentId: string, invoiceId: string, signal?: AbortSignal) {
  const res = await apiClient.get<ApiResponse<ChildInvoice>>(`/parent/fee-bills/children/${id(studentId)}/${id(invoiceId)}`, { signal });
  return res.data;
}

export type FeeChallan = {
  challan_no: string;
  invoice_no: string;
  school: { name: string; address: string | null; phone: string | null; email: string | null; currency: string | null };
  student: { admission_no: string | null; first_name: string; last_name: string | null };
  academic_year: { name: string } | null;
  billing_cycle: string | null;
  period_start: string | null;
  period_end: string | null;
  due_date: string | null;
  items: { id: string; description: string | null; quantity: string; unit_amount: Money; line_total: Money }[];
  subtotal: Money;
  discount_amount: Money;
  fine_amount: Money;
  total_amount: Money;
  paid_amount: Money;
  amount_payable: Money;
  payment_status: string;
  is_overdue: boolean;
  generated_at: string;
};

export async function getChildFeeChallan(studentId: string, invoiceId: string, signal?: AbortSignal) {
  const res = await apiClient.get<ApiResponse<FeeChallan>>(`/parent/fee-bills/children/${id(studentId)}/${id(invoiceId)}/challan`, { signal });
  return res.data;
}

// ---------- Payments and receipts (read only) ----------

export type ChildPayment = {
  id: string;
  receipt_no: string;
  payment_date: string;
  payment_mode: string;
  amount: Money;
  allocated_amount: Money;
  unallocated_amount: Money;
  status: string;
  remarks: string | null;
  student: { id: string; admission_no: string | null; first_name: string; last_name: string | null };
  allocations: { invoice_id: string; invoice_no: string; amount: Money; academic_year: { name: string } | null }[];
};

export async function getChildPayments(studentId: string, params: { page?: number; limit?: number } = {}, signal?: AbortSignal) {
  const res = await apiClient.get<
    ApiResponse<{ summary: { total_collected: Money; successful_payment_count: number }; payments: ChildPayment[]; pagination: Pagination }>
  >(`/parent/payment-history/children/${id(studentId)}${q(params)}`, { signal });
  return res.data;
}

export type FeeReceipt = ChildPayment & {
  document_type: string;
  school: { name: string; school_code: string; address: string | null; phone: string | null; email: string | null; currency: string | null };
  collected_by: string | null;
  generated_at: string;
};

export async function getChildReceipt(studentId: string, paymentId: string, signal?: AbortSignal) {
  const res = await apiClient.get<ApiResponse<FeeReceipt>>(`/parent/payment-history/children/${id(studentId)}/${id(paymentId)}/receipt`, { signal });
  return res.data;
}

// ---------- Announcements and notices (published, for parents) ----------

export type ParentAnnouncement = {
  id: string;
  title: string;
  content: string;
  target_audience: string;
  priority: string;
  published_at: string | null;
  expires_at: string | null;
  class_name: string | null;
  section_name: string | null;
};

export async function getParentAnnouncements(page = 1, signal?: AbortSignal) {
  const res = await apiClient.get<ApiResponse<{ records: ParentAnnouncement[]; pagination: Pagination }>>(
    `/parent/announcements${q({ page, limit: 20 })}`, { signal }
  );
  return res.data;
}

export type ParentNotice = {
  id: string;
  reference_no: string | null;
  title: string;
  body: string;
  notice_type: string;
  target_audience: string;
  priority: string;
  notice_date: string | null;
  published_at: string | null;
  expires_at: string | null;
  attachment_count: number;
};

export async function getParentNotices(page = 1, signal?: AbortSignal) {
  const res = await apiClient.get<ApiResponse<{ records: ParentNotice[]; pagination: Pagination }>>(
    `/parent/notices${q({ page, limit: 20 })}`, { signal }
  );
  return res.data;
}
