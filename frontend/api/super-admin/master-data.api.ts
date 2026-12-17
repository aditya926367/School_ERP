import { superAdminRequest } from "./auth.api";
import type {
  MasterCategory,
  MasterCategoryCode,
  MasterValue,
} from "../../src/superadminportal/super-admin/types/master-data.types";
export const MASTER_DATA_API = {
  LIST: "/master-data",
  GET_BY_CODE: (code: MasterCategoryCode) =>
    `/master-data/${encodeURIComponent(code)}`,
} as const;
export function getMasterCategories(
  signal?: AbortSignal
): Promise<MasterCategory[]> {
  return superAdminRequest<MasterCategory[]>(
    MASTER_DATA_API.LIST,
    signal ? { signal } : {}
  );
}
export function getMasterCategory(
  code: MasterCategoryCode,
  signal?: AbortSignal
): Promise<MasterCategory> {
  return superAdminRequest<MasterCategory>(
    MASTER_DATA_API.GET_BY_CODE(code),
    signal ? { signal } : {}
  );
}
export async function getMasterOptions(
  code: MasterCategoryCode,
  signal?: AbortSignal
): Promise<MasterValue[]> {
  const category = await getMasterCategory(
    code,
    signal
  );
  return category.values;
}
export async function getSchoolTypes(
  signal?: AbortSignal
) {
  return getMasterOptions(
    "SCHOOL_TYPE",
    signal
  );
}
export async function getEducationBoards(
  signal?: AbortSignal
) {
  return getMasterOptions(
    "EDUCATION_BOARD",
    signal
  );
}
export async function getOrganizationTypes(
  signal?: AbortSignal
) {
  return getMasterOptions(
    "ORGANIZATION_TYPE",
    signal
  );
}