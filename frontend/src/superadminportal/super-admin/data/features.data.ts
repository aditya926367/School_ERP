import type {
  ProductFeature,
  FeatureType,
} from "../types/feature.types";
function createFeatures(
  category: string,
  type: FeatureType,
  entries: [string, string][]
): ProductFeature[] {
  return entries.map(([code, name]) => ({
    code,
    name,
    category,
    type,
    isCore: type === "core",
    isAvailable: type !== "future",
    defaultEnabled: type !== "future",
  }));
}
export const productFeatures: ProductFeature[] = [
  ...createFeatures("Core Modules", "core", [
    ["SCHOOL_PROFILE", "School Profile"],
    ["USER_MANAGEMENT", "User Management"],
    ["ACADEMIC_YEAR", "Academic Years"],
    ["CLASS_SECTION", "Classes & Sections"],
    ["SUBJECT", "Subjects"],
    ["STUDENT", "Students"],
    ["STAFF", "Staff"],
    ["PARENT", "Parents"],
    ["AUDIT_LOG", "Audit Logs"],
    ["SYSTEM_SETTINGS", "System Settings"],
  ]),
  ...createFeatures("Academics & Attendance", "optional", [
    ["ADMISSION", "Admissions"],
    ["ATTENDANCE", "Student Attendance"],
    ["STAFF_ATTENDANCE", "Staff Attendance"],
    ["TIMETABLE", "Timetable"],
    ["HOMEWORK", "Homework"],
    ["EXAMINATION", "Examination"],
    ["HOLIDAY", "Holiday Calendar"],
  ]),
  ...createFeatures("Finance & Library", "optional", [
    ["FEES", "Fees Management"],
    ["EXPENSE", "Expenses"],
    ["PAYROLL", "Payroll"],
    ["LIBRARY", "Library Management"],
  ]),
  ...createFeatures("Communication", "optional", [
    ["ANNOUNCEMENT", "Announcements"],
    ["NOTICE", "Notices"],
    ["MESSAGING", "Messaging"],
    ["NOTIFICATION", "Notifications"],
  ]),
  ...createFeatures("Certificates & Reports", "optional", [
    ["CERTIFICATE", "Certificates"],
    ["AWARD", "Awards"],
    ["ACADEMIC_REPORTS", "Academic Reports"],
    ["ATTENDANCE_REPORTS", "Attendance Reports"],
    ["FINANCE_REPORTS", "Finance Reports"],
  ]),
  ...createFeatures("Future Modules", "future", [
    ["TRANSPORT", "Transport"],
    ["HOSTEL", "Hostel"],
    ["AI_ASSISTANT", "AI Assistant"],
    ["BIOMETRIC", "Biometric Attendance"],
    ["ONLINE_PAYMENT", "Online Payment"],
    ["SMS", "SMS Integration"],
    ["WHATSAPP", "WhatsApp Integration"],
    ["ONLINE_CLASS", "Online Classes"],
  ]),
];
export const featureCategories = Array.from(
  new Set(
    productFeatures.map(feature => feature.category)
  )
);