import { superAdminRequest } from "./auth.api";
import { getOrganizations } from "./organization.api";
import {
  getSchoolTypes,
  getEducationBoards,
} from "./master-data.api";
import type {
  OrganizationApiRecord,
} from "../../src/superadminportal/super-admin/types/organization-api.types";
import type {
  SchoolApiRecord,
  SchoolApiStatus,
  SchoolListQuery,
  SchoolListResponse,
  SchoolDetailsResponse,
  CreateSchoolPayload,
  CreateSchoolResponse,
  UpdateSchoolPayload,
  SchoolStatusResponse,
} from "../../src/superadminportal/super-admin/types/school-api.types";
const BASE = "/schools";
export const SCHOOL_API = {
  LIST: BASE,
  CREATE: BASE,
  GET_BY_ID: (id: string) =>
    `${BASE}/${encodeURIComponent(id)}`,
  UPDATE: (id: string) =>
    `${BASE}/${encodeURIComponent(id)}`,
  UPDATE_STATUS: (id: string) =>
    `${BASE}/${encodeURIComponent(id)}/status`,
} as const;
// ==========================================
// LIST SCHOOLS
// ==========================================
export function getSchools(
  query: SchoolListQuery = {},
  signal?: AbortSignal
) {
  const params = new URLSearchParams({
    page: String(query.page ?? 1),
    limit: String(query.limit ?? 20),
  });
  if (query.search?.trim()) {
    params.set("search", query.search.trim());
  }
  if (query.status) {
    params.set("status", query.status);
  }
  if (query.organization_id) {
    params.set(
      "organization_id",
      query.organization_id
    );
  }
  return superAdminRequest<SchoolListResponse>(
    `${SCHOOL_API.LIST}?${params.toString()}`,
    signal ? { signal } : {}
  );
}
// ==========================================
// CREATE SCHOOL
// ==========================================
export function createSchool(
  data: CreateSchoolPayload
) {
  return superAdminRequest<CreateSchoolResponse>(
    SCHOOL_API.CREATE,
    {
      method: "POST",
      body: JSON.stringify(data),
    }
  );
}
// ==========================================
// GET SCHOOL DETAILS
// ==========================================
export function getSchoolById(
  id: string,
  signal?: AbortSignal
) {
  return superAdminRequest<SchoolDetailsResponse>(
    SCHOOL_API.GET_BY_ID(id),
    signal ? { signal } : {}
  );
}
// ==========================================
// UPDATE SCHOOL
// ==========================================
export function updateSchool(
  id: string,
  data: UpdateSchoolPayload
) {
  return superAdminRequest<SchoolApiRecord>(
    SCHOOL_API.UPDATE(id),
    {
      method: "PATCH",
      body: JSON.stringify(data),
    }
  );
}
// ==========================================
// ACTIVATE / DEACTIVATE SCHOOL
// ==========================================
export function updateSchoolStatus(
  id: string,
  status: SchoolApiStatus
) {
  return superAdminRequest<SchoolStatusResponse>(
    SCHOOL_API.UPDATE_STATUS(id),
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }
  );
}
// ==========================================
// ACTIVE ORGANIZATION DROPDOWN
// ==========================================
export async function getActiveOrganizations(
  signal?: AbortSignal
): Promise<OrganizationApiRecord[]> {
  const records: OrganizationApiRecord[] = [];
  let page = 1;
  let totalPages = 1;
  do {
    const result = await getOrganizations(
      {
        page,
        limit: 100,
        status: "active",
      },
      signal
    );
    records.push(...result.records);
    totalPages = result.pagination.totalPages;
    page += 1;
  } while (page <= totalPages);
  return Array.from(
    new Map(
      records.map(item => [item.id, item])
    ).values()
  );
}
// ==========================================
// SCHOOL FORM MASTER DATA
// ==========================================
export async function getSchoolFormOptions(
  signal?: AbortSignal
) {
  const [
    organizations,
    schoolTypes,
    educationBoards,
  ] = await Promise.all([
    getActiveOrganizations(signal),
    getSchoolTypes(signal),
    getEducationBoards(signal),
  ]);
  return {
    organizations,
    schoolTypes,
    educationBoards,
  };
}
export function getNextSchoolCode(
  signal?: AbortSignal
) {
  return superAdminRequest<{
    school_code: string;
  }>(
    "/schools/next-code",
    {
      method: "GET",
      signal,
    }
  );
}
