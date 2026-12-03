export type SchoolAdminStatus =
  | "Active"
  | "Inactive";
export interface SchoolAdminRecord {
  id: string;
  schoolId: string;
  fullName: string;
  username: string;
  email: string;
  phone: string;
  status: SchoolAdminStatus;
  createdAt: string;
}
export interface SchoolAdminForm {
  schoolId: string;
  fullName: string;
  username: string;
  email: string;
  phone: string;
}
export const emptySchoolAdminForm: SchoolAdminForm = {
  schoolId: "",
  fullName: "",
  username: "",
  email: "",
  phone: "",
};