// Admin > Manage Classes
//   classes                 -> classes
//   sections + class teacher -> sections (+ teacher_profiles kept in sync)
//   subjects of a class      -> class_subjects (current academic year)
// Homework, marks and the teacher dashboard read the subject teacher from
// class_subjects.teacher_staff_id, so that is where it is saved.

import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";
import { StudentError } from "./student.service";
import { assignClassTeacherTx } from "./teacher.service";
import { createAuditLog } from "./audit-log.service";
import type { CommunicationActor } from "./notification.service";

import type {
  AddClassSubjectInput,
  CreateClassInput,
  CreateSectionInput,
  UpdateClassInput,
  UpdateSectionInput,
} from "../validations/admin/admin-class.validation";

const MODULE = "Classes & Sections";

// The shared AWS database is far away: allow more than Prisma's 5s default.
const TX_OPTIONS = {
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
  timeout: 30000,
  maxWait: 10000,
};

function fullName(staff: { first_name: string; last_name: string | null } | null) {
  return staff ? `${staff.first_name} ${staff.last_name ?? ""}`.trim() : null;
}

// "Class 10" -> 10, so classes sort in number order
function classSortOrder(name: string): number | null {
  const match = /\d+/.exec(name);
  return match ? Number(match[0]) : null;
}

async function getCurrentYear(db: Prisma.TransactionClient, schoolId: string) {
  return db.academic_years.findFirst({
    where: { school_id: schoolId, is_current: true },
    select: { id: true, name: true, status: true },
  });
}

async function requireOpenCurrentYear(tx: Prisma.TransactionClient, schoolId: string) {
  const year = await getCurrentYear(tx, schoolId);
  if (!year) throw new StudentError(409, "Set up the current academic year first");
  if (year.status === "completed") {
    throw new StudentError(409, `Academic year ${year.name} is completed`);
  }
  return year;
}

async function requireClass(tx: Prisma.TransactionClient, schoolId: string, classId: string) {
  const row = await tx.classes.findUnique({
    where: { school_id_id: { school_id: schoolId, id: classId } },
  });
  if (!row) throw new StudentError(404, "Class not found");
  return row;
}

async function requireSection(tx: Prisma.TransactionClient, schoolId: string, sectionId: string) {
  const row = await tx.sections.findUnique({
    where: { school_id_id: { school_id: schoolId, id: sectionId } },
    include: { classes: { select: { name: true } } },
  });
  if (!row) throw new StudentError(404, "Section not found");
  return row;
}

async function requireActiveTeacher(tx: Prisma.TransactionClient, schoolId: string, staffId: string) {
  const staff = await tx.staff.findUnique({
    where: { school_id_id: { school_id: schoolId, id: staffId } },
    select: { id: true, first_name: true, last_name: true, staff_type: true, status: true },
  });
  if (!staff) throw new StudentError(404, "Teacher not found");
  if (staff.staff_type !== "teaching" || staff.status !== "active") {
    throw new StudentError(400, "Only an active teacher can be assigned");
  }
  return staff;
}

async function ensureClassNameFree(
  tx: Prisma.TransactionClient,
  schoolId: string,
  name: string,
  excludeId?: string
) {
  const existing = await tx.classes.findFirst({
    where: {
      school_id: schoolId,
      name: { equals: name, mode: "insensitive" },
      ...(excludeId && { id: { not: excludeId } }),
    },
    select: { id: true },
  });
  if (existing) throw new StudentError(409, `Class "${name}" already exists`);
}

async function ensureSectionNameFree(
  tx: Prisma.TransactionClient,
  schoolId: string,
  classId: string,
  name: string,
  excludeId?: string
) {
  const existing = await tx.sections.findFirst({
    where: {
      school_id: schoolId,
      class_id: classId,
      name: { equals: name, mode: "insensitive" },
      ...(excludeId && { id: { not: excludeId } }),
    },
    select: { id: true },
  });
  if (existing) throw new StudentError(409, `Section "${name}" already exists in this class`);
}

// Records that stop a section from being deleted
async function sectionBlockers(tx: Prisma.TransactionClient, sectionIds: string[]) {
  if (sectionIds.length === 0) return null;

  const where = { section_id: { in: sectionIds } };
  const [students, attendance, homework, timetable, exams, notices] = await Promise.all([
    tx.student_enrollments.count({ where }),
    tx.student_attendance.count({ where }),
    tx.homework.count({ where }),
    tx.timetable_entries.count({ where }),
    tx.exam_subjects.count({ where }),
    tx.announcements.count({ where }),
  ]);

  if (students > 0) return `${students} student enrollment(s)`;
  if (attendance > 0) return "attendance records";
  if (homework > 0) return "homework";
  if (timetable > 0) return "timetable entries";
  if (exams > 0) return "exams";
  if (notices > 0) return "announcements";
  return null;
}

// ==========================================
// GET /api/admin/class-management
// ==========================================
// Everything the Manage Classes page shows, in one call.

export async function getClassOverview(schoolId: string) {
  const currentYear = await getCurrentYear(prisma, schoolId);

  const [classes, enrollmentCounts, classSubjects, teachers, subjects] = await Promise.all([
    prisma.classes.findMany({
      where: { school_id: schoolId },
      select: {
        id: true,
        name: true,
        status: true,
        sections: {
          select: {
            id: true,
            name: true,
            capacity: true,
            status: true,
            class_teacher_staff_id: true,
            staff: { select: { first_name: true, last_name: true } },
          },
          orderBy: { name: "asc" },
        },
      },
      orderBy: [{ sort_order: "asc" }, { name: "asc" }],
    }),

    currentYear
      ? prisma.student_enrollments.groupBy({
          by: ["section_id"],
          where: {
            school_id: schoolId,
            academic_year_id: currentYear.id,
            status: "active",
            section_id: { not: null },
          },
          _count: { _all: true },
        })
      : Promise.resolve([]),

    currentYear
      ? prisma.class_subjects.findMany({
          where: { school_id: schoolId, academic_year_id: currentYear.id },
          select: {
            id: true,
            class_id: true,
            teacher_staff_id: true,
            subjects: { select: { id: true, name: true, code: true, subject_type: true } },
            staff: { select: { first_name: true, last_name: true } },
          },
          orderBy: { subjects: { name: "asc" } },
        })
      : Promise.resolve([]),

    prisma.staff.findMany({
      where: { school_id: schoolId, staff_type: "teaching", status: "active" },
      select: { id: true, staff_code: true, first_name: true, last_name: true },
      orderBy: [{ first_name: "asc" }, { last_name: "asc" }],
    }),

    prisma.subjects.findMany({
      where: { school_id: schoolId, status: "active" },
      select: { id: true, name: true, code: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const studentsInSection = new Map(
    enrollmentCounts.map((row) => [row.section_id, row._count._all])
  );

  return {
    current_academic_year: currentYear
      ? { id: currentYear.id, name: currentYear.name, status: currentYear.status }
      : null,

    classes: classes.map((c) => {
      const sections = c.sections.map((s) => ({
        id: s.id,
        name: s.name,
        capacity: s.capacity,
        status: s.status,
        class_teacher_staff_id: s.class_teacher_staff_id,
        class_teacher_name: fullName(s.staff),
        student_count: studentsInSection.get(s.id) ?? 0,
      }));

      return {
        id: c.id,
        name: c.name,
        status: c.status,
        student_count: sections.reduce((sum, s) => sum + s.student_count, 0),
        sections,
        subjects: classSubjects
          .filter((cs) => cs.class_id === c.id)
          .map((cs) => ({
            id: cs.id,
            subject_id: cs.subjects.id,
            name: cs.subjects.name,
            code: cs.subjects.code,
            subject_type: cs.subjects.subject_type,
            teacher_staff_id: cs.teacher_staff_id,
            teacher_name: fullName(cs.staff),
          })),
      };
    }),

    teachers: teachers.map((t) => ({
      id: t.id,
      employee_id: t.staff_code,
      name: fullName(t),
    })),

    subjects,
  };
}

// ==========================================
// CLASSES
// ==========================================

export async function createClass(actor: CommunicationActor, data: CreateClassInput) {
  const schoolId = actor.schoolId;

  return prisma.$transaction(async (tx) => {
    await ensureClassNameFree(tx, schoolId, data.name);

    const created = await tx.classes.create({
      data: {
        school_id: schoolId,
        name: data.name,
        sort_order: classSortOrder(data.name),
        status: "active",
      },
      select: { id: true, name: true },
    });

    await createAuditLog(tx, actor, {
      action: "CREATE",
      module: MODULE,
      description: `Added class ${created.name}`,
      entity_type: "classes",
      entity_id: created.id,
    });

    return created;
  }, TX_OPTIONS);
}

export async function updateClass(
  actor: CommunicationActor,
  classId: string,
  data: UpdateClassInput
) {
  const schoolId = actor.schoolId;

  return prisma.$transaction(async (tx) => {
    const existing = await requireClass(tx, schoolId, classId);

    if (data.name !== undefined) {
      await ensureClassNameFree(tx, schoolId, data.name, classId);
    }

    if (data.status === "inactive" && existing.status !== "inactive") {
      const students = await tx.student_enrollments.count({
        where: { school_id: schoolId, class_id: classId, status: "active" },
      });
      if (students > 0) {
        throw new StudentError(
          409,
          `${existing.name} has ${students} active student(s); move them before making it inactive`
        );
      }
    }

    const updated = await tx.classes.update({
      where: { school_id_id: { school_id: schoolId, id: classId } },
      data: {
        ...(data.name !== undefined && { name: data.name, sort_order: classSortOrder(data.name) }),
        ...(data.status !== undefined && { status: data.status }),
      },
      select: { id: true, name: true, status: true },
    });

    await createAuditLog(tx, actor, {
      action: "UPDATE",
      module: MODULE,
      description: `Updated class ${updated.name}`,
      entity_type: "classes",
      entity_id: classId,
      old_values: { name: existing.name, status: existing.status },
      new_values: { name: updated.name, status: updated.status },
    });

    return updated;
  }, TX_OPTIONS);
}

export async function deleteClass(actor: CommunicationActor, classId: string) {
  const schoolId = actor.schoolId;

  return prisma.$transaction(async (tx) => {
    const existing = await requireClass(tx, schoolId, classId);

    const [students, feeStructures, notices, sections] = await Promise.all([
      tx.student_enrollments.count({ where: { school_id: schoolId, class_id: classId } }),
      tx.fee_structures.count({ where: { school_id: schoolId, class_id: classId } }),
      tx.announcements.count({ where: { school_id: schoolId, class_id: classId } }),
      tx.sections.findMany({ where: { school_id: schoolId, class_id: classId }, select: { id: true } }),
    ]);

    const sectionIds = sections.map((s) => s.id);
    const blocker =
      students > 0
        ? `${students} student enrollment(s)`
        : feeStructures > 0
          ? "fee structures"
          : notices > 0
            ? "announcements"
            : await sectionBlockers(tx, sectionIds);

    if (blocker) {
      throw new StudentError(
        409,
        `${existing.name} cannot be deleted because it has ${blocker}. Make it inactive instead.`
      );
    }

    // Unlink class teachers, then remove the class (sections and subjects go with it)
    await tx.teacher_profiles.updateMany({
      where: { school_id: schoolId, class_teacher_section_id: { in: sectionIds } },
      data: { class_teacher_section_id: null },
    });
    await tx.class_subjects.deleteMany({ where: { school_id: schoolId, class_id: classId } });
    await tx.sections.deleteMany({ where: { school_id: schoolId, class_id: classId } });
    await tx.classes.delete({ where: { school_id_id: { school_id: schoolId, id: classId } } });

    await createAuditLog(tx, actor, {
      action: "DELETE",
      module: MODULE,
      description: `Deleted class ${existing.name}`,
      entity_type: "classes",
      entity_id: classId,
    });
  }, TX_OPTIONS);
}

// ==========================================
// SECTIONS
// ==========================================

export async function createSection(
  actor: CommunicationActor,
  classId: string,
  data: CreateSectionInput
) {
  const schoolId = actor.schoolId;

  return prisma.$transaction(async (tx) => {
    const schoolClass = await requireClass(tx, schoolId, classId);
    if (schoolClass.status !== "active") {
      throw new StudentError(409, `${schoolClass.name} is inactive`);
    }

    await ensureSectionNameFree(tx, schoolId, classId, data.name);

    const created = await tx.sections.create({
      data: {
        school_id: schoolId,
        class_id: classId,
        name: data.name,
        capacity: data.capacity ?? null,
        status: "active",
      },
      select: { id: true, name: true },
    });

    if (data.class_teacher_staff_id) {
      await assignClassTeacherTx(tx, schoolId, created.id, data.class_teacher_staff_id);
    }

    await createAuditLog(tx, actor, {
      action: "CREATE",
      module: MODULE,
      description: `Added section ${schoolClass.name} - ${created.name}`,
      entity_type: "sections",
      entity_id: created.id,
    });

    return created;
  }, TX_OPTIONS);
}

export async function updateSection(
  actor: CommunicationActor,
  sectionId: string,
  data: UpdateSectionInput
) {
  const schoolId = actor.schoolId;

  return prisma.$transaction(async (tx) => {
    const existing = await requireSection(tx, schoolId, sectionId);

    if (data.name !== undefined) {
      await ensureSectionNameFree(tx, schoolId, existing.class_id, data.name, sectionId);
    }

    if (data.capacity != null) {
      const currentYear = await getCurrentYear(tx, schoolId);
      if (currentYear) {
        const students = await tx.student_enrollments.count({
          where: {
            school_id: schoolId,
            section_id: sectionId,
            academic_year_id: currentYear.id,
            status: "active",
          },
        });
        if (data.capacity < students) {
          throw new StudentError(
            409,
            `Capacity cannot be less than the ${students} student(s) already in this section`
          );
        }
      }
    }

    const goingInactive = data.status === "inactive" && existing.status !== "inactive";
    if (goingInactive) {
      const students = await tx.student_enrollments.count({
        where: { school_id: schoolId, section_id: sectionId, status: "active" },
      });
      if (students > 0) {
        throw new StudentError(
          409,
          `This section has ${students} active student(s); move them before making it inactive`
        );
      }
    }

    // Name, capacity, status first (an inactive section cannot keep a class teacher)
    await tx.sections.update({
      where: { school_id_id: { school_id: schoolId, id: sectionId } },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.capacity !== undefined && { capacity: data.capacity }),
        ...(data.status !== undefined && { status: data.status }),
      },
    });

    const teacherId =
      goingInactive ? null : data.class_teacher_staff_id;

    if (teacherId !== undefined && teacherId !== existing.class_teacher_staff_id) {
      await assignClassTeacherTx(tx, schoolId, sectionId, teacherId);
    }

    await createAuditLog(tx, actor, {
      action: "UPDATE",
      module: MODULE,
      description: `Updated section ${existing.classes.name} - ${data.name ?? existing.name}`,
      entity_type: "sections",
      entity_id: sectionId,
      old_values: {
        name: existing.name,
        capacity: existing.capacity,
        status: existing.status,
        class_teacher_staff_id: existing.class_teacher_staff_id,
      },
      new_values: data,
    });

    return { id: sectionId };
  }, TX_OPTIONS);
}

export async function deleteSection(actor: CommunicationActor, sectionId: string) {
  const schoolId = actor.schoolId;

  return prisma.$transaction(async (tx) => {
    const existing = await requireSection(tx, schoolId, sectionId);

    const blocker = await sectionBlockers(tx, [sectionId]);
    if (blocker) {
      throw new StudentError(
        409,
        `Section ${existing.name} cannot be deleted because it has ${blocker}. Make it inactive instead.`
      );
    }

    await tx.teacher_profiles.updateMany({
      where: { school_id: schoolId, class_teacher_section_id: sectionId },
      data: { class_teacher_section_id: null },
    });
    await tx.sections.delete({ where: { school_id_id: { school_id: schoolId, id: sectionId } } });

    await createAuditLog(tx, actor, {
      action: "DELETE",
      module: MODULE,
      description: `Deleted section ${existing.classes.name} - ${existing.name}`,
      entity_type: "sections",
      entity_id: sectionId,
    });
  }, TX_OPTIONS);
}

// ==========================================
// SUBJECTS OF A CLASS (current academic year)
// ==========================================

export async function addClassSubject(
  actor: CommunicationActor,
  classId: string,
  data: AddClassSubjectInput
) {
  const schoolId = actor.schoolId;

  return prisma.$transaction(async (tx) => {
    const year = await requireOpenCurrentYear(tx, schoolId);

    const schoolClass = await requireClass(tx, schoolId, classId);
    if (schoolClass.status !== "active") {
      throw new StudentError(409, `${schoolClass.name} is inactive`);
    }

    const subject = await tx.subjects.findUnique({
      where: { school_id_id: { school_id: schoolId, id: data.subject_id } },
      select: { id: true, name: true, status: true },
    });
    if (!subject || subject.status !== "active") {
      throw new StudentError(404, "Subject not found");
    }

    const duplicate = await tx.class_subjects.findFirst({
      where: {
        school_id: schoolId,
        class_id: classId,
        subject_id: subject.id,
        academic_year_id: year.id,
      },
      select: { id: true },
    });
    if (duplicate) {
      throw new StudentError(409, `${subject.name} is already added to ${schoolClass.name}`);
    }

    if (data.teacher_staff_id) {
      await requireActiveTeacher(tx, schoolId, data.teacher_staff_id);
    }

    const created = await tx.class_subjects.create({
      data: {
        school_id: schoolId,
        class_id: classId,
        subject_id: subject.id,
        academic_year_id: year.id,
        teacher_staff_id: data.teacher_staff_id ?? null,
      },
      select: { id: true },
    });

    await createAuditLog(tx, actor, {
      action: "CREATE",
      module: MODULE,
      description: `Added ${subject.name} to ${schoolClass.name} (${year.name})`,
      entity_type: "class_subjects",
      entity_id: created.id,
    });

    return created;
  }, TX_OPTIONS);
}

async function requireClassSubject(tx: Prisma.TransactionClient, schoolId: string, id: string) {
  const row = await tx.class_subjects.findUnique({
    where: { school_id_id: { school_id: schoolId, id } },
    include: {
      classes: { select: { name: true } },
      subjects: { select: { id: true, name: true } },
      academic_years: { select: { name: true, status: true } },
    },
  });
  if (!row) throw new StudentError(404, "Class subject not found");
  if (row.academic_years.status === "completed") {
    throw new StudentError(409, `Academic year ${row.academic_years.name} is completed`);
  }
  return row;
}

export async function updateClassSubjectTeacher(
  actor: CommunicationActor,
  classSubjectId: string,
  teacherStaffId: string | null
) {
  const schoolId = actor.schoolId;

  return prisma.$transaction(async (tx) => {
    const existing = await requireClassSubject(tx, schoolId, classSubjectId);

    const teacher = teacherStaffId
      ? await requireActiveTeacher(tx, schoolId, teacherStaffId)
      : null;

    await tx.class_subjects.update({
      where: { school_id_id: { school_id: schoolId, id: classSubjectId } },
      data: { teacher_staff_id: teacherStaffId },
    });

    await createAuditLog(tx, actor, {
      action: "UPDATE",
      module: MODULE,
      description: teacher
        ? `Assigned ${fullName(teacher)} to ${existing.subjects.name} in ${existing.classes.name}`
        : `Removed the teacher of ${existing.subjects.name} in ${existing.classes.name}`,
      entity_type: "class_subjects",
      entity_id: classSubjectId,
      old_values: { teacher_staff_id: existing.teacher_staff_id },
      new_values: { teacher_staff_id: teacherStaffId },
    });

    return { id: classSubjectId };
  }, TX_OPTIONS);
}

export async function removeClassSubject(actor: CommunicationActor, classSubjectId: string) {
  const schoolId = actor.schoolId;

  return prisma.$transaction(async (tx) => {
    const existing = await requireClassSubject(tx, schoolId, classSubjectId);

    // Work already recorded for this subject in this class keeps it in place
    const sectionIds = (
      await tx.sections.findMany({
        where: { school_id: schoolId, class_id: existing.class_id },
        select: { id: true },
      })
    ).map((s) => s.id);

    const where = {
      school_id: schoolId,
      subject_id: existing.subject_id,
      section_id: { in: sectionIds },
    };
    const [homework, timetable, exams] = await Promise.all([
      tx.homework.count({ where }),
      tx.timetable_entries.count({ where }),
      tx.exam_subjects.count({ where }),
    ]);

    if (homework + timetable + exams > 0) {
      throw new StudentError(
        409,
        `${existing.subjects.name} is used in homework, timetable or exams for ${existing.classes.name} and cannot be removed`
      );
    }

    await tx.class_subjects.delete({
      where: { school_id_id: { school_id: schoolId, id: classSubjectId } },
    });

    await createAuditLog(tx, actor, {
      action: "DELETE",
      module: MODULE,
      description: `Removed ${existing.subjects.name} from ${existing.classes.name}`,
      entity_type: "class_subjects",
      entity_id: classSubjectId,
    });
  }, TX_OPTIONS);
}
