import { superAdminRequest } from "./auth.api";
import type {
  OrganizationApiRecord,
  OrganizationApiStatus,
  OrganizationListQuery,
  OrganizationListResponse,
  OrganizationPayload,
  LiveOrganization,
  LiveOrganizationForm,
} from "../../src/superadminportal/super-admin/types/organization-api.types";
const BASE = "/organizations";
export const ORGANIZATION_API = {
  LIST: BASE,
  CREATE: BASE,
  GET_BY_ID: (id: string) =>
    `${BASE}/${encodeURIComponent(id)}`,
  UPDATE: (id: string) =>
    `${BASE}/${encodeURIComponent(id)}`,
  UPDATE_STATUS: (id: string) =>
    `${BASE}/${encodeURIComponent(id)}/status`,
} as const;
export function getOrganizations(
  query: OrganizationListQuery,
  signal?: AbortSignal
) {
  const params = new URLSearchParams({
    page: String(query.page),
    limit: String(query.limit),
  });
  if (query.search) {
    params.set("search", query.search);
  }
  if (query.status) {
    params.set("status", query.status);
  }
  return superAdminRequest<OrganizationListResponse>(
    `${ORGANIZATION_API.LIST}?${params.toString()}`,
    signal ? { signal } : {}
  );
}
export function getOrganizationById(id: string) {
  return superAdminRequest<OrganizationApiRecord>(
    ORGANIZATION_API.GET_BY_ID(id)
  );
}
export function createOrganization(
  data: OrganizationPayload
) {
  return superAdminRequest<OrganizationApiRecord>(
    ORGANIZATION_API.CREATE,
    {
      method: "POST",
      body: JSON.stringify(data),
    }
  );
}
export function updateOrganization(
  id: string,
  data: OrganizationPayload
) {
  return superAdminRequest<OrganizationApiRecord>(
    ORGANIZATION_API.UPDATE(id),
    {
      method: "PATCH",
      body: JSON.stringify(data),
    }
  );
}
export function updateOrganizationStatus(
  id: string,
  status: OrganizationApiStatus
) {
  return superAdminRequest<OrganizationApiRecord>(
    ORGANIZATION_API.UPDATE_STATUS(id),
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }
  );
}
export function mapOrganization(
  row: OrganizationApiRecord
): LiveOrganization {
  if (!["active", "inactive"].includes(row.status)) {
    throw new Error("Unsupported organization status.");
  }
  return {
    id: row.id,
    code: row.organization_code,
    name: row.name,
    organizationTypeId:
      row.organization_type_id ?? "",
    organizationTypeName:
      row.organization_type?.name ?? "Not assigned",
    ownerName: row.contact_person ?? "",
    email: row.email ?? "",
    phone: row.phone ?? "",
    city: row.city ?? "",
    state: row.state ?? "",
    postalCode: row.postal_code ?? "",
    address: row.address ?? "",
    schoolCount: row.total_schools,
    activeSchoolCount: row.active_schools,
    status:
      row.status === "active"
        ? "Active"
        : "Inactive",
    createdAt: row.created_at.slice(0, 10),
  };
}
export function toOrganizationPayload(
  form: LiveOrganizationForm
): OrganizationPayload {
  return {
    name: form.name.trim(),
    organization_type_id: form.organizationTypeId,
    contact_person: form.ownerName.trim(),
    email: form.email.trim(),
    phone: form.phone.trim(),
    city: form.city.trim(),
    state: form.state.trim(),
    postal_code: form.postalCode.trim(),
    address: form.address.trim(),
  };
}