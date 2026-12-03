export type OrganizationStatus =
  | "Active"
  | "Inactive";
export interface Organization {
  id: string;
  code: string;
  name: string;
  ownerName: string;
  email: string;
  phone: string;
  city: string;
  address: string;
  schoolCount: number;
  status: OrganizationStatus;
  createdAt: string;
}
export interface OrganizationForm {
  name: string;
  ownerName: string;
  email: string;
  phone: string;
  city: string;
  address: string;
}