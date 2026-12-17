import {
  getSchoolFeatureAccess,
} from "../superAdminPortal/super-admin/services/feature.service";

// Feature flags for one school, limited to the codes a caller needs.
// Unknown codes resolve to false (deny), matching requireFeature.
export type FeatureAccess<C extends string> = Record<C, boolean>;

export async function loadFeatureAccess<C extends string>(
  schoolId: string,
  codes: readonly C[]
): Promise<FeatureAccess<C>> {
  const all = await getSchoolFeatureAccess(schoolId);
  const access = {} as FeatureAccess<C>;
  for (const code of codes) {
    access[code] = all[code] === true;
  }
  return access;
}

// Runs the query only when the feature is enabled;
// otherwise returns the fallback without touching the database.
export function whenEnabled<T>(
  enabled: boolean,
  run: () => Promise<T>,
  fallback: T
): Promise<T> {
  return enabled ? run() : Promise.resolve(fallback);
}

// Audit log "module" values are free text (e.g. "Classes & Sections").
// They are compared after normalising: lower case, non-alphanumerics -> "_".
// Entries whose module maps to a disabled feature are hidden from dashboards.
// Unlisted modules (students, teachers, classes, settings ...) are core and always shown.
const AUDIT_MODULE_FEATURES: Record<string, string> = {
  admission: "ADMISSION",
  admissions: "ADMISSION",
  attendance: "ATTENDANCE",
  student_attendance: "ATTENDANCE",
  staff_attendance: "STAFF_ATTENDANCE",
  timetable: "TIMETABLE",
  homework: "HOMEWORK",
  exam: "EXAMINATION",
  exams: "EXAMINATION",
  examination: "EXAMINATION",
  examinations: "EXAMINATION",
  marks: "EXAMINATION",
  results: "EXAMINATION",
  grading: "EXAMINATION",
  holiday: "HOLIDAY",
  holidays: "HOLIDAY",
  fees: "FEES",
  fee: "FEES",
  fee_management: "FEES",
  fee_collection: "FEES",
  expense: "EXPENSE",
  expenses: "EXPENSE",
  payroll: "PAYROLL",
  transport: "TRANSPORT",
  salary: "PAYROLL",
  library: "LIBRARY",
  announcement: "ANNOUNCEMENT",
  announcements: "ANNOUNCEMENT",
  notice: "NOTICE",
  notices: "NOTICE",
  messages: "MESSAGING",
  messaging: "MESSAGING",
  notifications: "NOTIFICATION",
  certificate: "CERTIFICATE",
  certificates: "CERTIFICATE",
  award: "AWARD",
  awards: "AWARD",
};

// Normalised audit module names whose feature is disabled for the school
export function disabledAuditModules(
  access: Record<string, boolean>
): string[] {
  return Object.entries(AUDIT_MODULE_FEATURES)
    .filter(([, code]) => access[code] !== true)
    .map(([module]) => module);
}

// Full feature map for one school (all codes)
export async function loadAllFeatureAccess(
  schoolId: string
): Promise<Record<string, boolean>> {
  return getSchoolFeatureAccess(schoolId);
}
