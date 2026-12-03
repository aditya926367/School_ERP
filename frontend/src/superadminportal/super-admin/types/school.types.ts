export type SchoolStatus = "Active" | "Inactive";
export interface SchoolRecord {
  id: string;
  code: string;
  name: string;
  organizationId: string;
  board: string;
  city: string;
  state: string;
  address: string;
  email: string;
  phone: string;
  studentCount: number;
  status: SchoolStatus;
  createdAt: string;
}
export interface SchoolEditForm {
  name: string;
  email: string;
  phone: string;
  city: string;
  state: string;
  address: string;
}