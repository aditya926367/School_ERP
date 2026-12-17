// api/libraryApi.ts
// Library backend calls (/api/library/*). Admin and librarian roles.
// Saved in: library_books, library_book_copies, library_authors,
// library_categories, library_publishers, library_members,
// library_book_issues, library_fines, library_fine_payments,
// library_book_orders, library_stock_verifications, library_settings.

import apiClient from "../common/apiClient";
import { invalidateLibraryCache } from "./libraryCache";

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

type Query = Record<string, string | number | boolean | null | undefined>;

// Builds "?a=1&b=2", skipping empty values.
export function toQuery(params: Query = {}): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

async function get<T>(path: string, params?: Query): Promise<T> {
  const res = await apiClient.get<ApiResponse<T>>(`/library${path}${toQuery(params)}`);
  return res.data;
}
// Every Library change empties the screen cache (also when the reply is
// unclear), so no page shows data from before the change.
async function post<T>(path: string, body: unknown): Promise<T> {
  try {
    const res = await apiClient.post<ApiResponse<T>>(`/library${path}`, body);
    return res.data;
  } finally {
    invalidateLibraryCache();
  }
}
async function patch<T>(path: string, body: unknown): Promise<T> {
  try {
    const res = await apiClient.patch<ApiResponse<T>>(`/library${path}`, body);
    return res.data;
  } finally {
    invalidateLibraryCache();
  }
}

// ================= CATALOG (categories, authors, publishers) =================

export type CatalogStatus = "active" | "inactive";

export type LibraryCategory = {
  id: string;
  name: string;
  description: string | null;
  status: CatalogStatus;
  book_count: number;
};

export type LibraryAuthor = {
  id: string;
  name: string;
  country: string | null;
  book_count: number;
};

export type LibraryPublisher = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  book_count: number;
};

export type CatalogList<T> = { records: T[]; pagination: Pagination };

export const getCategories = (params?: Query) =>
  get<CatalogList<LibraryCategory>>("/categories", params);
export const createCategory = (body: { name: string; description?: string | null }) =>
  post<LibraryCategory>("/categories", body);
export const updateCategory = (id: string, body: { name?: string; description?: string | null }) =>
  patch<LibraryCategory>(`/categories/${id}`, body);
export const updateCategoryStatus = (id: string, status: CatalogStatus) =>
  patch<LibraryCategory>(`/categories/${id}/status`, { status });

export const getAuthors = (params?: Query) =>
  get<CatalogList<LibraryAuthor>>("/authors", params);
export const createAuthor = (body: { name: string; country?: string | null }) =>
  post<LibraryAuthor>("/authors", body);
export const updateAuthor = (id: string, body: { name?: string; country?: string | null }) =>
  patch<LibraryAuthor>(`/authors/${id}`, body);

export const getPublishers = (params?: Query) =>
  get<CatalogList<LibraryPublisher>>("/publishers", params);

// Loads every page of a catalog list (for dropdowns), 100 per page.
// Never returns a partial list: any failed page fails the whole call.
export async function getAll<T>(
  loader: (params: Query) => Promise<CatalogList<T>>,
  params: Query = {}
): Promise<T[]> {
  const all: T[] = [];
  for (let page = 1; ; page++) {
    const res = await loader({ ...params, page, limit: 100 });
    all.push(...res.records);
    if (page >= res.pagination.totalPages || res.records.length === 0) break;
    if (page >= 1000) throw new Error("This list is too long to load at once.");
  }
  return all;
}

// ================= BOOKS AND COPIES =================

export type BookStatus = "active" | "inactive";
export type CopyStatus = "available" | "issued" | "damaged" | "lost" | "withdrawn";

export type LibraryBook = {
  id: string;
  accession_code: string;
  title: string;
  isbn: string | null;
  category_id: string | null;
  category_name: string | null;
  publisher_id: string | null;
  publisher_name: string | null;
  edition: string | null;
  publication_year: number | null;
  language: string | null;
  shelf_location: string | null;
  description: string | null;
  status: BookStatus;
  authors: { id: string; name: string }[];
  total_copies: number;
  available_copies: number;
  issued_copies: number;
  damaged_copies: number;
  lost_copies: number;
  withdrawn_copies: number;
};

export type BookSummary = {
  total: number;
  total_copies: number;
  available_copies: number;
  issued_copies: number;
  damaged_copies: number;
  lost_copies: number;
  withdrawn_copies: number;
};

export type BookInput = {
  title: string;
  // Book code. Leave out to get the next automatic code (BK0001, ...).
  accession_code?: string;
  isbn?: string | null;
  category_id?: string | null;
  publisher_id?: string | null;
  edition?: string | null;
  publication_year?: number | null;
  language?: string | null;
  shelf_location?: string | null;
  description?: string | null;
  author_ids?: string[];
  // Copies created with the book in the same transaction (1-100).
  copies?: number;
  // true: "Catalog only / purchase pending" title with 0 copies (for
  // Book Orders). Without it at least one copy is required.
  catalog_only?: boolean;
};

export const getBooks = (params?: Query) =>
  get<{ books: LibraryBook[]; summary: BookSummary; pagination: Pagination }>("/books", params);
export const getBook = (id: string) => get<LibraryBook>(`/books/${id}`);
export const createBook = (body: BookInput) => post<LibraryBook>("/books", body);
export const updateBook = (id: string, body: Partial<Omit<BookInput, "accession_code" | "copies" | "catalog_only">>) =>
  patch<LibraryBook>(`/books/${id}`, body);
export const updateBookStatus = (id: string, status: BookStatus) =>
  patch<LibraryBook>(`/books/${id}/status`, { status });

export type BookCopy = {
  id: string;
  book_id: string;
  barcode: string;
  copy_status: CopyStatus;
  acquired_on: string | null;
  purchase_price: string | null;
  condition_notes: string | null;
  created_at: string;
};

export const getBookCopies = (bookId: string, params?: Query) =>
  get<{ copies: BookCopy[]; pagination: Pagination }>(`/books/${bookId}/copies`, params);
export const addBookCopies = (
  bookId: string,
  body: { quantity: number; acquired_on?: string | null; purchase_price?: string | null }
) => post<{ total_created: number; copies: BookCopy[] }>(`/books/${bookId}/copies/bulk`, body);
// Manual statuses only: "issued" is set by circulation.
export const updateCopyStatus = (
  bookId: string,
  copyId: string,
  body: { copy_status: Exclude<CopyStatus, "issued">; condition_notes: string }
) => patch<BookCopy>(`/books/${bookId}/copies/${copyId}/status`, body);

export type ImportBookRow = {
  title: string;
  // Empty = next automatic book code.
  accession_code: string;
  isbn?: string | null;
  category?: string | null;
  publisher?: string | null;
  authors?: string[];
  copies?: number;
};

export type ImportResult = {
  saved: boolean;
  total_rows: number;
  valid_rows: number;
  errors: { row: number; accession_code: string; errors: string[] }[];
  imported: number;
  copies_created: number;
  // Rows without a typed code. Dry run: ESTIMATED codes (another user may
  // add books before the import). Save: the codes actually assigned.
  automatic_codes?: { row: number; accession_code: string }[];
};

export const importBooks = (books: ImportBookRow[], dryRun: boolean) =>
  post<ImportResult>("/books/import", { books, dry_run: dryRun });

// ================= MEMBERS =================

// Library member types: "student" and "staff" = Teacher (teaching staff
// only; the value "staff" is kept from the existing database).
export type MemberType = "student" | "staff";
export type MemberStatus = "active" | "inactive" | "suspended";

export type LibraryMember = {
  id: string;
  member_code: string;
  member_type: MemberType;
  student_id: string | null;
  staff_id: string | null;
  member_name: string;
  person_code: string | null;
  person_status: string | null;
  class_name?: string | null;
  section_name?: string | null;
  designation?: string | null;
  joined_on: string;
  status: MemberStatus;
  borrowing_limit: number;
  remarks: string | null;
  total_issued_books?: number;
  currently_borrowed?: number;
  overdue_books?: number;
  outstanding_fines?: string;
};

export type MemberSummary = {
  total: number;
  active_count: number;
  inactive_count: number;
  suspended_count: number;
  student_count: number;
  // Teacher members (member_type "staff", teaching staff only).
  staff_count: number;
};

export const getMembers = (params?: Query) =>
  get<{ members: LibraryMember[]; summary: MemberSummary; pagination: Pagination }>("/members", params);
export const getMemberByCode = (code: string) =>
  get<LibraryMember>(`/members/code/${encodeURIComponent(code)}`);
export const createMember = (
  body:
    | { member_type: "student"; student_id: string; member_code?: string; borrowing_limit?: number; remarks?: string | null }
    | { member_type: "staff"; staff_id: string; member_code?: string; borrowing_limit?: number; remarks?: string | null }
) => post<LibraryMember>("/members", body);
export type MemberCandidate = {
  member_type: MemberType;
  person_id: string;
  person_code: string;
  person_name: string;
  person_status: string;
  class_name?: string | null;
  section_name?: string | null;
  designation?: string | null;
  member_id: string | null;
  member_code: string | null;
  member_status: string | null;
};

// Searches active students (name / admission no.) or teachers (name /
// teacher code) to register. Teachers are member_type "staff".
export const searchMemberCandidates = (
  memberType: MemberType,
  params: { search?: string; page?: number; limit?: number }
) =>
  get<{ member_type: MemberType; records: Omit<MemberCandidate, "member_type" | "person_status">[]; pagination: Pagination }>(
    "/members/candidates",
    { member_type: memberType, ...params }
  );

// Finds a student (admission no.) or teacher (teacher code) to register.
export const findMemberCandidate = (memberType: MemberType, code: string) =>
  get<MemberCandidate>("/members/lookup", { member_type: memberType, code });
export const updateMember = (id: string, body: { borrowing_limit?: number; remarks?: string | null }) =>
  patch<LibraryMember>(`/members/${id}`, body);
export const updateMemberStatus = (id: string, status: MemberStatus, remarks: string) =>
  patch<LibraryMember>(`/members/${id}/status`, { status, remarks });

// ================= CIRCULATION =================

export type IssueStatus = "issued" | "returned" | "overdue";

export type BookIssue = {
  id: string;
  copy_id: string;
  member_id: string;
  issued_on: string;
  due_date: string;
  returned_on: string | null;
  status: string;
  display_status: IssueStatus;
  renewal_count: number;
  max_renewals: number;
  book_id: string;
  book_title: string;
  accession_code: string;
  barcode: string;
  member_code: string;
  member_type: MemberType;
  member_name: string;
  overdue_days: number;
  calculated_late_fine?: string;
  fine_id?: string | null;
  fine_amount?: string | null;
  fine_status?: string | null;
  // Return condition chosen at return (available / damaged / lost).
  return_condition?: string | null;
  // Damage or loss charge of this issue, if one was added.
  penalty_fine_id?: string | null;
  penalty_type?: "damage" | "loss" | null;
  penalty_amount?: string | null;
  penalty_status?: string | null;
};

export type IssueSummary = {
  total: number;
  currently_issued: number;
  returned: number;
  overdue: number;
};

export type CopyLookup = {
  copy_id: string;
  book_id: string;
  barcode: string;
  copy_status: CopyStatus;
  condition_notes: string | null;
  title: string;
  accession_code: string;
  isbn: string | null;
  shelf_location: string | null;
  book_status: BookStatus;
  active_issue_id: string | null;
  member_id: string | null;
  due_date: string | null;
  member_code: string | null;
  can_issue: boolean;
};

export const getIssues = (params?: Query) =>
  get<{ records: BookIssue[]; summary: IssueSummary; pagination: Pagination }>("/book-issues", params);
export const getIssue = (id: string) => get<BookIssue>(`/book-issues/${id}`);
// Finds a copy by its copy code / barcode (typed by hand or scanned).
export const lookupBarcode = (barcode: string) =>
  get<CopyLookup>(`/book-issues/barcode/${encodeURIComponent(barcode)}`);
export const issueBook = (body: { member_id: string; copy_id: string; remarks?: string | null }) =>
  post<BookIssue>("/book-issues", body);
export const returnBook = (
  id: string,
  body: { return_condition: "available" | "damaged" | "lost"; remarks?: string | null }
) => patch<BookIssue>(`/book-issues/${id}/return`, body);
export const renewBook = (id: string, expectedRenewalCount: number) =>
  patch<BookIssue>(`/book-issues/${id}/renew`, { expected_renewal_count: expectedRenewalCount });

// ================= FINES =================

export type FineStatus = "unpaid" | "partially_paid" | "paid" | "waived";
export type FinePaymentMode = "cash" | "upi" | "bank_transfer" | "card" | "cheque" | "dd";

// overdue = automatic late fine; damage / loss = charge entered by staff.
export type FineType = "overdue" | "damage" | "loss";

export type LibraryFine = {
  id: string;
  issue_id: string;
  fine_type: FineType;
  fine_remarks: string | null;
  amount: string;
  paid_amount: string;
  waived_amount: string;
  outstanding_amount: string;
  status: FineStatus;
  waiver_reason: string | null;
  member_id: string;
  member_code: string;
  member_name: string;
  book_title: string;
  barcode: string;
  due_date: string;
  returned_on: string | null;
  overdue_days: number;
  fine_per_day: string;
  created_at: string;
};

export type FineSummary = {
  total: number;
  total_assessed: string;
  total_paid: string;
  total_waived: string;
  total_outstanding: string;
  outstanding_count: number;
};

export const getFines = (params?: Query) =>
  get<{ records: LibraryFine[]; summary: FineSummary; pagination: Pagination }>("/fines", params);
export const collectFine = (
  id: string,
  body: {
    idempotency_key: string;
    amount: string;
    payment_mode: FinePaymentMode;
    transaction_reference?: string | null;
    remarks?: string | null;
  }
) => post<{ replayed: boolean; fine: LibraryFine }>(`/fines/${id}/payments`, body);
// Damage / loss charge for a book returned Damaged or Lost (one per issue).
export const assessPenalty = (body: { issue_id: string; amount: string; remarks: string }) =>
  post<LibraryFine>("/fines/penalties", body);

export const waiveFine = (id: string, reason: string) =>
  patch<LibraryFine>(`/fines/${id}/waive`, { reason });

// ================= SETTINGS =================

export type WeekDay = "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun";

// max_fine = "0.00" means no maximum. Grace days and the maximum fine
// apply when a late fine is created at return.
export type LibrarySettings = {
  library_name: string;
  open_time: string;
  close_time: string;
  working_days: WeekDay[];
  student_max_books: number;
  student_loan_days: number;
  student_max_renewals: number;
  staff_max_books: number;
  staff_loan_days: number;
  staff_max_renewals: number;
  renewal_days: number;
  fine_per_day: string;
  grace_days: number;
  max_fine: string;
  updated_at: string | null;
  saved: boolean;
};

export type LibrarySettingsInput = Partial<
  Omit<LibrarySettings, "updated_at" | "saved" | "fine_per_day" | "max_fine">
> & {
  fine_per_day?: number;
  max_fine?: number;
};

export const getLibrarySettings = () => get<LibrarySettings>("/settings");
export const saveLibrarySettings = (body: LibrarySettingsInput) =>
  patch<LibrarySettings>("/settings", body);

// ================= ORDERS, STOCK, REPORTS, DASHBOARD =================
// Shapes vary per report; pages read the fields they show.

export type Row = Record<string, unknown>;

// ================= BOOK ORDERS =================

export type OrderStatus = "ordered" | "partially_received" | "received" | "cancelled";

export type BookOrder = {
  id: string;
  book_id: string | null;
  order_code: string;
  title: string;
  supplier_name: string;
  quantity: number;
  received_quantity: number;
  unit_price: string;
  order_date: string;
  status: OrderStatus;
  accession_code: string | null;
  pending_quantity: number;
  total_order_amount: string;
  received_amount: string;
};

export type OrderSummary = {
  total: number;
  ordered_count: number;
  partially_received_count: number;
  received_count: number;
  cancelled_count: number;
  total_order_value: string;
  total_received_value: string;
  total_pending_value: string;
};

export const getOrders = (params?: Query) =>
  get<{ records: BookOrder[]; summary: OrderSummary; pagination: Pagination }>("/book-orders", params);
export const createOrder = (body: {
  book_id: string;
  supplier_name: string;
  supplier_phone?: string | null;
  supplier_email?: string | null;
  quantity: number;
  unit_price: string;
  remarks?: string | null;
}) => post<BookOrder>("/book-orders", body);
// Received copies are added to the book with new barcodes.
export const receiveOrder = (
  id: string,
  body: { idempotency_key: string; received_quantity: number; condition_notes?: string | null; remarks?: string | null }
) => post<{ replayed: boolean; receipt: Row; order: BookOrder }>(`/book-orders/${id}/receive`, body);
export const cancelOrder = (id: string, reason: string) =>
  patch<BookOrder>(`/book-orders/${id}/cancel`, { reason });

// ================= STOCK VERIFICATION =================
// One verification per book: every copy is checked by barcode,
// then the session is submitted and approved (or rejected / cancelled).

export type VerificationStatus = "draft" | "submitted" | "approved" | "cancelled";
export type ObservedStatus =
  | "pending"
  | "found"
  | "damaged"
  | "missing"
  | "accounted_issued"
  | "confirmed_lost";

export type StockVerification = {
  id: string;
  book_id: string;
  verification_code: string | null;
  book_title: string;
  accession_code: string;
  system_copies: number;
  physical_count: number | null;
  difference: number;
  status: VerificationStatus;
  remarks: string | null;
  rejection_reason: string | null;
  created_at: string;
};

export type StockItem = {
  id: string;
  copy_id: string;
  barcode: string;
  expected_status: CopyStatus;
  observed_status: ObservedStatus;
  remarks: string | null;
  checked_by_name: string | null;
  checked_at: string | null;
};

export type StockItemSummary = {
  total: number;
  pending: number;
  found: number;
  damaged: number;
  missing: number;
  accounted_issued: number;
  confirmed_lost: number;
  physical_count: number;
  discrepancy_count: number;
  difference: number;
};

export const getStockVerifications = (params?: Query) =>
  get<{
    records: StockVerification[];
    summary: { total: number; draft_count: number; submitted_count: number; approved_count: number; cancelled_count: number };
    pagination: Pagination;
  }>("/stock-verifications", params);
export const createStockVerification = (body: { book_id: string; remarks?: string | null }) =>
  post<StockVerification>("/stock-verifications", body);
export const getStockItems = (id: string) =>
  get<{ items: StockItem[]; summary: StockItemSummary }>(`/stock-verifications/${id}/items`);
export const verifyStockItem = (
  id: string,
  body: { barcode: string; observed_status: ObservedStatus; remarks?: string | null }
) =>
  // already_verified: the copy had a status before (it is still counted once).
  patch<Row & { already_verified?: boolean; previous_status?: string }>(`/stock-verifications/${id}/items`, body);
export const submitStockVerification = (id: string) =>
  patch<Row>(`/stock-verifications/${id}/submit`, {});
export const approveStockVerification = (id: string) =>
  patch<Row>(`/stock-verifications/${id}/approve`, {});
export const rejectStockVerification = (id: string, reason: string) =>
  patch<Row>(`/stock-verifications/${id}/reject`, { reason });
export const cancelStockVerification = (id: string, reason: string) =>
  patch<Row>(`/stock-verifications/${id}/cancel`, { reason });

// ================= REPORTS =================

export type CategoryReportRow = {
  category_id: string | null;
  category_name: string;
  total_books: number;
  total_copies: number;
  available_copies: number;
  issued_copies: number;
};

export type CirculationReport = {
  current: { currently_issued: number; currently_overdue: number; lifetime_renewal_count: number };
  most_borrowed_books: { book_id: string; title: string; issue_count: number }[];
  daily_activity: { activity_date: string; issued: number; returned: number }[];
};

export type OverdueReportRow = {
  issue_id: string;
  member_code: string;
  member_name: string;
  book_title: string;
  barcode: string;
  due_date: string;
  overdue_days: number;
  estimated_fine: string;
};

export const getCategoryReport = () => get<CategoryReportRow[]>("/reports/category-wise");
export const getCirculationReport = (params?: Query) =>
  get<CirculationReport>("/reports/circulation", params);
export const getOverdueReport = (params?: Query) =>
  get<{ records: OverdueReportRow[]; summary: { total: number; total_estimated_fine: string }; pagination: Pagination }>(
    "/reports/overdue",
    params
  );
export const getInventoryReport = (params?: Query) =>
  get<{ summary: { total_books: number; total_copies: number; available_copies: number }; records: Row[]; pagination: Pagination }>(
    "/reports/inventory",
    params
  );

// Every list report: one page of records, a summary and pagination.
// Summary keys differ per report (see backend library-report.service.ts).
export type ReportPage = {
  records: Row[];
  pagination: Pagination;
  summary?: Row;
  [key: string]: unknown;
};

export const getReportPage = (
  report:
    | "inventory"
    | "circulation"
    | "overdue"
    | "fine-collection"
    | "members"
    | "lost-damaged"
    | "procurement"
    | "stock-verification",
  params?: Query
) => get<ReportPage>(`/reports/${report}`, params);
// ================= DASHBOARD =================

export type LibraryDashboard = {
  inventory: {
    total_books: number;
    total_copies: number;
    available_copies: number;
    issued_copies: number;
    damaged_copies: number;
    lost_copies: number;
    withdrawn_copies: number;
  };
  membership: { total_members: number; active_members: number };
  fines: { outstanding_amount: string; unpaid_fines: number; partially_paid_fines: number };
  procurement: { pending_orders: number };
  circulation: { currently_issued: number; today_issued: number; today_returned: number; due_today: number };
  overdue: { overdue_books: number; overdue_members: number; estimated_overdue_fine: string };
  overdue_books: {
    issue_id: string;
    member_code: string;
    member_type: MemberType;
    member_name: string;
    book_title: string;
    barcode: string;
    due_date: string;
    overdue_days: number;
    estimated_fine: string;
  }[];
  recent_activities: {
    reference_id: string;
    activity_type: "book_issued" | "book_returned" | "fine_payment" | "book_delivery" | "stock_verified";
    title: string;
    description: string;
    activity_date: string;
    amount: string | null;
    quantity: number | null;
  }[];
};

export const getLibraryDashboard = (params?: Query) => get<LibraryDashboard>("/dashboard", params);
