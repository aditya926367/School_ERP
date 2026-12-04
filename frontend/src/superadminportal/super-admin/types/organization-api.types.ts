export type OrganizationApiStatus =
  | "active"
  | "inactive";
export interface OrganizationApiRecord {
  id: string;
  organization_code: string;
  name: string;
  organization_type_id: string | null;
  organization_type: {
    id: string;
    code: string;
    name: string;
  } | null;
  contact_person: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  status: OrganizationApiStatus;
  total_schools: number;
  active_schools: number;
  created_at: string;
  updated_at: string;
}
export interface OrganizationPayload {
  name: string;
  organization_type_id: string;
  contact_person: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  postal_code: string;
}
export interface OrganizationListResponse {
  records: OrganizationApiRecord[];
  summary: {
    total_organizations: number;
    active_organizations: number;
    inactive_organizations: number;
    registered_schools: number;
  };
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
export interface OrganizationListQuery {
  page: number;
  limit: number;
  search?: string;
  status?: OrganizationApiStatus;
}
export interface LiveOrganization {
  id: string;
  code: string;
  name: string;
  ownerName: string;
  organizationTypeId: string;
  organizationTypeName: string;
  email: string;
  phone: string;
  city: string;
  state: string;
  postalCode: string;
  address: string;
  schoolCount: number;
  activeSchoolCount: number;
  status: "Active" | "Inactive";
  createdAt: string;
}
export interface LiveOrganizationForm {
  name: string;
  ownerName: string;
  organizationTypeId: string;
  email: string;
  phone: string;
  city: string;
  state: string;
  postalCode: string;
  address: string;
}