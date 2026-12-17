// ======================================================================
// ADD STAFF feature (non-teaching staff: accountant, librarian, driver...)
// All files of this feature:
//   Frontend page : frontend/src/pages/admin/addStaff.tsx      (route /admin/add-staff)
//   Frontend API  : frontend/api/addStaffApi.ts
//   Backend route : backend/src/routes/addStaff.routes.ts (API /api/admin/add-staff)
//   Controller    : backend/src/controllers/admin/addStaff.controller.ts
//   Service       : backend/src/services/addStaff.service.ts
//   Validation    : backend/src/validations/addStaff.validation.ts
// ======================================================================

// Admin > Staff (non-teaching staff: accountant, librarian, driver, peon, ...)
//
// One staff member is stored in these tables (one transaction):
//   staff      -> employee record (staff_type = "non_teaching", staff_code = S001...)
//   users      -> login account (only for roles with a dashboard:
//                 accountant, librarian). username = employee ID, bcrypt password
//   user_roles -> links the user to the school's "accountant" / "librarian" role
// The optional photo is stored in file_assets and linked by staff.photo_file_id.
//
// Staff roles:
//   Accountant, Librarian -> fixed in code (they have a dashboard login)
//   every other role      -> per school in staff_lookup_values
//                            (category "staff_role"), added by the admin
// The chosen role name is saved in staff.designation ("Driver", "Accountant"...).

import { Prisma } from "@prisma/client";
import { randomInt } from "node:crypto";

import prisma from "../lib/prisma";
import { hashPassword } from "../utils/password";
// StudentError = the project's common error class: handleAcademicError turns
// it into an HTTP status + message for every module (not student-specific).
import { StudentError } from "./student.service";
import { createAuditLog } from "./audit-log.service";
import type { CommunicationActor } from "./notification.service";

import {
  BLOOD_GROUPS,
  INDIAN_STATES,
  GENDER_OPTIONS,
  LOGIN_ROLES,
  PHOTO_MAX_BYTES,
  STAFF_ROLE_CATEGORY,
  STATUS_OPTIONS,
  loginRoleOf,
  type CreateStaffInput,
  type LoginRole,
  type StaffQueryInput,
  type StaffStatus,
  type UpdateStaffInput,
} from "../validations/admin/addStaff.validation";

// ==========================================
// Add Staff helpers (date, password, retry, campus, photo)
// ==========================================

// "2024-01-31" -> Date at midnight UTC
function toDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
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

const UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const LOWER = "abcdefghijkmnpqrstuvwxyz";
const DIGITS = "23456789";
const SYMBOLS = "@#$%";

// Readable temporary password for the staff login, e.g. "Kp7@xR2mQa"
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

// Saves the staff photo in file_assets, returns its id
async function saveStaffPhoto(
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
      file_name: `staff-${employeeId}.${ext}`,
      mime_type: mime,
      file_size: data.length,
      file_data: data,
    },
    select: { id: true },
  });

  return file.id;
}

const AUDIT_MODULE = "Staff Management";
const STAFF_TYPE = "non_teaching";

const ROLE_NAMES: Record<LoginRole, string> = {
  accountant: "Accountant",
  librarian: "Librarian",
};

// ==========================================
// Helpers
// ==========================================

const staffInclude = {
  users: {
    select: {
      id: true,
      username: true,
      status: true,
      last_login_at: true,
      user_roles: { select: { roles: { select: { role_code: true } } } },
    },
  },
} satisfies Prisma.staffInclude;

type StaffRow = Prisma.staffGetPayload<{ include: typeof staffInclude }>;

// Role of a saved staff member: the login role if they have one,
// otherwise the role name saved in staff.designation.
function roleOfRow(row: StaffRow): { value: string; label: string } {
  const codes = row.users?.user_roles.map((ur) => ur.roles.role_code) ?? [];
  const login = LOGIN_ROLES.find((r) => codes.includes(r.value));
  if (login) return { value: login.value, label: login.label };

  const name = row.designation ?? "";
  return { value: name, label: name || "-" };
}

function isoDate(value: Date | null): string | null {
  return value ? value.toISOString().slice(0, 10) : null;
}

// Safe response shape (never includes password hashes or photo bytes)
function toStaffDto(row: StaffRow) {
  const role = roleOfRow(row);

  return {
    id: row.id,
    employee_id: row.staff_code,
    staff_role: role.value,
    staff_role_label: role.label,
    has_dashboard: loginRoleOf(role.value) !== null,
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
    joining_date: isoDate(row.joining_date),
    status: row.status,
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

export type StaffDto = ReturnType<typeof toStaffDto>;

async function requireStaffRow(
  tx: Prisma.TransactionClient,
  schoolId: string,
  staffId: string
): Promise<StaffRow> {
  const row = await tx.staff.findFirst({
    where: { id: staffId, school_id: schoolId, staff_type: STAFF_TYPE },
    include: staffInclude,
  });

  if (!row) {
    throw new StudentError(404, "Staff member not found");
  }

  return row;
}

// Records still pointing at the staff member block a hard delete
function mapDeleteError(error: unknown): never {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2003"
  ) {
    throw new StudentError(
      409,
      "This staff member already has school records (attendance, payroll, fee or library entries...). Mark them Inactive instead of deleting."
    );
  }
  throw error;
}

// Next employee ID for non-teaching staff: S001, S002, ...
async function nextEmployeeId(
  tx: Prisma.TransactionClient,
  schoolId: string
): Promise<string> {
  const rows = await tx.$queryRaw<{ next_no: number }[]>(Prisma.sql`
    SELECT (COALESCE(MAX(SUBSTRING(staff_code FROM 2)::integer), 0) + 1)::integer AS next_no
    FROM school_erp.staff
    WHERE school_id = ${schoolId}::uuid
      AND staff_code ~ '^S[0-9]{1,9}$'
  `);

  const next = rows[0]?.next_no ?? 1;
  return `S${String(next).padStart(3, "0")}`;
}

async function getRoleId(
  tx: Prisma.TransactionClient,
  schoolId: string,
  roleCode: LoginRole
): Promise<string> {
  // New schools already have these roles; create them for older schools.
  const role = await tx.roles.upsert({
    where: { school_id_role_code: { school_id: schoolId, role_code: roleCode } },
    create: {
      school_id: schoolId,
      role_code: roleCode,
      role_name: ROLE_NAMES[roleCode],
      is_system_role: true,
    },
    update: {},
    select: { id: true },
  });

  return role.id;
}

// Email / phone / username must not belong to someone else
async function ensureUnique(
  tx: Prisma.TransactionClient,
  schoolId: string,
  values: { email?: string | null; phone?: string; username?: string },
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
        staff_type: STAFF_TYPE,
        phone: values.phone,
        ...(exclude.staffId ? { id: { not: exclude.staffId } } : {}),
      },
      select: { id: true },
    });

    if (staff) {
      throw new StudentError(409, "Another staff member already has this phone number");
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

// Keeps the login account in step with the staff status
async function applyStatus(
  tx: Prisma.TransactionClient,
  schoolId: string,
  row: StaffRow,
  status: StaffStatus
) {
  if (!row.user_id) return;

  const userStatus = status === "inactive" ? "inactive" : "active";

  await tx.users.update({
    where: { school_id_id: { school_id: schoolId, id: row.user_id } },
    data: { status: userStatus, updated_at: new Date() },
  });

  // An inactive staff member is logged out everywhere
  if (userStatus === "inactive") {
    await tx.user_sessions.updateMany({
      where: { school_id: schoolId, user_id: row.user_id, revoked_at: null },
      data: { revoked_at: new Date() },
    });
  }
}

// Staff role filter -> where clause on the saved designation
function roleWhere(role: string): Prisma.staffWhereInput {
  const login = LOGIN_ROLES.find((r) => r.value === loginRoleOf(role));
  return { designation: { equals: login ? login.label : role, mode: "insensitive" } };
}

// The school's own roles from the database (Driver, Peon, ...)
async function getSchoolStaffRoles(
  tx: Prisma.TransactionClient,
  schoolId: string
) {
  return tx.staff_lookup_values.findMany({
    where: { school_id: schoolId, category: STAFF_ROLE_CATEGORY, is_active: true },
    select: { id: true, name: true },
    orderBy: [{ sort_order: "asc" }, { name: "asc" }],
  });
}

// ==========================================
// 0. FORM OPTIONS  (GET /api/admin/add-staff/form-options)
// ==========================================

export async function getStaffFormOptions(schoolId: string) {
  const schoolRoles = await getSchoolStaffRoles(prisma, schoolId);

  return {
    staff_roles: [
      ...LOGIN_ROLES.map((r) => ({ id: null, value: r.value, label: r.label, has_dashboard: true })),
      ...schoolRoles.map((r) => ({ id: r.id, value: r.name, label: r.name, has_dashboard: false })),
    ],
    genders: GENDER_OPTIONS,
    statuses: STATUS_OPTIONS,
    blood_groups: BLOOD_GROUPS,
    states: INDIAN_STATES,
  };
}

// ==========================================
// 0b. ADD A NEW ROLE  (POST /api/admin/add-staff/roles  { name })
// ==========================================
// Saves the role in the school's list (or reactivates / returns an existing one).

export async function addStaffRole(actor: CommunicationActor, name: string) {
  const schoolId = actor.schoolId;

  if (loginRoleOf(name)) {
    throw new StudentError(409, `"${name}" is already in the list (it has its own dashboard login)`);
  }

  return prisma.$transaction(
    async (tx) => {
      const existing = await tx.staff_lookup_values.findFirst({
        where: {
          school_id: schoolId,
          category: STAFF_ROLE_CATEGORY,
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
        where: { school_id: schoolId, category: STAFF_ROLE_CATEGORY },
        _max: { sort_order: true },
      });

      const role = await tx.staff_lookup_values.create({
        data: {
          school_id: schoolId,
          category: STAFF_ROLE_CATEGORY,
          name,
          sort_order: (last._max.sort_order ?? 0) + 10,
        },
        select: { id: true, name: true },
      });

      await createAuditLog(tx, actor, {
        action: "CREATE",
        module: AUDIT_MODULE,
        description: `Added staff role "${role.name}"`,
        entity_type: "staff_lookup_values",
        entity_id: role.id,
      });

      return role;
    },
    { isolationLevel: "Serializable", timeout: 30000, maxWait: 10000 }
  );
}

// Role name to save in staff.designation. Login roles use their fixed label;
// any other role must be in the school's list in the database.
async function resolveRoleName(
  tx: Prisma.TransactionClient,
  schoolId: string,
  role: string
): Promise<string> {
  const login = LOGIN_ROLES.find((r) => r.value === loginRoleOf(role));
  if (login) return login.label;

  const found = await tx.staff_lookup_values.findFirst({
    where: {
      school_id: schoolId,
      category: STAFF_ROLE_CATEGORY,
      is_active: true,
      name: { equals: role, mode: "insensitive" },
    },
    select: { name: true },
  });

  if (!found) {
    throw new StudentError(400, `"${role}" is not in this school's staff role list`);
  }

  return found.name;
}

// ==========================================
// 1. LIST STAFF
// ==========================================

export async function getStaffList(schoolId: string, filters: StaffQueryInput) {
  const base: Prisma.staffWhereInput = {
    school_id: schoolId,
    staff_type: STAFF_TYPE,
  };

  const and: Prisma.staffWhereInput[] = [];
  if (filters.staff_role) and.push(roleWhere(filters.staff_role));

  if (filters.search) {
    const contains = { contains: filters.search, mode: "insensitive" as const };
    and.push({
      OR: [
        { first_name: contains },
        { last_name: contains },
        { staff_code: contains },
        { email: contains },
        { designation: contains },
        { phone: { contains: filters.search } },
      ],
    });
  }

  const where: Prisma.staffWhereInput = {
    ...base,
    status: filters.status,
    gender: filters.gender,
    ...(and.length ? { AND: and } : {}),
  };

  const [rows, total, all, active, withLogin, inactive] = await Promise.all([
    prisma.staff.findMany({
      where,
      include: staffInclude,
      skip: (filters.page - 1) * filters.limit,
      take: filters.limit,
      orderBy: [{ created_at: "desc" }, { id: "asc" }],
    }),
    prisma.staff.count({ where }),
    prisma.staff.count({ where: base }),
    prisma.staff.count({ where: { ...base, status: "active" } }),
    prisma.staff.count({ where: { ...base, user_id: { not: null } } }),
    prisma.staff.count({ where: { ...base, status: "inactive" } }),
  ]);

  return {
    staff: rows.map(toStaffDto),
    stats: { total: all, active, with_login: withLogin, inactive },
    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / filters.limit)),
    },
  };
}

// ==========================================
// 2. GET ONE / PHOTO
// ==========================================

export async function getStaffById(schoolId: string, staffId: string) {
  return toStaffDto(await requireStaffRow(prisma, schoolId, staffId));
}

export async function getStaffPhoto(schoolId: string, staffId: string) {
  const row = await prisma.staff.findFirst({
    where: { id: staffId, school_id: schoolId, staff_type: STAFF_TYPE },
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
// 3. CREATE STAFF (+ login account for accountant / librarian)
// ==========================================

export async function createStaff(actor: CommunicationActor, data: CreateStaffInput) {
  const schoolId = actor.schoolId;
  const loginRole = loginRoleOf(data.staff_role);

  // bcrypt is slow on purpose: do it outside the transaction
  const password = loginRole ? generatePassword() : null;
  const passwordHash = password ? await hashPassword(password) : null;

  const result = await withRetry(() =>
    prisma.$transaction(
      async (tx) => {
        // Role must be Accountant / Librarian or one of the school's roles
        const designation = await resolveRoleName(tx, schoolId, data.staff_role);

        await ensureUnique(tx, schoolId, { email: data.email, phone: data.phone });

        const employeeId = await nextEmployeeId(tx, schoolId);
        const campusId = await getMainCampusId(tx, schoolId);
        const fullName = `${data.first_name} ${data.last_name ?? ""}`.trim();

        // 1) Login account (only roles with a dashboard)
        let userId: string | null = null;
        let username: string | null = null;

        if (loginRole && passwordHash) {
          username = employeeId;
          await ensureUnique(tx, schoolId, { username });

          const user = await tx.users.create({
            data: {
              school_id: schoolId,
              campus_id: campusId,
              username,
              email: data.email!,
              phone: data.phone,
              full_name: fullName,
              password_hash: passwordHash,
              status: data.status === "inactive" ? "inactive" : "active",
            },
            select: { id: true },
          });

          await tx.user_roles.create({
            data: {
              school_id: schoolId,
              user_id: user.id,
              role_id: await getRoleId(tx, schoolId, loginRole),
            },
          });

          userId = user.id;
        }

        // 2) Photo (optional)
        const photoFileId = data.photo
          ? await saveStaffPhoto(tx, schoolId, actor, employeeId, data.photo)
          : null;

        // 3) Staff record
        const staff = await tx.staff.create({
          data: {
            school_id: schoolId,
            campus_id: campusId,
            user_id: userId,
            staff_code: employeeId,
            staff_type: STAFF_TYPE,
            status: data.status,
            first_name: data.first_name,
            last_name: data.last_name ?? null,
            gender: data.gender,
            date_of_birth: toDate(data.date_of_birth),
            blood_group: data.blood_group ?? null,
            phone: data.phone,
            email: data.email ?? null,
            address: data.address ?? null,
            city: data.city ?? null,
            state: data.state ?? null,
            postal_code: data.postal_code ?? null,
            emergency_contact_name: data.emergency_contact_name ?? null,
            emergency_contact_phone: data.emergency_contact_phone ?? null,
            designation,
            department: data.department ?? null,
            qualification: data.qualification ?? null,
            joining_date: toDate(data.joining_date),
            photo_file_id: photoFileId,
          },
          select: { id: true },
        });

        await createAuditLog(tx, actor, {
          action: "CREATE",
          module: AUDIT_MODULE,
          description: username
            ? `Added ${designation} ${fullName} (${employeeId}) with login ${username}`
            : `Added ${designation} ${fullName} (${employeeId})`,
          entity_type: "staff",
          entity_id: staff.id,
          new_values: {
            employee_id: employeeId,
            name: fullName,
            role: data.staff_role,
            username,
            email: data.email ?? null,
          },
        });

        return {
          staff: toStaffDto(await requireStaffRow(tx, schoolId, staff.id)),
          username,
        };
      },
      { isolationLevel: "Serializable", timeout: 30000, maxWait: 10000 }
    )
  );

  return {
    staff: result.staff,
    // Shown to the admin once; only the hash is stored
    credentials:
      result.username && password
        ? { username: result.username, password, generated: true }
        : null,
  };
}

// ==========================================
// 4. UPDATE STAFF
// ==========================================

export async function updateStaff(
  actor: CommunicationActor,
  staffId: string,
  data: UpdateStaffInput
) {
  const schoolId = actor.schoolId;

  return withRetry(() =>
    prisma.$transaction(
      async (tx) => {
        const existing = await requireStaffRow(tx, schoolId, staffId);

        // users.email cannot be empty for someone who logs in
        if (existing.user_id && data.email === null) {
          throw new StudentError(400, "Email is required for staff who have a login account");
        }

        await ensureUnique(
          tx,
          schoolId,
          { email: data.email, phone: data.phone },
          { staffId, userId: existing.user_id }
        );

        if (data.status !== undefined && data.status !== existing.status) {
          await applyStatus(tx, schoolId, existing, data.status);
        }

        let photoFileId: string | null | undefined;
        if (data.photo === null) {
          photoFileId = null;
        } else if (typeof data.photo === "string") {
          photoFileId = await saveStaffPhoto(tx, schoolId, actor, existing.staff_code, data.photo);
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

        // Keep the login account in step with the staff record
        if (existing.user_id) {
          const firstName = data.first_name ?? existing.first_name;
          const lastName =
            data.last_name !== undefined ? data.last_name ?? "" : existing.last_name ?? "";

          await tx.users.update({
            where: { school_id_id: { school_id: schoolId, id: existing.user_id } },
            data: {
              full_name: `${firstName} ${lastName}`.trim(),
              email: data.email ?? undefined,
              phone: data.phone,
              updated_at: new Date(),
            },
          });
        }

        const changed = Object.keys(data).filter((key) => key !== "photo");

        await createAuditLog(tx, actor, {
          action: "UPDATE",
          module: AUDIT_MODULE,
          description: `Updated staff ${existing.first_name} ${existing.last_name ?? ""} (${existing.staff_code})`.replace(/\s+\(/, " ("),
          entity_type: "staff",
          entity_id: staffId,
          new_values: {
            changed_fields: data.photo !== undefined ? [...changed, "photo"] : changed,
          },
        });

        return toStaffDto(await requireStaffRow(tx, schoolId, staffId));
      },
      { isolationLevel: "Serializable", timeout: 30000, maxWait: 10000 }
    )
  );
}

// ==========================================
// 5. CHANGE STATUS
// ==========================================

export async function updateStaffStatus(
  actor: CommunicationActor,
  staffId: string,
  status: StaffStatus
) {
  const schoolId = actor.schoolId;

  return prisma.$transaction(
    async (tx) => {
      const existing = await requireStaffRow(tx, schoolId, staffId);

      if (existing.status === status) {
        return toStaffDto(existing);
      }

      await applyStatus(tx, schoolId, existing, status);

      await tx.staff.update({
        where: { school_id_id: { school_id: schoolId, id: staffId } },
        data: { status, updated_at: new Date() },
      });

      await createAuditLog(tx, actor, {
        action: "UPDATE",
        module: AUDIT_MODULE,
        description: `Changed status of staff ${existing.staff_code} to ${status}`,
        entity_type: "staff",
        entity_id: staffId,
        old_values: { status: existing.status },
        new_values: { status },
      });

      return toStaffDto(await requireStaffRow(tx, schoolId, staffId));
    },
    { isolationLevel: "Serializable", timeout: 30000, maxWait: 10000 }
  );
}

// ==========================================
// 6. RESET LOGIN PASSWORD
// ==========================================

export async function resetStaffPassword(actor: CommunicationActor, staffId: string) {
  const schoolId = actor.schoolId;
  const password = generatePassword();
  const passwordHash = await hashPassword(password);

  return prisma.$transaction(async (tx) => {
    const existing = await requireStaffRow(tx, schoolId, staffId);

    if (!existing.user_id || !existing.users) {
      throw new StudentError(409, "This staff member has no login account");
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
      description: `Reset login password of staff ${existing.staff_code}`,
      entity_type: "staff",
      entity_id: staffId,
    });

    return { username: existing.users.username, password, generated: true };
  }, { timeout: 30000, maxWait: 10000 });
}

// ==========================================
// 7. DELETE STAFF
// ==========================================
// Only for staff without school records. Otherwise use Inactive.

export async function deleteStaff(actor: CommunicationActor, staffId: string) {
  const schoolId = actor.schoolId;

  try {
    await prisma.$transaction(
      async (tx) => {
        const existing = await requireStaffRow(tx, schoolId, staffId);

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
          description: `Deleted staff ${existing.first_name} ${existing.last_name ?? ""} (${existing.staff_code})`.replace(/\s+\(/, " ("),
          entity_type: "staff",
          entity_id: staffId,
          old_values: {
            employee_id: existing.staff_code,
            designation: existing.designation,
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
