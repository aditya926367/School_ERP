import { demoSchoolAdmins } from "../data/schoolAdmins.data";
import type {
  SchoolAdminRecord,
} from "../types/schoolAdmin.types";
const STORAGE_KEY =
  "erp_super_admin_school_admins_preview_v1";
export function getPreviewSchoolAdmins(): SchoolAdminRecord[] {
  try {
    const stored = sessionStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed: unknown = JSON.parse(stored);
      if (
        Array.isArray(parsed) &&
        parsed.every(item =>
          item &&
          typeof item.id === "string" &&
          typeof item.schoolId === "string" &&
          typeof item.fullName === "string" &&
          typeof item.username === "string" &&
          typeof item.email === "string" &&
          typeof item.phone === "string" &&
          typeof item.createdAt === "string" &&
          ["Active", "Inactive"].includes(item.status)
        )
      ) {
        return parsed as SchoolAdminRecord[];
      }
    }
  } catch {
    // Invalid preview storage falls back to demo records.
  }
  return demoSchoolAdmins.map(item => ({ ...item }));
}
export function savePreviewSchoolAdmins(
  records: SchoolAdminRecord[]
): void {
  sessionStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(records)
  );
}