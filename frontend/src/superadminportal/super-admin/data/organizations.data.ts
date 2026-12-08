import type {
  Organization,
  OrganizationForm,
} from "../types/organization.types";
export const demoOrganizations: Organization[] = [];
export const emptyOrganizationForm: OrganizationForm = {
  name: "",
  ownerName: "",
  email: "",
  phone: "",
  city: "",
  address: "",
};