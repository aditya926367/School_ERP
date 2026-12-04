import type {
  Organization,
} from "../types/organization.types";
import {
  demoOrganizations,
} from "../data/organizations.data";
import {
  getPreviewSchools,
} from "./schoolPreviewStore";
const KEY = "erp_super_admin_organizations_preview_v1";
export function getPreviewOrganizations(): Organization[] {
  const raw = sessionStorage.getItem(KEY);
  const records: Organization[] = raw
    ? JSON.parse(raw)
    : demoOrganizations.map(item => ({ ...item }));
  if (
    !Array.isArray(records) ||
    records.some(item =>
      !item ||
      typeof item.id !== "string" ||
      typeof item.code !== "string" ||
      typeof item.name !== "string" ||
      !["Active", "Inactive"].includes(item.status)
    )
  ) {
    throw new Error("Invalid organization preview records.");
  }
  const schools = getPreviewSchools();
  return records.map(item => ({
    ...item,
    schoolCount: schools.filter(
      school => school.organizationId === item.id
    ).length,
  }));
}
export function savePreviewOrganizations(
  records: Organization[]
): void {
  const ids = new Set<string>();
  const codes = new Set<string>();
  for (const item of records) {
    const code = item.code.trim().toUpperCase();
    if (!item.name.trim() || !code) {
      throw new Error("Organization name and code are required.");
    }
    if (ids.has(item.id) || codes.has(code)) {
      throw new Error("Duplicate organization ID or code.");
    }
    if (!["Active", "Inactive"].includes(item.status)) {
      throw new Error("Invalid organization status.");
    }
    ids.add(item.id);
    codes.add(code);
  }
  if (getPreviewSchools().some(
    school => !ids.has(school.organizationId)
  )) {
    throw new Error(
      "An existing school requires its organization."
    );
  }
  sessionStorage.setItem(
    KEY,
    JSON.stringify(records)
  );
}