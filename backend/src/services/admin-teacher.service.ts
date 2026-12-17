// Admin > Teachers
//
// One teacher is stored in four tables (all inside one transaction):
//   users           -> login account (username = employee ID, bcrypt password)
//   user_roles      -> links the user to the school's "teacher" role
//   staff           -> employee record (staff_type = "teaching", staff_code = T001...)
//   teacher_profiles-> teacher-only details (subjects, experience, employment type,
//                      class teacher section)
// The optional photo is stored in file_assets and linked by staff.photo_file_id.

import { Prisma } from "@prisma/client";
import { randomInt } from "node:crypto";

import prisma from "../lib/prisma";
import { hashPassword } from "../utils/password";
import { StudentError, toDate } from "./student.service";
import { assignClassTeacherTx } from "./teacher.service";
import { ensureTeacherValuesAllowed } from "./teacher-options.service";
import { createAuditLog } from "./audit-log.service";
import type { CommunicationActor } from "./notification.service";

import {
  PHOTO_MAX_BYTES,
  type CreateTeacherInput,
  type UpdateTeacherInput,
  type TeacherQueryInput,
  type TeacherStatus,
} from "../validations/admin/admin-teacher.validation";

const AUDIT_MODULE = "Teacher Management";

// ==========================================
// Helpers
// ==========================================

const teacherInclude = {
  teacher_profiles: {
    include: {
      sections: {
        select: {
          id: true,
          name: true,
          classes: { select: { id: true, name: true } },
        },
      },
    },
  },
  users: {
    select: {
      id: true,
      username: true,
      status: true,
      last_login_at: true,
    },
  },
} satisfies Prisma.staffInclude;

type TeacherRow = Prisma.staffGetPayload<{
  include: typeof teacherInclude;
}>;

function isoDate(value: Date | null): string | null {
  return value ? value.toISOString().slice(0, 10) : null;
}

// Safe response shape (never includes password hashes or photo bytes)
function toTeacherDto(row: TeacherRow) {
  const profile = row.teacher_profiles;
  const section = profile?.sections ?? null;

  return {
    id: row.id,
    employee_id: row.staff_code,
    first_name: row.first_name,
    last_name: row.last_name ?? "",
    gender: row.gender,
    date_of_birth: isoDate(row.date_of_birth),
    blood_group: row.blood_group,
    phone: row.phone,
    email: row.email,
    address: row.address,
    city: row.city,
    state: row.state,
    postal_code: row.postal_code,
    emergency_contact_name: row.emergency_contact_name,
    emergency_contact_phone: row.emergency_contact_phone,
    designation: row.designation,
    department: row.department,
    qualification: row.qualification,
    subjects: profile?.subjects ?? [],
    experience_years:
      profile?.teaching_experience_years != null
        ? Number(profile.teaching_experience_years)
        : null,
    joining_date: isoDate(row.joining_date),
    employment_type: profile?.employment_type ?? null,
    class_teacher: section
      ? {
          section_id: section.id,
          section_name: section.name,
          class_id: section.classes.id,
          class_name: section.classes.name,
        }
      : null,
    status: row.status,
    // Changes whenever the photo changes, so the browser can cache it safely
    photo_id: row.photo_file_id,
    login: row.users
      ? {
          user_id: row.users.id,
          username: row.users.username,
          status: row.users.status,
          last_login_at: row.users.last_login_at,
        }
      : null,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export type TeacherDto = ReturnType<typeof toTeacherDto>;

async function requireTeacherRow(
  tx: Prisma.TransactionClient,
  schoolId: string,
  staffId: string
): Promise<TeacherRow> {
  const row = await tx.staff.findFirst({
    where: {
      id: staffId,
      school_id: schoolId,
      staff_type: "teaching",
    },
    include: teacherInclude,
  });

  if (!row) {
    throw new StudentError(404, "Teacher not found");
  }

  return row;
}

// Retry when two admins save at the same moment (serialization
// failure, or both picked the same next employee ID).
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

// Records still pointing at the teacher (attendance, timetable, ...)
// block a hard delete; explain that instead of a raw FK error.
function mapDeleteError(error: unknown): never {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2003"
  ) {
    throw new StudentError(
      409,
      "This teacher already has school records (attendance, timetable, marks, payroll...). Mark the teacher Inactive instead of deleting."
    );
  }
  throw error;
}

const UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const LOWER = "abcdefghijkmnpqrstuvwxyz";
const DIGITS = "23456789";
const SYMBOLS = "@#$%";

// Readable temporary password, e.g. "Kp7@xR2mQa"
function generatePassword(length = 10): string {
  const pick = (set: string) => set[randomInt(set.length)]!;
  const all = UPPER + LOWER + DIGITS;

  const chars = [pick(UPPER), pick(LOWER), pick(DIGITS), pick(SYMBOLS)];
  while (chars.length < length) chars.push(pick(all));

  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j]!, chars[i]!];
  }

  return chars.join("");
}

// Next employee ID for the school: T001, T002, ...
async function nextEmployeeId(
  tx: Prisma.TransactionClient,
  schoolId: string
): Promise<string> {
  const rows = await tx.$queryRaw<{ next_no: number }[]>(Prisma.sql`
    SELECT (COALESCE(MAX(SUBSTRING(staff_code FROM 2)::integer), 0) + 1)::integer AS next_no
    FROM school_erp.staff
    WHERE school_id = ${schoolId}::uuid
      AND staff_code ~ '^T[0-9]{1,9}$'
  `);

  const next = rows[0]?.next_no ?? 1;
  return `T${String(next).padStart(3, "0")}`;
}

async function getTeacherRoleId(
  tx: Prisma.TransactionClient,
  schoolId: string
): Promise<string> {
  // Schools created by the super admin already have this role;
  // create it for older schools that do not.
  const role = await tx.roles.upsert({
    where: {
      school_id_role_code: {
        school_id: schoolId,
        role_code: "teacher",
      },
    },
    create: {
      school_id: schoolId,
      role_code: "teacher",
      role_name: "Teacher",
      is_system_role: true,
    },
    update: {},
    select: { id: true },
  });

  return role.id;
}

async function getMainCampusId(
  tx: Prisma.TransactionClient,
  schoolId: string
): Promise<string | null> {
  const campus = await tx.campuses.findFirst({
    where: { school_id: schoolId },
    orderBy: [{ is_main: "desc" }, { created_at: "asc" }],
    select: { id: true },
  });

  return campus?.id ?? null;
}

// Email / phone / username must not belong to someone else
async function ensureUnique(
  tx: Prisma.TransactionClient,
  schoolId: string,
  values: { email?: string; phone?: string; username?: string },
  exclude: { staffId?: string; userId?: string | null } = {}
) {
  if (values.email) {
    const [user, staff] = await Promise.all([
      tx.users.findFirst({
        where: {
          school_id: schoolId,
          email: { equals: values.email, mode: "insensitive" },
          ...(exclude.userId ? { id: { not: exclude.userId } } : {}),
        },
        select: { id: true },
      }),
      tx.staff.findFirst({
        where: {
          school_id: schoolId,
          email: { equals: values.email, mode: "insensitive" },
          ...(exclude.staffId ? { id: { not: exclude.staffId } } : {}),
        },
        select: { id: true },
      }),
    ]);

    if (user || staff) {
      throw new StudentError(409, "This email is already used by another user");
    }
  }

  if (values.phone) {
    const staff = await tx.staff.findFirst({
      where: {
        school_id: schoolId,
        staff_type: "teaching",
        phone: values.phone,
        ...(exclude.staffId ? { id: { not: exclude.staffId } } : {}),
      },
      select: { id: true },
    });

    if (staff) {
      throw new StudentError(409, "Another teacher already has this phone number");
    }
  }

  if (values.username) {
    const user = await tx.users.findFirst({
      where: {
        school_id: schoolId,
        username: { equals: values.username, mode: "insensitive" },
      },
      select: { id: true },
    });

    if (user) {
      throw new StudentError(409, "This username is already taken");
    }
  }
}

function decodePhoto(dataUrl: string) {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(dataUrl);

  if (!match) {
    throw new StudentError(400, "Photo must be a JPEG, PNG or WebP image");
  }

  const mime = match[1]!;
  const data = Buffer.from(match[2]!, "base64");

  if (data.length === 0 || data.length > PHOTO_MAX_BYTES) {
    throw new StudentError(400, "Photo must be smaller than 300 KB");
  }

  // Check the real file signature, not only the declared type
  const valid =
    (mime === "image/jpeg" && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) ||
    (mime === "image/png" && data.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) ||
    (mime === "image/webp" &&
      data.subarray(0, 4).toString("ascii") === "RIFF" &&
      data.subarray(8, 12).toString("ascii") === "WEBP");

  if (!valid) {
    throw new StudentError(400, "Photo file is not a valid image");
  }

  return { mime, data };
}

async function savePhoto(
  tx: Prisma.TransactionClient,
  schoolId: string,
  actor: CommunicationActor,
  employeeId: string,
  dataUrl: string
): Promise<string> {
  const { mime, data } = decodePhoto(dataUrl);
  const ext = mime.split("/")[1] === "jpeg" ? "jpg" : mime.split("/")[1];

  const file = await tx.file_assets.create({
    data: {
      school_id: schoolId,
      uploaded_by_user_id: actor.userId,
      file_name: `teacher-${employeeId}.${ext}`,
      mime_type: mime,
      file_size: data.length,
      file_data: data,
    },
    select: { id: true },
  });

  return file.id;
}

// Applies a status change to the staff row and the login account
async function applyStatus(
  tx: Prisma.TransactionClient,
  schoolId: string,
  row: TeacherRow,
  status: TeacherStatus
) {
  if (status === "inactive" && row.status !== "inactive") {
    const [sections, subjects] = await Promise.all([
      tx.sections.count({
        where: { school_id: schoolId, class_teacher_staff_id: row.id },
      }),
      tx.class_subjects.count({
        where: {
          school_id: schoolId,
          teacher_staff_id: row.id,
          academic_years: { status: { not: "completed" } },
        },
      }),
    ]);

    if (sections > 0 || subjects > 0) {
      throw new StudentError(
        409,
        "Remove this teacher's class teacher and subject assignments before marking them Inactive"
      );
    }
  }

  if (row.user_id) {
    const userStatus = status === "inactive" ? "inactive" : "active";

    await tx.users.update({
      where: { school_id_id: { school_id: schoolId, id: row.user_id } },
      data: { status: userStatus, updated_at: new Date() },
    });

    // An inactive teacher is logged out everywhere
    if (userStatus === "inactive") {
      await tx.user_sessions.updateMany({
        where: { school_id: schoolId, user_id: row.user_id, revoked_at: null },
        data: { revoked_at: new Date() },
      });
    }
  }
}

// Makes `sectionId` (or nothing) the teacher's class-teacher section
async function syncClassTeacher(
  tx: Prisma.TransactionClient,
  schoolId: string,
  staffId: string,
  sectionId: string | null
) {
  const current = await tx.sections.findFirst({
    where: { school_id: schoolId, class_teacher_staff_id: staffId },
    select: { id: true },
  });

  if (current?.id === sectionId) return;

  if (current) {
    await assignClassTeacherTx(tx, schoolId, current.id, null);
  }

  if (sectionId) {
    await assignClassTeacherTx(tx, schoolId, sectionId, staffId);
  }
}

// ==========================================
// 1. LIST TEACHERS
// ==========================================

export async function getTeachers(
  schoolId: string,
  filters: TeacherQueryInput
) {
  const base: Prisma.staffWhereInput = {
    school_id: schoolId,
    staff_type: "teaching",
  };

  const where: Prisma.staffWhereInput = {
    ...base,
    status: filters.status,
    gender: filters.gender,
    designation: filters.designation,
    department: filters.department,
    ...(filters.subject
      ? { teacher_profiles: { subjects: { has: filters.subject } } }
      : {}),
  };

  if (filters.search) {
    const contains = { contains: filters.search, mode: "insensitive" as const };
    where.OR = [
      { first_name: contains },
      { last_name: contains },
      { staff_code: contains },
      { email: contains },
      { phone: { contains: filters.search } },
    ];
  }

  // Run in parallel (not one transaction): far faster against a remote database
  const [rows, total, all, active, male, female] = await Promise.all([
    prisma.staff.findMany({
      where,
      include: teacherInclude,
      skip: (filters.page - 1) * filters.limit,
      take: filters.limit,
      orderBy: [{ created_at: "desc" }, { id: "asc" }],
    }),
    prisma.staff.count({ where }),
    prisma.staff.count({ where: base }),
    prisma.staff.count({ where: { ...base, status: "active" } }),
    prisma.staff.count({ where: { ...base, gender: "male" } }),
    prisma.staff.count({ where: { ...base, gender: "female" } }),
  ]);

  return {
    teachers: rows.map(toTeacherDto),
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
// 2. GET ONE TEACHER
// ==========================================

export async function getTeacherById(schoolId: string, staffId: string) {
  return toTeacherDto(await requireTeacherRow(prisma, schoolId, staffId));
}

// ==========================================
// 3. GET TEACHER PHOTO
// ==========================================

export async function getTeacherPhoto(schoolId: string, staffId: string) {
  const row = await prisma.staff.findFirst({
    where: { id: staffId, school_id: schoolId, staff_type: "teaching" },
    select: { photo_file_id: true },
  });

  if (!row?.photo_file_id) {
    throw new StudentError(404, "Photo not found");
  }

  const file = await prisma.file_assets.findFirst({
    where: { id: row.photo_file_id, school_id: schoolId },
    select: { mime_type: true, file_data: true },
  });

  if (!file) {
    throw new StudentError(404, "Photo not found");
  }

  return { mimeType: file.mime_type, data: Buffer.from(file.file_data) };
}

// ==========================================
// 4. CREATE TEACHER (+ login account)
// ==========================================

export async function createTeacher(
  actor: CommunicationActor,
  data: CreateTeacherInput
) {
  const schoolId = actor.schoolId;
  const generatedPassword = !data.password;
  const password = data.password ?? generatePassword();

  // bcrypt is slow on purpose: do it outside the transaction
  const passwordHash = await hashPassword(password);

  const result = await withRetry(() =>
    prisma.$transaction(
      async (tx) => {
        await ensureUnique(tx, schoolId, {
          email: data.email,
          phone: data.phone,
          username: data.username,
        });

        // Designation / department / qualification / subjects must
        // come from the school's lists in the database
        await ensureTeacherValuesAllowed(tx, schoolId, data);

        const employeeId = await nextEmployeeId(tx, schoolId);
        const username = data.username ?? employeeId;

        if (!data.username) {
          await ensureUnique(tx, schoolId, { username });
        }

        const [roleId, campusId] = await Promise.all([
          getTeacherRoleId(tx, schoolId),
          getMainCampusId(tx, schoolId),
        ]);

        const fullName = `${data.first_name} ${data.last_name}`.trim();

        // 1) Login account
        const user = await tx.users.create({
          data: {
            school_id: schoolId,
            campus_id: campusId,
            username,
            email: data.email,
            phone: data.phone,
            full_name: fullName,
            password_hash: passwordHash,
            status: data.status === "inactive" ? "inactive" : "active",
          },
          select: { id: true },
        });

        // 2) Teacher role
        await tx.user_roles.create({
          data: { school_id: schoolId, user_id: user.id, role_id: roleId },
        });

        // 3) Photo (optional)
        const photoFileId = data.photo
          ? await savePhoto(tx, schoolId, actor, employeeId, data.photo)
          : null;

        // 4) Staff record
        const staff = await tx.staff.create({
          data: {
            school_id: schoolId,
            campus_id: campusId,
            user_id: user.id,
            staff_code: employeeId,
            staff_type: "teaching",
            status: data.status,
            first_name: data.first_name,
            last_name: data.last_name,
            gender: data.gender,
            date_of_birth: toDate(data.date_of_birth),
            blood_group: data.blood_group ?? null,
            phone: data.phone,
            email: data.email,
            address: data.address ?? null,
            city: data.city ?? null,
            state: data.state ?? null,
            postal_code: data.postal_code ?? null,
            emergency_contact_name: data.emergency_contact_name ?? null,
            emergency_contact_phone: data.emergency_contact_phone ?? null,
            designation: data.designation,
            department: data.department,
            qualification: data.qualification,
            joining_date: toDate(data.joining_date),
            photo_file_id: photoFileId,
          },
          select: { id: true },
        });

        // 5) Teacher profile
        await tx.teacher_profiles.create({
          data: {
            school_id: schoolId,
            staff_id: staff.id,
            subjects: data.subjects,
            employment_type: data.employment_type,
            teaching_experience_years: data.experience_years,
          },
        });

        // 6) Class teacher (optional)
        if (data.class_teacher_section_id) {
          await syncClassTeacher(tx, schoolId, staff.id, data.class_teacher_section_id);
        }

        await createAuditLog(tx, actor, {
          action: "CREATE",
          module: AUDIT_MODULE,
          description: `Added teacher ${fullName} (${employeeId}) with login ${username}`,
          entity_type: "staff",
          entity_id: staff.id,
          new_values: { employee_id: employeeId, name: fullName, username, email: data.email },
        });

        return {
          teacher: toTeacherDto(await requireTeacherRow(tx, schoolId, staff.id)),
          username,
        };
      },
      { isolationLevel: "Serializable", timeout: 30000, maxWait: 10000 }
    )
  );

  return {
    teacher: result.teacher,
    // Shown to the admin once; only the hash is stored
    credentials: {
      username: result.username,
      password: generatedPassword ? password : null,
      generated: generatedPassword,
    },
  };
}

// ==========================================
// 5. UPDATE TEACHER
// ==========================================

export async function updateTeacher(
  actor: CommunicationActor,
  staffId: string,
  data: UpdateTeacherInput
) {
  const schoolId = actor.schoolId;

  return withRetry(() =>
    prisma.$transaction(
      async (tx) => {
        const existing = await requireTeacherRow(tx, schoolId, staffId);

        await ensureUnique(
          tx,
          schoolId,
          { email: data.email, phone: data.phone },
          { staffId, userId: existing.user_id }
        );

        await ensureTeacherValuesAllowed(tx, schoolId, data, {
          designation: existing.designation,
          department: existing.department,
          qualification: existing.qualification,
          subjects: existing.teacher_profiles?.subjects ?? [],
        });

        if (data.status !== undefined && data.status !== existing.status) {
          // Clear the class teacher first if the form also removes it
          if (data.class_teacher_section_id === null) {
            await syncClassTeacher(tx, schoolId, staffId, null);
          }
          await applyStatus(tx, schoolId, existing, data.status);
        }

        let photoFileId: string | null | undefined;
        if (data.photo === null) {
          photoFileId = null;
        } else if (typeof data.photo === "string") {
          photoFileId = await savePhoto(tx, schoolId, actor, existing.staff_code, data.photo);
        }

        await tx.staff.update({
          where: { school_id_id: { school_id: schoolId, id: staffId } },
          data: {
            status: data.status,
            first_name: data.first_name,
            last_name: data.last_name,
            gender: data.gender,
            date_of_birth: data.date_of_birth ? toDate(data.date_of_birth) : undefined,
            blood_group: data.blood_group,
            phone: data.phone,
            email: data.email,
            address: data.address,
            city: data.city,
            state: data.state,
            postal_code: data.postal_code,
            emergency_contact_name: data.emergency_contact_name,
            emergency_contact_phone: data.emergency_contact_phone,
            designation: data.designation,
            department: data.department,
            qualification: data.qualification,
            joining_date: data.joining_date ? toDate(data.joining_date) : undefined,
            photo_file_id: photoFileId,
            updated_at: new Date(),
          },
        });

        // Old photo is no longer used by anyone
        if (photoFileId !== undefined && existing.photo_file_id) {
          await tx.file_assets.deleteMany({
            where: { school_id: schoolId, id: existing.photo_file_id },
          });
        }

        if (
          data.subjects !== undefined ||
          data.employment_type !== undefined ||
          data.experience_years !== undefined
        ) {
          const profile = {
            subjects: data.subjects,
            employment_type: data.employment_type,
            teaching_experience_years: data.experience_years,
          };

          await tx.teacher_profiles.upsert({
            where: { school_id_staff_id: { school_id: schoolId, staff_id: staffId } },
            create: { school_id: schoolId, staff_id: staffId, ...profile },
            update: profile,
          });
        }

        if (data.class_teacher_section_id !== undefined) {
          await syncClassTeacher(tx, schoolId, staffId, data.class_teacher_section_id);
        }

        // Keep the login account in step with the staff record
        if (existing.user_id) {
          const firstName = data.first_name ?? existing.first_name;
          const lastName = data.last_name ?? existing.last_name ?? "";

          await tx.users.update({
            where: { school_id_id: { school_id: schoolId, id: existing.user_id } },
            data: {
              full_name: `${firstName} ${lastName}`.trim(),
              email: data.email,
              phone: data.phone,
              updated_at: new Date(),
            },
          });
        }

        const changed = Object.keys(data).filter((key) => key !== "photo");

        await createAuditLog(tx, actor, {
          action: "UPDATE",
          module: AUDIT_MODULE,
          description: `Updated teacher ${existing.first_name} ${existing.last_name ?? ""} (${existing.staff_code})`.trim(),
          entity_type: "staff",
          entity_id: staffId,
          new_values: {
            changed_fields: data.photo !== undefined ? [...changed, "photo"] : changed,
          },
        });

        return toTeacherDto(await requireTeacherRow(tx, schoolId, staffId));
      },
      { isolationLevel: "Serializable", timeout: 30000, maxWait: 10000 }
    )
  );
}

// ==========================================
// 6. CHANGE STATUS (Active / Inactive / On Leave)
// ==========================================

export async function updateTeacherStatus(
  actor: CommunicationActor,
  staffId: string,
  status: TeacherStatus
) {
  const schoolId = actor.schoolId;

  return prisma.$transaction(
    async (tx) => {
      const existing = await requireTeacherRow(tx, schoolId, staffId);

      if (existing.status === status) {
        return toTeacherDto(existing);
      }

      await applyStatus(tx, schoolId, existing, status);

      await tx.staff.update({
        where: { school_id_id: { school_id: schoolId, id: staffId } },
        data: { status, updated_at: new Date() },
      });

      await createAuditLog(tx, actor, {
        action: "UPDATE",
        module: AUDIT_MODULE,
        description: `Changed status of teacher ${existing.staff_code} to ${status}`,
        entity_type: "staff",
        entity_id: staffId,
        old_values: { status: existing.status },
        new_values: { status },
      });

      return toTeacherDto(await requireTeacherRow(tx, schoolId, staffId));
    },
    { isolationLevel: "Serializable", timeout: 30000, maxWait: 10000 }
  );
}

// ==========================================
// 7. RESET LOGIN PASSWORD
// ==========================================

export async function resetTeacherPassword(
  actor: CommunicationActor,
  staffId: string
) {
  const schoolId = actor.schoolId;
  const password = generatePassword();
  const passwordHash = await hashPassword(password);

  return prisma.$transaction(async (tx) => {
    const existing = await requireTeacherRow(tx, schoolId, staffId);

    if (!existing.user_id || !existing.users) {
      throw new StudentError(409, "This teacher has no login account");
    }

    await tx.users.update({
      where: { school_id_id: { school_id: schoolId, id: existing.user_id } },
      data: { password_hash: passwordHash, password_changed_at: null, updated_at: new Date() },
    });

    // Old password sessions end
    await tx.user_sessions.updateMany({
      where: { school_id: schoolId, user_id: existing.user_id, revoked_at: null },
      data: { revoked_at: new Date() },
    });

    await createAuditLog(tx, actor, {
      action: "UPDATE",
      module: AUDIT_MODULE,
      description: `Reset login password of teacher ${existing.staff_code}`,
      entity_type: "staff",
      entity_id: staffId,
    });

    return {
      username: existing.users.username,
      password,
      generated: true,
    };
  }, { timeout: 30000, maxWait: 10000 });
}

// ==========================================
// 8. DELETE TEACHER
// ==========================================
// Only for teachers without school records. Otherwise use Inactive.

export async function deleteTeacher(
  actor: CommunicationActor,
  staffId: string
) {
  const schoolId = actor.schoolId;

  try {
    await prisma.$transaction(
      async (tx) => {
        const existing = await requireTeacherRow(tx, schoolId, staffId);

        // Free the class-teacher section first
        await syncClassTeacher(tx, schoolId, staffId, null);

        await tx.teacher_profiles.deleteMany({
          where: { school_id: schoolId, staff_id: staffId },
        });

        await tx.staff.delete({
          where: { school_id_id: { school_id: schoolId, id: staffId } },
        });

        if (existing.photo_file_id) {
          await tx.file_assets.deleteMany({
            where: { school_id: schoolId, id: existing.photo_file_id },
          });
        }

        if (existing.user_id) {
          await tx.user_sessions.deleteMany({
            where: { school_id: schoolId, user_id: existing.user_id },
          });
          await tx.user_roles.deleteMany({
            where: { school_id: schoolId, user_id: existing.user_id },
          });
          await tx.users.delete({
            where: { school_id_id: { school_id: schoolId, id: existing.user_id } },
          });
        }

        await createAuditLog(tx, actor, {
          action: "DELETE",
          module: AUDIT_MODULE,
          description: `Deleted teacher ${existing.first_name} ${existing.last_name ?? ""} (${existing.staff_code})`.trim(),
          entity_type: "staff",
          entity_id: staffId,
          old_values: {
            employee_id: existing.staff_code,
            email: existing.email,
            username: existing.users?.username ?? null,
          },
        });
      },
      { isolationLevel: "Serializable", timeout: 30000, maxWait: 10000 }
    );
  } catch (error) {
    mapDeleteError(error);
  }
}
