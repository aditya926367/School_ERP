import { demoSchools } from "../data/schools.data";
import type { SchoolRecord } from "../types/school.types";
const STORAGE_KEY = "erp_super_admin_schools_preview_v1";
export interface SchoolPreviewDetails {
  schoolType: string;
  website: string;
  pinCode: string;
  academicYear: string;
  startDate: string;
  endDate: string;
}
const DETAILS_KEY =
  "erp_super_admin_school_details_preview_v1";
export function getPreviewSchools(): SchoolRecord[] {
  try {
    const stored = sessionStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed: unknown = JSON.parse(stored);
      if (
        Array.isArray(parsed) &&
        parsed.every(item =>
          item &&
          typeof item.id === "string" &&
          typeof item.code === "string" &&
          typeof item.name === "string" &&
          typeof item.organizationId === "string" &&
          typeof item.studentCount === "number" &&
          ["Active", "Inactive"].includes(item.status)
        )
      ) {
        return parsed as SchoolRecord[];
      }
    }
  } catch {
    // Invalid preview storage falls back to seed data.
  }
  return demoSchools.map(item => ({ ...item }));
}
export function savePreviewSchools(
  records: SchoolRecord[]
): void {
  sessionStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(records)
  );
}
export function getSchoolPreviewDetails(
  schoolId: string
): SchoolPreviewDetails | undefined {
  try {
    const stored = sessionStorage.getItem(DETAILS_KEY);
    if (!stored) return undefined;
    const details = JSON.parse(stored) as
      Record<string, SchoolPreviewDetails>;
    return details[schoolId];
  } catch {
    return undefined;
  }
}
export function createPreviewSchool(
  record: SchoolRecord,
  details: SchoolPreviewDetails
): void {
  const records = getPreviewSchools();
  if (
    records.some(item =>
      item.code.toLowerCase() === record.code.toLowerCase()
    )
  ) {
    throw new Error("School code already exists.");
  }
  const previousSchools =
    sessionStorage.getItem(STORAGE_KEY);
  const previousDetails =
    sessionStorage.getItem(DETAILS_KEY);
  try {
    const allDetails = previousDetails
      ? JSON.parse(previousDetails)
      : {};
    sessionStorage.setItem(
      DETAILS_KEY,
      JSON.stringify({
        ...allDetails,
        [record.id]: details,
      })
    );
    savePreviewSchools([record, ...records]);
  } catch (error) {
    if (previousSchools === null) {
      sessionStorage.removeItem(STORAGE_KEY);
    } else {
      sessionStorage.setItem(STORAGE_KEY, previousSchools);
    }
    if (previousDetails === null) {
      sessionStorage.removeItem(DETAILS_KEY);
    } else {
      sessionStorage.setItem(DETAILS_KEY, previousDetails);
    }
    throw error;
  }
}