import type { SchoolStatus } from "./school.types";
export interface CreateSchoolForm {
  organizationId: string;
  schoolName: string;
  schoolCode: string;
  board: string;
  schoolType: string;
  email: string;
  phone: string;
  website: string;
  address: string;
  city: string;
  state: string;
  pinCode: string;
  academicYear: string;
  startDate: string;
  endDate: string;
  adminName: string;
  adminUsername: string;
  adminEmail: string;
  adminPhone: string;
  status: SchoolStatus;
}
export const emptyCreateSchoolForm: CreateSchoolForm = {
  organizationId: "",
  schoolName: "",
  schoolCode: "",
  board: "",
  schoolType: "",
  email: "",
  phone: "",
  website: "",
  address: "",
  city: "",
  state: "",
  pinCode: "",
  academicYear: "",
  startDate: "",
  endDate: "",
  adminName: "",
  adminUsername: "",
  adminEmail: "",
  adminPhone: "",
  status: "Active",
};