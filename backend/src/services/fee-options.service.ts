// Dropdown data for the accountant's fee pages (Fee Structure, Fee-Bill, Pending Dues...).
// The accountant cannot read /api/admin/academic-years or /api/admin/class-management,
// so this gives them the academic years and the active classes with their sections.
// Read only; no fee data.

import { Prisma } from "@prisma/client";
import prisma from "../lib/prisma";

import { StudentError } from "./student.service";
import type { FeeStudentQueryInput } from "../validations/accountant/fee-insights.validation";

export async function getFeeOptions(schoolId: string) {
  const [years, classes] = await prisma.$transaction([
    prisma.academic_years.findMany({
      where: { school_id: schoolId },
      select: {
        id: true,
        name: true,
        start_date: true,
        end_date: true,
        is_current: true,
        status: true,
      },
      orderBy: { start_date: "desc" },
    }),

    prisma.classes.findMany({
      where: { school_id: schoolId, status: "active" },
      select: {
        id: true,
        name: true,
        sections: {
          where: { status: "active" },
          select: { id: true, name: true },
          orderBy: { name: "asc" },
        },
      },
      orderBy: [{ sort_order: { sort: "asc", nulls: "last" } }, { name: "asc" }],
    }),
  ]);

  return {
    academic_years: years.map((year) => ({
      ...year,
      start_date: year.start_date.toISOString().slice(0, 10),
      end_date: year.end_date.toISOString().slice(0, 10),
    })),
    classes,
  };
}

// ==========================================
// Students for the fee pages (Fee Collection, Fee-Bill...)
// ==========================================
// Active students enrolled in the year (default: current year), with class and section.

export async function getFeeStudents(schoolId: string, filters: FeeStudentQueryInput) {
  let yearId = filters.academic_year_id;
  if (!yearId) {
    const current = await prisma.academic_years.findFirst({
      where: { school_id: schoolId, is_current: true },
      select: { id: true },
    });
    if (!current) throw new StudentError(409, "No current academic year is set");
    yearId = current.id;
  }

  const search = filters.search?.trim();
  const where: Prisma.student_enrollmentsWhereInput = {
    school_id: schoolId,
    academic_year_id: yearId,
    status: "active",
    class_id: filters.class_id,
    section_id: filters.section_id,
    students: {
      status: "active",
      ...(search
        ? {
            OR: [
              { admission_no: { contains: search, mode: "insensitive" } },
              { first_name: { contains: search, mode: "insensitive" } },
              { last_name: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    },
  };

  const rows = await prisma.student_enrollments.findMany({
    where,
    select: {
      roll_no: true,
      students: { select: { id: true, admission_no: true, first_name: true, last_name: true } },
      classes: { select: { id: true, name: true } },
      sections: { select: { id: true, name: true } },
    },
    orderBy: [{ students: { first_name: "asc" } }, { student_id: "asc" }],
    take: filters.limit,
  });

  return rows.map((row) => ({
    id: row.students.id,
    admission_no: row.students.admission_no,
    name: `${row.students.first_name} ${row.students.last_name ?? ""}`.trim(),
    roll_no: row.roll_no,
    class: row.classes,
    section: row.sections,
  }));
}

// ==========================================
// Staff for the payroll pages, with the salary in force today
// ==========================================

export async function getPayrollStaff(schoolId: string) {
  const today = new Date(new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }));

  const staff = await prisma.staff.findMany({
    where: { school_id: schoolId, status: "active" },
    select: {
      id: true,
      staff_code: true,
      first_name: true,
      last_name: true,
      designation: true,
      staff_type: true,
      joining_date: true,
    },
    orderBy: [{ first_name: "asc" }, { id: "asc" }],
  });

  // Latest salary that started on or before today, per staff member
  const salaries = await prisma.salary_structures.findMany({
    where: { school_id: schoolId, effective_from: { lte: today } },
    orderBy: [{ staff_id: "asc" }, { effective_from: "desc" }, { created_at: "desc" }],
    distinct: ["staff_id"],
    select: {
      id: true,
      staff_id: true,
      effective_from: true,
      gross_salary: true,
      total_deductions: true,
      net_salary: true,
    },
  });
  const byStaff = new Map(salaries.map((s) => [s.staff_id, s]));

  return staff.map((s) => {
    const salary = byStaff.get(s.id);
    return {
      id: s.id,
      staff_code: s.staff_code,
      name: `${s.first_name} ${s.last_name ?? ""}`.trim(),
      designation: s.designation,
      staff_type: s.staff_type,
      joining_date: s.joining_date?.toISOString().slice(0, 10) ?? null,
      current_salary: salary
        ? {
            id: salary.id,
            effective_from: salary.effective_from.toISOString().slice(0, 10),
            gross_salary: salary.gross_salary.toFixed(2),
            total_deductions: salary.total_deductions.toFixed(2),
            net_salary: salary.net_salary.toFixed(2),
          }
        : null,
    };
  });
}
