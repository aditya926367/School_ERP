// Admin > Students
//
// One student is stored in (all inside one transaction):
//   students            -> the student record (admission no. ADM2026001...)
//   student_enrollments -> class + section + roll no. for the current academic year
//   parents_guardians   -> father / mother (reused when the same parent phone exists,
//                          e.g. for siblings)
//   student_guardians   -> links the student to the father / mother
// The form can also create the academic year, classes and sections it needs.

import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";
import {
  StudentError,
  toDate,
  validateClassSection,
  validateEnrollmentAvailability,
} from "./student.service";
import { createAuditLog } from "./audit-log.service";
import type { CommunicationActor } from "./notification.service";
import { hashPassword } from "../utils/password";

import {
  STUDENT_BLOOD_GROUPS,
  STUDENT_GENDER_OPTIONS,
  STUDENT_STATUS_OPTIONS,
  type CreateStudentRecordInput,
  type ParentInput,
  type StudentRecordQueryInput,
  type UpdateStudentRecordInput,
} from "../validations/admin/admin-student.validation";

const AUDIT_MODULE = "Student Management";

// ==========================================
// Helpers
// ==========================================

const studentInclude = {
  student_enrollments: {
    include: {
      academic_years: { select: { id: true, name: true, is_current: true } },
      classes: { select: { id: true, name: true } },
      sections: { select: { id: true, name: true } },
    },
  },
  student_guardians: {
    include: { parents_guardians: true },
  },
  // Login account (never the password hash)
  users: {
    select: { id: true, username: true, status: true, last_login_at: true },
  },
} satisfies Prisma.studentsInclude;

type StudentRow = Prisma.studentsGetPayload<{ include: typeof studentInclude }>;
type GuardianRow = Prisma.parents_guardiansGetPayload<object>;

function isoDate(value: Date | null): string | null {
  return value ? value.toISOString().slice(0, 10) : null;
}

function splitName(full: string) {
  const parts = full.trim().split(/\s+/);
  const first = parts.shift() ?? "";
  return { first_name: first, last_name: parts.length ? parts.join(" ") : null };
}

function guardianName(g: GuardianRow) {
  return `${g.first_name} ${g.last_name ?? ""}`.trim();
}

function parentDto(row: StudentRow, relationship: "father" | "mother") {
  const link = row.student_guardians.find(
    (l) => l.parents_guardians.relationship === relationship
  );
  if (!link) return null;
  const g = link.parents_guardians;
  return {
    id: g.id,
    name: guardianName(g),
    phone: g.phone,
    occupation: g.occupation,
    email: g.email,
    is_primary: link.is_primary,
  };
}

// The enrollment shown on the page: current year first
function currentEnrollment(row: StudentRow) {
  return (
    row.student_enrollments.find((e) => e.academic_years.is_current && e.status === "active") ??
    row.student_enrollments.find((e) => e.academic_years.is_current) ??
    null
  );
}

function toStudentDto(row: StudentRow) {
  const enrollment = currentEnrollment(row);
  const primary = row.student_guardians.find((l) => l.is_primary)?.parents_guardians;

  return {
    id: row.id,
    admission_no: row.admission_no,
    first_name: row.first_name,
    last_name: row.last_name ?? "",
    gender: row.gender,
    date_of_birth: isoDate(row.date_of_birth),
    blood_group: row.blood_group,
    phone: row.phone,
    email: row.email,
    address: row.address,
    admission_date: isoDate(row.admission_date),
    previous_result: row.previous_result,
    previous_percentage:
      row.previous_percentage != null ? Number(row.previous_percentage) : null,
    status: row.status,
    enrollment: enrollment
      ? {
          id: enrollment.id,
          academic_year_id: enrollment.academic_years.id,
          academic_year_name: enrollment.academic_years.name,
          class_id: enrollment.classes.id,
          class_name: enrollment.classes.name,
          section_id: enrollment.sections?.id ?? null,
          section_name: enrollment.sections?.name ?? null,
          roll_no: enrollment.roll_no,
          status: enrollment.status,
        }
      : null,
    father: parentDto(row, "father"),
    mother: parentDto(row, "mother"),
    guardian_email: primary?.email ?? null,
    login: row.users
      ? {
          username: row.users.username,
          status: row.users.status,
          last_login_at: row.users.last_login_at,
        }
      : null,
    created_at: row.created_at,
  };
}

export type StudentRecordDto = ReturnType<typeof toStudentDto>;

async function requireStudentRow(
  tx: Prisma.TransactionClient,
  schoolId: string,
  studentId: string
): Promise<StudentRow> {
  const row = await tx.students.findFirst({
    where: { id: studentId, school_id: schoolId },
    include: studentInclude,
  });

  if (!row) throw new StudentError(404, "Student not found");
  return row;
}

async function getCurrentYear(tx: Prisma.TransactionClient, schoolId: string) {
  return tx.academic_years.findFirst({
    where: { school_id: schoolId, is_current: true },
    select: { id: true, name: true, start_date: true, end_date: true, status: true },
  });
}

async function requireCurrentYear(tx: Prisma.TransactionClient, schoolId: string) {
  const year = await getCurrentYear(tx, schoolId);
  if (!year) {
    throw new StudentError(409, "Set up the current academic year first");
  }
  if (year.status === "completed") {
    throw new StudentError(409, `Academic year ${year.name} is completed`);
  }
  return year;
}

async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn();
    } catch (error) {
      const retryable =
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === "P2034" || error.code === "P2002");
      if (!retryable || attempt >= 3) throw error;
    }
  }
}

// ADM + year + running number: ADM2026001, ADM2026002...
async function nextAdmissionNo(tx: Prisma.TransactionClient, schoolId: string, year: number) {
  const prefix = `ADM${year}`;
  const rows = await tx.$queryRaw<{ next_no: number }[]>(Prisma.sql`
    SELECT (COALESCE(MAX(SUBSTRING(admission_no FROM ${prefix.length + 1}::integer)::integer), 0) + 1)::integer AS next_no
    FROM school_erp.students
    WHERE school_id = ${schoolId}::uuid
      AND admission_no ~ ${`^${prefix}[0-9]{1,9}$`}
  `);
  return `${prefix}${String(rows[0]?.next_no ?? 1).padStart(3, "0")}`;
}

// Numeric roll numbers only ("1", "2", ...); custom ones like "A-1" are skipped
const NUMERIC_ROLL = Prisma.sql`CASE WHEN roll_no ~ '^[0-9]{1,9}$' THEN roll_no::integer END`;

// Next roll no. in a section for the academic year: 1, 2, 3...
// Counts every enrollment (also inactive students), so a number is never reused.
async function nextRollNo(
  tx: Prisma.TransactionClient,
  schoolId: string,
  yearId: string,
  sectionId: string
) {
  const rows = await tx.$queryRaw<{ next_no: number }[]>(Prisma.sql`
    SELECT (COALESCE(MAX(${NUMERIC_ROLL}), 0) + 1)::integer AS next_no
    FROM school_erp.student_enrollments
    WHERE school_id = ${schoolId}::uuid
      AND academic_year_id = ${yearId}::uuid
      AND section_id = ${sectionId}::uuid
  `);
  return String(rows[0]?.next_no ?? 1);
}

// Next roll no. for every section at once (form options)
async function nextRollNoBySection(schoolId: string, yearId: string) {
  const rows = await prisma.$queryRaw<{ section_id: string; next_no: number }[]>(Prisma.sql`
    SELECT section_id::text AS section_id,
           (COALESCE(MAX(${NUMERIC_ROLL}), 0) + 1)::integer AS next_no
    FROM school_erp.student_enrollments
    WHERE school_id = ${schoolId}::uuid
      AND academic_year_id = ${yearId}::uuid
      AND section_id IS NOT NULL
    GROUP BY section_id
  `);
  return new Map(rows.map((r) => [r.section_id, String(r.next_no)]));
}

async function ensureAdmissionNoFree(
  tx: Prisma.TransactionClient,
  schoolId: string,
  admissionNo: string,
  excludeId?: string
) {
  const taken = await tx.students.findFirst({
    where: {
      school_id: schoolId,
      admission_no: { equals: admissionNo, mode: "insensitive" },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    select: { id: true },
  });
  if (taken) throw new StudentError(409, "This admission number is already used");
}

// ==========================================
// Student login account
// ==========================================
// users       -> username = first name (ritik, ritik2, ... when taken),
//                password  = admission no. (bcrypt hash stored)
// user_roles  -> the school's "student" role
// students.user_id links the two; every student page finds the student by it.

export type StudentCredentials = {
  username: string;
  password: string; // the admission no.; only the hash is stored
};

async function getStudentRoleId(tx: Prisma.TransactionClient, schoolId: string) {
  // Schools created by the super admin already have this role; older ones may not
  const role = await tx.roles.upsert({
    where: { school_id_role_code: { school_id: schoolId, role_code: "student" } },
    create: {
      school_id: schoolId,
      role_code: "student",
      role_name: "Student",
      is_system_role: true,
    },
    update: {},
    select: { id: true },
  });
  return role.id;
}

// "Ritik" -> "ritik"; letters and digits only ("Mary-Ann" -> "maryann")
function usernameBase(firstName: string) {
  const base = firstName
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  return base || "student";
}

// First name as the username; when taken (another student, a teacher...) add a
// number: ritik, ritik2, ritik3. Login matches usernames ignoring capitals, so check
// the same way. keepUsername: an existing login that already follows this rule.
async function pickStudentUsername(
  tx: Prisma.TransactionClient,
  schoolId: string,
  firstName: string,
  current?: { userId: string; username: string }
) {
  const base = usernameBase(firstName);
  const pattern = new RegExp(`^${base}([0-9]*)$`, "i");

  if (current && pattern.test(current.username)) return current.username;

  const rows = await tx.users.findMany({
    where: {
      school_id: schoolId,
      username: { startsWith: base, mode: "insensitive" },
      ...(current ? { id: { not: current.userId } } : {}),
    },
    select: { username: true },
  });
  const taken = new Set(rows.map((r) => r.username.toLowerCase()));

  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) {
    if (!taken.has(`${base}${n}`)) return `${base}${n}`;
  }
}

// users.email is required and unique per school. Use the student's own email when
// it is free; otherwise an internal address (the student logs in with the username).
async function loginEmail(
  tx: Prisma.TransactionClient,
  schoolId: string,
  studentEmail: string | null,
  admissionNo: string
) {
  if (studentEmail) {
    const taken = await tx.users.findFirst({
      where: { school_id: schoolId, email: { equals: studentEmail, mode: "insensitive" } },
      select: { id: true },
    });
    if (!taken) return studentEmail;
  }
  return `${admissionNo.toLowerCase().replace(/[^a-z0-9._-]/g, "")}@student.local`;
}

async function createStudentLogin(
  tx: Prisma.TransactionClient,
  schoolId: string,
  studentId: string
): Promise<StudentCredentials> {
  const student = await tx.students.findFirst({
    where: { id: studentId, school_id: schoolId },
    select: {
      id: true,
      campus_id: true,
      admission_no: true,
      first_name: true,
      last_name: true,
      email: true,
      phone: true,
      status: true,
      user_id: true,
    },
  });
  if (!student) throw new StudentError(404, "Student not found");
  if (student.user_id) throw new StudentError(409, "This student already has a login account");

  const username = await pickStudentUsername(tx, schoolId, student.first_name);
  const password = student.admission_no;

  const [roleId, email, passwordHash] = await Promise.all([
    getStudentRoleId(tx, schoolId),
    loginEmail(tx, schoolId, student.email, student.admission_no),
    hashPassword(password),
  ]);

  const user = await tx.users.create({
    data: {
      school_id: schoolId,
      campus_id: student.campus_id,
      username,
      email,
      phone: student.phone,
      full_name: `${student.first_name} ${student.last_name ?? ""}`.trim(),
      password_hash: passwordHash,
      status: student.status === "active" ? "active" : "inactive",
    },
    select: { id: true },
  });

  await tx.user_roles.create({
    data: { school_id: schoolId, user_id: user.id, role_id: roleId },
  });

  await tx.students.update({
    where: { school_id_id: { school_id: schoolId, id: studentId } },
    data: { user_id: user.id },
  });

  return { username, password };
}

// End every open session of a login (after a password reset or deactivation)
async function revokeSessions(tx: Prisma.TransactionClient, schoolId: string, userId: string) {
  await tx.user_sessions.updateMany({
    where: { school_id: schoolId, user_id: userId, revoked_at: null },
    data: { revoked_at: new Date() },
  });
}

// Create / update / unlink father or mother.
// undefined = leave as is, null = remove link, object = save.
async function saveParent(
  tx: Prisma.TransactionClient,
  schoolId: string,
  studentId: string,
  relationship: "father" | "mother",
  input: ParentInput | null | undefined
) {
  if (input === undefined) return;

  const link = await tx.student_guardians.findFirst({
    where: {
      school_id: schoolId,
      student_id: studentId,
      parents_guardians: { relationship },
    },
    select: { guardian_id: true },
  });

  if (input === null) {
    if (link) {
      await tx.student_guardians.delete({
        where: {
          school_id_student_id_guardian_id: {
            school_id: schoolId,
            student_id: studentId,
            guardian_id: link.guardian_id,
          },
        },
      });
    }
    return;
  }

  const names = splitName(input.name);
  const data = {
    ...names,
    // The column is NOT NULL: a parent without a phone is saved with an empty one
    phone: input.phone ?? "",
    occupation: input.occupation ?? null,
  };

  if (link) {
    await tx.parents_guardians.update({
      where: { school_id_id: { school_id: schoolId, id: link.guardian_id } },
      data,
    });
    return;
  }

  // Same parent already in the school (e.g. a sibling)? Reuse that record.
  // Only matched by phone, so a parent without one is always a new record.
  const existing = input.phone
    ? await tx.parents_guardians.findFirst({
        where: { school_id: schoolId, phone: input.phone, relationship },
        select: { id: true },
      })
    : null;

  const guardianId = existing
    ? (
        await tx.parents_guardians.update({
          where: { school_id_id: { school_id: schoolId, id: existing.id } },
          data,
          select: { id: true },
        })
      ).id
    : (
        await tx.parents_guardians.create({
          data: { school_id: schoolId, relationship, ...data },
          select: { id: true },
        })
      ).id;

  await tx.student_guardians.create({
    data: { school_id: schoolId, student_id: studentId, guardian_id: guardianId },
  });
}

// Father is the primary contact (else mother); guardian email is saved on them
async function syncPrimaryGuardian(
  tx: Prisma.TransactionClient,
  schoolId: string,
  studentId: string,
  guardianEmail: string | null | undefined
) {
  const links = await tx.student_guardians.findMany({
    where: { school_id: schoolId, student_id: studentId },
    include: { parents_guardians: { select: { id: true, relationship: true } } },
  });

  const primary =
    links.find((l) => l.parents_guardians.relationship === "father") ??
    links.find((l) => l.parents_guardians.relationship === "mother") ??
    links[0];

  for (const link of links) {
    const shouldBePrimary = link.guardian_id === primary?.guardian_id;
    if (link.is_primary !== shouldBePrimary) {
      await tx.student_guardians.update({
        where: {
          school_id_student_id_guardian_id: {
            school_id: schoolId,
            student_id: studentId,
            guardian_id: link.guardian_id,
          },
        },
        data: { is_primary: shouldBePrimary },
      });
    }
  }

  if (guardianEmail !== undefined) {
    if (primary) {
      await tx.parents_guardians.update({
        where: { school_id_id: { school_id: schoolId, id: primary.guardian_id } },
        data: { email: guardianEmail },
      });
    } else if (guardianEmail) {
      throw new StudentError(400, "Add father or mother details to save a guardian email");
    }
  }
}

// Class + section + roll no. for the current academic year
async function saveEnrollment(
  tx: Prisma.TransactionClient,
  schoolId: string,
  studentId: string,
  campusId: string | null,
  data: { class_id?: string; section_id?: string; roll_no?: string | null }
) {
  if (data.class_id === undefined && data.roll_no === undefined) return;

  const year = await requireCurrentYear(tx, schoolId);

  const existing = await tx.student_enrollments.findFirst({
    where: { school_id: schoolId, student_id: studentId, academic_year_id: year.id },
  });

  const classId = data.class_id ?? existing?.class_id;
  const sectionId = data.section_id ?? existing?.section_id;

  if (!classId || !sectionId) {
    throw new StudentError(400, "Select a class and section");
  }

  const rollNo = data.roll_no !== undefined ? data.roll_no : existing?.roll_no ?? null;

  const section = await validateClassSection(tx, schoolId, classId, sectionId, campusId);

  // Capacity counts only when the student moves into a new section
  const movingSection = existing?.section_id !== sectionId;
  await validateEnrollmentAvailability(
    tx,
    schoolId,
    year.id,
    sectionId,
    movingSection ? section.capacity : null,
    rollNo,
    existing?.id
  );

  if (existing) {
    await tx.student_enrollments.update({
      where: { school_id_id: { school_id: schoolId, id: existing.id } },
      data: { class_id: classId, section_id: sectionId, roll_no: rollNo },
    });
  } else {
    await tx.student_enrollments.create({
      data: {
        school_id: schoolId,
        student_id: studentId,
        academic_year_id: year.id,
        class_id: classId,
        section_id: sectionId,
        roll_no: rollNo,
        status: "active",
      },
    });
  }
}

// ==========================================
// 1. FORM OPTIONS
// ==========================================

export async function getStudentFormOptions(schoolId: string) {
  const year = await getCurrentYear(prisma, schoolId);

  const [classes, counts, nextRolls] = await Promise.all([
    prisma.classes.findMany({
      where: { school_id: schoolId, status: "active" },
      select: {
        id: true,
        name: true,
        sections: {
          where: { status: "active" },
          select: { id: true, name: true, capacity: true },
          orderBy: { name: "asc" },
        },
      },
      orderBy: [{ sort_order: "asc" }, { name: "asc" }],
    }),
    year
      ? prisma.student_enrollments.groupBy({
          by: ["section_id"],
          where: {
            school_id: schoolId,
            academic_year_id: year.id,
            status: "active",
            section_id: { not: null },
          },
          _count: { _all: true },
        })
      : Promise.resolve([]),
    year ? nextRollNoBySection(schoolId, year.id) : Promise.resolve(new Map<string, string>()),
  ]);

  const countBySection = new Map(counts.map((c) => [c.section_id, c._count._all]));

  return {
    current_academic_year: year
      ? {
          id: year.id,
          name: year.name,
          start_date: isoDate(year.start_date),
          end_date: isoDate(year.end_date),
        }
      : null,
    classes: classes.map((c) => ({
      id: c.id,
      name: c.name,
      sections: c.sections.map((s) => ({
        id: s.id,
        name: s.name,
        capacity: s.capacity,
        student_count: countBySection.get(s.id) ?? 0,
        next_roll_no: nextRolls.get(s.id) ?? "1",
      })),
    })),
    next_admission_no: await nextAdmissionNo(prisma, schoolId, new Date().getFullYear()),
    genders: STUDENT_GENDER_OPTIONS,
    statuses: STUDENT_STATUS_OPTIONS,
    blood_groups: STUDENT_BLOOD_GROUPS,
  };
}

// "Class 10" -> 10, used to sort classes in number order
function classSortOrder(name: string): number | null {
  const match = /\d+/.exec(name);
  return match ? Number(match[0]) : null;
}

export async function addClass(actor: CommunicationActor, name: string) {
  const schoolId = actor.schoolId;

  return prisma.$transaction(
    async (tx) => {
      const existing = await tx.classes.findFirst({
        where: { school_id: schoolId, name: { equals: name, mode: "insensitive" } },
        select: { id: true, name: true, status: true },
      });

      if (existing) {
        if (existing.status !== "active") {
          await tx.classes.update({
            where: { school_id_id: { school_id: schoolId, id: existing.id } },
            data: { status: "active" },
          });
        }
        return { id: existing.id, name: existing.name };
      }

      const created = await tx.classes.create({
        data: {
          school_id: schoolId,
          name,
          sort_order: classSortOrder(name),
          status: "active",
        },
        select: { id: true, name: true },
      });

      await createAuditLog(tx, actor, {
        action: "CREATE",
        module: "Classes & Sections",
        description: `Added class ${created.name}`,
        entity_type: "classes",
        entity_id: created.id,
      });

      return created;
    },
    { isolationLevel: "Serializable", timeout: 30000, maxWait: 10000 }
  );
}

export async function addSection(
  actor: CommunicationActor,
  data: { class_id: string; name: string; capacity?: number | null }
) {
  const schoolId = actor.schoolId;

  return prisma.$transaction(
    async (tx) => {
      const schoolClass = await tx.classes.findFirst({
        where: { id: data.class_id, school_id: schoolId, status: "active" },
        select: { id: true, name: true },
      });
      if (!schoolClass) throw new StudentError(404, "Class not found");

      const existing = await tx.sections.findFirst({
        where: {
          school_id: schoolId,
          class_id: data.class_id,
          name: { equals: data.name, mode: "insensitive" },
        },
        select: { id: true, name: true, capacity: true, status: true },
      });

      if (existing) {
        if (existing.status !== "active") {
          await tx.sections.update({
            where: { school_id_id: { school_id: schoolId, id: existing.id } },
            data: { status: "active" },
          });
        }
        return { id: existing.id, name: existing.name, capacity: existing.capacity };
      }

      const created = await tx.sections.create({
        data: {
          school_id: schoolId,
          class_id: data.class_id,
          name: data.name.toUpperCase(),
          capacity: data.capacity ?? null,
          status: "active",
        },
        select: { id: true, name: true, capacity: true },
      });

      await createAuditLog(tx, actor, {
        action: "CREATE",
        module: "Classes & Sections",
        description: `Added section ${schoolClass.name}-${created.name}`,
        entity_type: "sections",
        entity_id: created.id,
      });

      return created;
    },
    { isolationLevel: "Serializable", timeout: 30000, maxWait: 10000 }
  );
}

export async function addAcademicYear(
  actor: CommunicationActor,
  data: { name: string; start_date: string; end_date: string }
) {
  const schoolId = actor.schoolId;

  return prisma.$transaction(
    async (tx) => {
      const duplicate = await tx.academic_years.findFirst({
        where: { school_id: schoolId, name: { equals: data.name, mode: "insensitive" } },
        select: { id: true },
      });
      if (duplicate) throw new StudentError(409, "An academic year with this name already exists");

      const current = await getCurrentYear(tx, schoolId);

      const year = await tx.academic_years.create({
        data: {
          school_id: schoolId,
          name: data.name,
          start_date: toDate(data.start_date),
          end_date: toDate(data.end_date),
          status: "active",
          // The first year becomes the current one
          is_current: !current,
        },
        select: { id: true, name: true, is_current: true },
      });

      await createAuditLog(tx, actor, {
        action: "CREATE",
        module: "Academic Years",
        description: `Added academic year ${year.name}${year.is_current ? " (current)" : ""}`,
        entity_type: "academic_years",
        entity_id: year.id,
      });

      return year;
    },
    { isolationLevel: "Serializable", timeout: 30000, maxWait: 10000 }
  );
}

// ==========================================
// 2. LIST STUDENTS
// ==========================================

export async function getStudentRecords(schoolId: string, filters: StudentRecordQueryInput) {
  const year = await getCurrentYear(prisma, schoolId);

  const base: Prisma.studentsWhereInput = { school_id: schoolId };
  const where: Prisma.studentsWhereInput = {
    ...base,
    gender: filters.gender,
    status: filters.status,
  };

  if (filters.class_id || filters.section_id) {
    where.student_enrollments = {
      some: {
        academic_year_id: year?.id ?? "00000000-0000-0000-0000-000000000000",
        class_id: filters.class_id,
        section_id: filters.section_id,
      },
    };
  }

  if (filters.search) {
    const contains = { contains: filters.search, mode: "insensitive" as const };
    where.OR = [
      { first_name: contains },
      { last_name: contains },
      { admission_no: contains },
      { phone: { contains: filters.search } },
      {
        student_guardians: {
          some: {
            parents_guardians: {
              OR: [{ first_name: contains }, { last_name: contains }, { phone: { contains: filters.search } }],
            },
          },
        },
      },
    ];
  }

  // Run in parallel (not one transaction): far faster against a remote database
  const [rows, total, all, active, male, female] = await Promise.all([
    prisma.students.findMany({
      where,
      include: studentInclude,
      skip: (filters.page - 1) * filters.limit,
      take: filters.limit,
      orderBy: [{ created_at: "desc" }, { id: "asc" }],
    }),
    prisma.students.count({ where }),
    prisma.students.count({ where: base }),
    prisma.students.count({ where: { ...base, status: "active" } }),
    prisma.students.count({ where: { ...base, gender: "male" } }),
    prisma.students.count({ where: { ...base, gender: "female" } }),
  ]);

  return {
    students: rows.map(toStudentDto),
    stats: { total: all, active, male, female },
    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / filters.limit)),
    },
  };
}

// ==========================================
// 3. STUDENT DETAILS (+ attendance, fees, documents from their modules)
// ==========================================

export async function getStudentRecord(schoolId: string, studentId: string) {
  const row = await requireStudentRow(prisma, schoolId, studentId);
  const year = await getCurrentYear(prisma, schoolId);

  const [attendance, invoices, payments, documents] = await Promise.all([
    year
      ? prisma.student_attendance.groupBy({
          by: ["status"],
          where: { school_id: schoolId, student_id: studentId, academic_year_id: year.id },
          _count: { _all: true },
        })
      : Promise.resolve([]),
    prisma.student_invoices.aggregate({
      where: {
        school_id: schoolId,
        student_id: studentId,
        ...(year ? { academic_year_id: year.id } : {}),
        status: { notIn: ["cancelled", "void"] },
      },
      _sum: { total_amount: true },
    }),
    prisma.fee_payments.aggregate({
      where: {
        school_id: schoolId,
        student_id: studentId,
        status: "success",
        // Payments have no year column: use the academic year's dates
        ...(year ? { payment_date: { gte: year.start_date, lte: year.end_date } } : {}),
      },
      _sum: { amount: true },
    }),
    prisma.student_documents.findMany({
      where: { school_id: schoolId, student_id: studentId },
      select: { id: true, title: true, doc_type: true, created_at: true },
      orderBy: { created_at: "desc" },
    }),
  ]);

  const count = (status: string) =>
    attendance.find((a) => a.status === status)?._count._all ?? 0;
  const totalDays = attendance.reduce((sum, a) => sum + a._count._all, 0);
  const present = count("present") + count("late");

  const totalFee = Number(invoices._sum.total_amount ?? 0);
  const paidFee = Number(payments._sum.amount ?? 0);

  return {
    ...toStudentDto(row),
    attendance: {
      academic_year: year?.name ?? null,
      total_days: totalDays,
      present_days: present,
      absent_days: count("absent"),
      percentage: totalDays > 0 ? Math.round((present / totalDays) * 1000) / 10 : null,
    },
    fees: {
      academic_year: year?.name ?? null,
      total: totalFee,
      paid: paidFee,
      pending: Math.max(0, totalFee - paidFee),
    },
    documents,
  };
}

// ==========================================
// 4. CREATE STUDENT
// ==========================================

export async function createStudentRecord(actor: CommunicationActor, data: CreateStudentRecordInput) {
  const schoolId = actor.schoolId;

  const result = await withRetry(() =>
    prisma.$transaction(
      async (tx) => {
        const year = await requireCurrentYear(tx, schoolId);

        const admissionYear = data.admission_date
          ? Number(data.admission_date.slice(0, 4))
          : new Date().getFullYear();

        const admissionNo = data.admission_no ?? (await nextAdmissionNo(tx, schoolId, admissionYear));
        await ensureAdmissionNoFree(tx, schoolId, admissionNo);

        const student = await tx.students.create({
          data: {
            school_id: schoolId,
            admission_no: admissionNo,
            first_name: data.first_name,
            last_name: data.last_name ?? null,
            gender: data.gender,
            date_of_birth: data.date_of_birth ? toDate(data.date_of_birth) : null,
            blood_group: data.blood_group ?? null,
            phone: data.phone ?? null,
            email: data.email ?? null,
            address: data.address ?? null,
            admission_date: data.admission_date ? toDate(data.admission_date) : null,
            previous_result: data.previous_result ?? null,
            previous_percentage: data.previous_percentage ?? null,
            status: "active",
          },
          select: { id: true, campus_id: true },
        });

        // No roll no. given: next one in the section (1, 2, 3...)
        const rollNo = data.roll_no ?? (await nextRollNo(tx, schoolId, year.id, data.section_id));

        await saveEnrollment(tx, schoolId, student.id, student.campus_id, {
          class_id: data.class_id,
          section_id: data.section_id,
          roll_no: rollNo,
        });

        await saveParent(tx, schoolId, student.id, "father", data.father ?? null);
        await saveParent(tx, schoolId, student.id, "mother", data.mother ?? null);
        await syncPrimaryGuardian(tx, schoolId, student.id, data.guardian_email ?? null);

        // Enrolled while active; now apply the chosen status
        if (data.status !== "active") {
          await tx.students.update({
            where: { school_id_id: { school_id: schoolId, id: student.id } },
            data: { status: data.status },
          });
        }

        // Login account (username = first name, password = admission no.);
        // inactive students get an inactive login
        const credentials = await createStudentLogin(tx, schoolId, student.id);
        const username = credentials.username;

        const name = `${data.first_name} ${data.last_name ?? ""}`.trim();

        await createAuditLog(tx, actor, {
          action: "CREATE",
          module: AUDIT_MODULE,
          description: `Added student ${name} (${admissionNo}) for ${year.name} with login ${username}`,
          entity_type: "students",
          entity_id: student.id,
          new_values: {
            admission_no: admissionNo,
            name,
            class_id: data.class_id,
            section_id: data.section_id,
            roll_no: rollNo,
            username,
          },
        });

        return {
          student: toStudentDto(await requireStudentRow(tx, schoolId, student.id)),
          credentials,
        };
      },
      { isolationLevel: "Serializable", timeout: 30000, maxWait: 10000 }
    )
  );

  // The student record, plus the login to hand over
  return { ...result.student, credentials: result.credentials };
}

// ==========================================
// 4b. CREATE / RESET STUDENT LOGIN
// ==========================================
// No account yet (students added before logins existed): create one.
// Account exists: username back to the first-name rule, password back to the
// admission no., and every open session ends.

export async function issueStudentLogin(actor: CommunicationActor, studentId: string) {
  const schoolId = actor.schoolId;

  return withRetry(() =>
    prisma.$transaction(
      async (tx) => {
        const existing = await requireStudentRow(tx, schoolId, studentId);
        if (existing.status !== "active") {
          throw new StudentError(409, "Make the student Active before giving a login");
        }

        let credentials: StudentCredentials;
        let created: boolean;

        if (existing.user_id && existing.users) {
          const username = await pickStudentUsername(tx, schoolId, existing.first_name, {
            userId: existing.user_id,
            username: existing.users.username,
          });
          credentials = { username, password: existing.admission_no };
          created = false;
          await tx.users.update({
            where: { school_id_id: { school_id: schoolId, id: existing.user_id } },
            data: {
              username,
              password_hash: await hashPassword(credentials.password),
              password_changed_at: null,
              status: "active",
              updated_at: new Date(),
            },
          });
          await revokeSessions(tx, schoolId, existing.user_id);
        } else {
          credentials = await createStudentLogin(tx, schoolId, studentId);
          created = true;
        }

        await createAuditLog(tx, actor, {
          action: created ? "CREATE" : "UPDATE",
          module: AUDIT_MODULE,
          description: created
            ? `Created login ${credentials.username} for student ${existing.admission_no}`
            : `Reset login ${credentials.username} of student ${existing.admission_no}`,
          entity_type: "students",
          entity_id: studentId,
        });

        return { credentials, created };
      },
      { isolationLevel: "Serializable", timeout: 30000, maxWait: 10000 }
    )
  );
}

// ==========================================
// 5. UPDATE STUDENT
// ==========================================

export async function updateStudentRecord(
  actor: CommunicationActor,
  studentId: string,
  data: UpdateStudentRecordInput
) {
  const schoolId = actor.schoolId;

  return withRetry(() =>
    prisma.$transaction(
      async (tx) => {
        const existing = await requireStudentRow(tx, schoolId, studentId);

        if (data.admission_no && data.admission_no !== existing.admission_no) {
          await ensureAdmissionNoFree(tx, schoolId, data.admission_no, studentId);
          // The login keeps its password; Reset login sets it to the new admission no.
        }

        await tx.students.update({
          where: { school_id_id: { school_id: schoolId, id: studentId } },
          data: {
            admission_no: data.admission_no ?? undefined,
            first_name: data.first_name,
            last_name: data.last_name,
            gender: data.gender,
            date_of_birth:
              data.date_of_birth === undefined ? undefined : data.date_of_birth ? toDate(data.date_of_birth) : null,
            blood_group: data.blood_group,
            phone: data.phone,
            email: data.email,
            address: data.address,
            admission_date:
              data.admission_date === undefined ? undefined : data.admission_date ? toDate(data.admission_date) : null,
            previous_result: data.previous_result,
            previous_percentage: data.previous_percentage,
          },
        });

        // Class / section / roll changes need an active student
        if (data.class_id !== undefined || data.roll_no !== undefined) {
          if (existing.status !== "active" && data.status !== "active") {
            const enrollment = currentEnrollment(existing);
            const changed =
              (data.class_id !== undefined && data.class_id !== enrollment?.class_id) ||
              (data.section_id !== undefined && data.section_id !== enrollment?.section_id) ||
              (data.roll_no !== undefined && (data.roll_no ?? null) !== (enrollment?.roll_no ?? null));
            if (changed) {
              throw new StudentError(409, "Make the student Active before changing class, section or roll no.");
            }
          } else {
            await saveEnrollment(tx, schoolId, studentId, existing.campus_id, {
              class_id: data.class_id,
              section_id: data.section_id,
              roll_no: data.roll_no,
            });
          }
        }

        if (data.status !== undefined && data.status !== existing.status) {
          await tx.students.update({
            where: { school_id_id: { school_id: schoolId, id: studentId } },
            data: { status: data.status },
          });

          // Only active students can log in; leaving ends their open sessions
          if (existing.user_id) {
            const active = data.status === "active";
            await tx.users.update({
              where: { school_id_id: { school_id: schoolId, id: existing.user_id } },
              data: { status: active ? "active" : "inactive", updated_at: new Date() },
            });
            if (!active) await revokeSessions(tx, schoolId, existing.user_id);
          }
        }

        await saveParent(tx, schoolId, studentId, "father", data.father);
        await saveParent(tx, schoolId, studentId, "mother", data.mother);
        if (data.father !== undefined || data.mother !== undefined || data.guardian_email !== undefined) {
          await syncPrimaryGuardian(tx, schoolId, studentId, data.guardian_email);
        }

        await createAuditLog(tx, actor, {
          action: "UPDATE",
          module: AUDIT_MODULE,
          description: `Updated student ${existing.first_name} ${existing.last_name ?? ""} (${existing.admission_no})`.trim(),
          entity_type: "students",
          entity_id: studentId,
          new_values: { changed_fields: Object.keys(data) },
        });

        return toStudentDto(await requireStudentRow(tx, schoolId, studentId));
      },
      { isolationLevel: "Serializable", timeout: 30000, maxWait: 10000 }
    )
  );
}
