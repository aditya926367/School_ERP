// Dropdown data for Admin > Add Teacher, all from the database:
//   designations / departments / qualifications -> staff_lookup_values (per school)
//   subjects                                     -> subjects
//   class teacher sections                       -> classes + sections
// Fixed choices (gender, status, blood group, employment type) come from the
// backend validation, so the form and the API always agree.

import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";
import { StudentError } from "./student.service";
import { createAuditLog } from "./audit-log.service";
import type { CommunicationActor } from "./notification.service";

import {
  BLOOD_GROUPS,
  EMPLOYMENT_TYPE_OPTIONS,
  GENDER_OPTIONS,
  LOOKUP_CATEGORIES,
  STATUS_OPTIONS,
  type LookupCategory,
  type OptionCategory,
} from "../validations/admin/admin-teacher.validation";

// No starter values: every school builds its own lists with "+ Add new"
// in the form, so nothing here is hardcoded.

const CATEGORY_LABEL: Record<OptionCategory, string> = {
  designation: "designation",
  department: "department",
  qualification: "qualification",
  subject: "subject",
};

// ==========================================
// GET /api/admin/teachers/form-options
// ==========================================

export async function getTeacherFormOptions(schoolId: string) {
  // Student count per section = active enrollments in the current academic year
  const currentYear = await prisma.academic_years.findFirst({
    where: { school_id: schoolId, is_current: true },
    select: { id: true, name: true },
  });

  const enrollmentCounts = currentYear
    ? await prisma.student_enrollments.groupBy({
        by: ["section_id"],
        where: {
          school_id: schoolId,
          academic_year_id: currentYear.id,
          status: "active",
          section_id: { not: null },
        },
        _count: { _all: true },
      })
    : [];

  const studentsInSection = new Map(
    enrollmentCounts.map((row) => [row.section_id, row._count._all])
  );

  const [lookups, subjects, classes] = await Promise.all([
    prisma.staff_lookup_values.findMany({
      where: { school_id: schoolId, is_active: true },
      select: { id: true, category: true, name: true },
      orderBy: [{ sort_order: "asc" }, { name: "asc" }],
    }),

    prisma.subjects.findMany({
      where: { school_id: schoolId, status: "active" },
      select: { id: true, code: true, name: true },
      orderBy: { name: "asc" },
    }),

    prisma.classes.findMany({
      where: { school_id: schoolId, status: "active" },
      select: {
        id: true,
        name: true,
        sections: {
          where: { status: "active" },
          select: {
            id: true,
            name: true,
            class_teacher_staff_id: true,
            staff: { select: { first_name: true, last_name: true } },
          },
          orderBy: { name: "asc" },
        },
      },
      orderBy: [{ sort_order: "asc" }, { name: "asc" }],
    }),
  ]);

  const byCategory = (category: LookupCategory) =>
    lookups
      .filter((row) => row.category === category)
      .map(({ id, name }) => ({ id, name }));

  return {
    designations: byCategory("designation"),
    departments: byCategory("department"),
    qualifications: byCategory("qualification"),
    subjects,
    classes: classes.map((c) => ({
      id: c.id,
      name: c.name,
      sections: c.sections.map((s) => ({
        id: s.id,
        name: s.name,
        class_teacher_staff_id: s.class_teacher_staff_id,
        class_teacher_name: s.staff
          ? `${s.staff.first_name} ${s.staff.last_name ?? ""}`.trim()
          : null,
        // null when the school has no current academic year
        student_count: currentYear ? studentsInSection.get(s.id) ?? 0 : null,
      })),
    })),
    current_academic_year: currentYear?.name ?? null,
    genders: GENDER_OPTIONS,
    statuses: STATUS_OPTIONS,
    employment_types: EMPLOYMENT_TYPE_OPTIONS,
    blood_groups: BLOOD_GROUPS,
  };
}

// Subject code from its name: "Computer Science" -> "COMPUTERSC", then COMPUTERSC2...
async function uniqueSubjectCode(
  tx: Prisma.TransactionClient,
  schoolId: string,
  name: string
) {
  const base =
    name.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 10) || "SUBJECT";

  for (let n = 1; n < 1000; n++) {
    const code = n === 1 ? base : `${base}${n}`;
    const taken = await tx.subjects.findFirst({
      where: { school_id: schoolId, code },
      select: { id: true },
    });
    if (!taken) return code;
  }

  throw new StudentError(409, "Could not create a unique subject code");
}

// ==========================================
// POST /api/admin/teachers/form-options/:category  { name }
// ==========================================
// Adds a value to the school's list (or reactivates / returns an existing one).

export async function addTeacherOption(
  actor: CommunicationActor,
  category: OptionCategory,
  name: string
) {
  const schoolId = actor.schoolId;

  return prisma.$transaction(
    async (tx) => {
      if (category === "subject") {
        const existing = await tx.subjects.findFirst({
          where: { school_id: schoolId, name: { equals: name, mode: "insensitive" } },
          select: { id: true, code: true, name: true, status: true },
        });

        if (existing) {
          if (existing.status !== "active") {
            await tx.subjects.update({
              where: { school_id_id: { school_id: schoolId, id: existing.id } },
              data: { status: "active" },
            });
          }
          return { id: existing.id, code: existing.code, name: existing.name };
        }

        const subject = await tx.subjects.create({
          data: {
            school_id: schoolId,
            name,
            code: await uniqueSubjectCode(tx, schoolId, name),
            subject_type: "core",
            status: "active",
          },
          select: { id: true, code: true, name: true },
        });

        await createAuditLog(tx, actor, {
          action: "CREATE",
          module: "Subjects",
          description: `Added subject ${subject.name} (${subject.code}) from Add Teacher`,
          entity_type: "subjects",
          entity_id: subject.id,
        });

        return subject;
      }

      const existing = await tx.staff_lookup_values.findFirst({
        where: {
          school_id: schoolId,
          category,
          name: { equals: name, mode: "insensitive" },
        },
        select: { id: true, name: true, is_active: true },
      });

      if (existing) {
        if (!existing.is_active) {
          await tx.staff_lookup_values.update({
            where: { id: existing.id },
            data: { is_active: true },
          });
        }
        return { id: existing.id, name: existing.name };
      }

      const last = await tx.staff_lookup_values.aggregate({
        where: { school_id: schoolId, category },
        _max: { sort_order: true },
      });

      const value = await tx.staff_lookup_values.create({
        data: {
          school_id: schoolId,
          category,
          name,
          sort_order: (last._max.sort_order ?? 0) + 10,
        },
        select: { id: true, name: true },
      });

      await createAuditLog(tx, actor, {
        action: "CREATE",
        module: "Teacher Management",
        description: `Added ${CATEGORY_LABEL[category]} "${value.name}"`,
        entity_type: "staff_lookup_values",
        entity_id: value.id,
      });

      return value;
    },
    { isolationLevel: "Serializable", timeout: 30000, maxWait: 10000 }
  );
}

// ==========================================
// Used when saving a teacher: values must come from the school's lists
// ==========================================

export async function ensureTeacherValuesAllowed(
  tx: Prisma.TransactionClient,
  schoolId: string,
  data: {
    designation?: string;
    department?: string;
    qualification?: string;
    subjects?: string[];
  },
  current?: {
    designation: string | null;
    department: string | null;
    qualification: string | null;
    subjects: string[];
  }
) {
  for (const category of LOOKUP_CATEGORIES) {
    const value = data[category];

    // Unchanged values stay valid even if later removed from the list
    if (value === undefined || value === current?.[category]) continue;

    const found = await tx.staff_lookup_values.findFirst({
      where: {
        school_id: schoolId,
        category,
        is_active: true,
        name: { equals: value, mode: "insensitive" },
      },
      select: { id: true },
    });

    if (!found) {
      throw new StudentError(
        400,
        `"${value}" is not in this school's ${CATEGORY_LABEL[category]} list`
      );
    }
  }

  if (data.subjects) {
    const newOnes = data.subjects.filter(
      (s) => !(current?.subjects ?? []).includes(s)
    );

    if (newOnes.length > 0) {
      const rows = await tx.subjects.findMany({
        where: {
          school_id: schoolId,
          status: "active",
          OR: newOnes.map((s) => ({ name: { equals: s, mode: "insensitive" as const } })),
        },
        select: { name: true },
      });

      const known = new Set(rows.map((r) => r.name.toLowerCase()));
      const missing = newOnes.filter((s) => !known.has(s.toLowerCase()));

      if (missing.length > 0) {
        throw new StudentError(
          400,
          `Subject not found in this school: ${missing.join(", ")}`
        );
      }
    }
  }
}
