import type { SchoolRecord } from "../types/school.types";
type SchoolSeed = Pick<
  SchoolRecord,
  "name" | "organizationId" | "city" |
  "state" | "studentCount" | "status"
>;
const seeds: SchoolSeed[] = [
  {
    name: "Sunrise Public School",
    organizationId: "demo-org-1",
    city: "Noida",
    state: "Uttar Pradesh",
    studentCount: 1250,
    status: "Active",
  },
  {
    name: "Sunrise International School",
    organizationId: "demo-org-1",
    city: "New Delhi",
    state: "Delhi",
    studentCount: 820,
    status: "Active",
  },
  {
    name: "Sunrise Academy",
    organizationId: "demo-org-1",
    city: "Patna",
    state: "Bihar",
    studentCount: 650,
    status: "Active",
  },
  {
    name: "Green Valley Academy",
    organizationId: "demo-org-2",
    city: "New Delhi",
    state: "Delhi",
    studentCount: 980,
    status: "Active",
  },
  {
    name: "Green Valley International",
    organizationId: "demo-org-2",
    city: "Noida",
    state: "Uttar Pradesh",
    studentCount: 740,
    status: "Active",
  },
  {
    name: "Oxford Public School",
    organizationId: "demo-org-3",
    city: "Patna",
    state: "Bihar",
    studentCount: 850,
    status: "Inactive",
  },
  {
    name: "Delhi Heights School",
    organizationId: "demo-org-4",
    city: "New Delhi",
    state: "Delhi",
    studentCount: 1600,
    status: "Active",
  },
  {
    name: "Heights Public School",
    organizationId: "demo-org-4",
    city: "Ghaziabad",
    state: "Uttar Pradesh",
    studentCount: 680,
    status: "Active",
  },
  {
    name: "Modern International School",
    organizationId: "demo-org-5",
    city: "Greater Noida",
    state: "Uttar Pradesh",
    studentCount: 720,
    status: "Active",
  },
  {
    name: "Lotus Valley Academy",
    organizationId: "demo-org-6",
    city: "Noida",
    state: "Uttar Pradesh",
    studentCount: 1100,
    status: "Active",
  },
  {
    name: "Lotus Public School",
    organizationId: "demo-org-6",
    city: "Greater Noida",
    state: "Uttar Pradesh",
    studentCount: 540,
    status: "Active",
  },
];
export const demoSchools: SchoolRecord[] = seeds.map(
  (school, index) => ({
    ...school,
    id: `demo-school-${index + 1}`,
    code: `SCH${String(index + 1).padStart(3, "0")}`,
    board: "CBSE",
    address: `${school.city}, ${school.state}`,
    email: `school${index + 1}@example.com`,
    phone: String(9000000100 + index),
    createdAt: "2026-11-01",
  })
);