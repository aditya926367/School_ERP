import type { SchoolRecord } from "../types/school.types";
type SchoolSeed = Pick<
  SchoolRecord,
  "name" | "organizationId" | "city" |
  "state" | "studentCount" | "status"
>;
const seeds: SchoolSeed[] = [];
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