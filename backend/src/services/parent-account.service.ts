// ======================================================================
// Admin > Parents: login accounts for the parent dashboard
//
//   Parent records (parents_guardians) are linked to their children by
//   student_guardians. Father / mother are already saved when the admin adds a
//   student; this service gives them (or a new parent) a login:
//     username  = P001, P002, ... (school-wide)
//     password  = generated, returned to the admin ONCE, stored as a bcrypt hash
//     role      = parent  -> the login opens /parentdashboard
//   The parent dashboard shows only the children linked here.
// ======================================================================

import { Prisma } from "@prisma/client";
import { randomInt } from "node:crypto";

import prisma from "../lib/prisma";
import { hashPassword } from "../utils/password";
import { StudentError } from "./student.service";
import { createAuditLog } from "./audit-log.service";
import { getParentById } from "./parent.service";
import type { CommunicationActor } from "./notification.service";
import type {
  CreateParentAccountInput,
  CreateParentLoginInput,
  LinkChildrenInput,
  LoginStatusInput,
} from "../validations/parent/parent-account.validation";

const AUDIT_MODULE = "Parent Management";

export type ParentCredentials = { username: string; password: string; generated: true };

// ---------- helpers ----------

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

// Two admins saving at once: serialization failure / same next username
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

const TX_OPTIONS = { isolationLevel: "Serializable" as const, timeout: 30000, maxWait: 10000 };

const fullName = (p: { first_name: string; last_name: string | null }) =>
  `${p.first_name} ${p.last_name ?? ""}`.trim();

// Next parent username: P001, P002, ...
async function nextParentUsername(tx: Prisma.TransactionClient, schoolId: string) {
  const rows = await tx.$queryRaw<{ next_no: number }[]>(Prisma.sql`
    SELECT (COALESCE(MAX(SUBSTRING(username FROM 2)::integer), 0) + 1)::integer AS next_no
    FROM school_erp.users
    WHERE school_id = ${schoolId}::uuid
      AND username ~ '^P[0-9]{1,9}$'
  `);
  return `P${String(rows[0]?.next_no ?? 1).padStart(3, "0")}`;
}

async function parentRoleId(tx: Prisma.TransactionClient, schoolId: string) {
  const role = await tx.roles.upsert({
    where: { school_id_role_code: { school_id: schoolId, role_code: "parent" } },
    create: { school_id: schoolId, role_code: "parent", role_name: "Parent", is_system_role: true },
    update: {},
    select: { id: true },
  });
  return role.id;
}

async function mainCampusId(tx: Prisma.TransactionClient, schoolId: string) {
  const campus = await tx.campuses.findFirst({
    where: { school_id: schoolId },
    orderBy: [{ is_main: "desc" }, { created_at: "asc" }],
    select: { id: true },
  });
  return campus?.id ?? null;
}

// Every user needs a unique email; a parent without one gets a school-local address
async function loginEmail(
  tx: Prisma.TransactionClient,
  schoolId: string,
  username: string,
  email: string | null | undefined
) {
  if (email) {
    const taken = await tx.users.findFirst({
      where: { school_id: schoolId, email: { equals: email, mode: "insensitive" } },
      select: { id: true },
    });
    if (taken) throw new StudentError(409, "This email is already used by another login. Use a different email or leave it empty.");
    return email;
  }
  const school = await tx.schools.findUniqueOrThrow({ where: { id: schoolId }, select: { school_code: true } });
  const code = school.school_code.toLowerCase().replace(/[^a-z0-9-]/g, "");
  return `${username.toLowerCase()}@parents.${code || "school"}.local`;
}

// Creates the users row + parent role and links it to the parent record
async function createLogin(
  tx: Prisma.TransactionClient,
  schoolId: string,
  parent: { id: string; first_name: string; last_name: string | null; phone: string },
  email: string | null | undefined,
  passwordHash: string
) {
  const username = await nextParentUsername(tx, schoolId);
  const user = await tx.users.create({
    data: {
      school_id: schoolId,
      campus_id: await mainCampusId(tx, schoolId),
      username,
      email: await loginEmail(tx, schoolId, username, email),
      phone: parent.phone || null,
      full_name: fullName(parent),
      password_hash: passwordHash,
      status: "active",
    },
    select: { id: true },
  });
  await tx.user_roles.create({
    data: { school_id: schoolId, user_id: user.id, role_id: await parentRoleId(tx, schoolId) },
  });
  await tx.parents_guardians.update({
    where: { school_id_id: { school_id: schoolId, id: parent.id } },
    data: { user_id: user.id },
  });
  return username;
}

async function requireStudents(tx: Prisma.TransactionClient, schoolId: string, ids: string[]) {
  const found = await tx.students.findMany({
    where: { school_id: schoolId, id: { in: ids } },
    select: { id: true, admission_no: true, first_name: true, last_name: true },
  });
  if (found.length !== ids.length) throw new StudentError(400, "One or more children were not found in this school");
  return found;
}

async function requireParentRow(tx: Prisma.TransactionClient, schoolId: string, parentId: string) {
  const parent = await tx.parents_guardians.findUnique({
    where: { school_id_id: { school_id: schoolId, id: parentId } },
    select: {
      id: true, first_name: true, last_name: true, phone: true, email: true, user_id: true,
      users: { select: { id: true, username: true, status: true } },
    },
  });
  if (!parent) throw new StudentError(404, "Parent not found");
  return parent;
}

// ---------- matching a new parent with the child's admission details ----------

const normText = (value: string | null | undefined) =>
  (value ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const normPhone = (value: string | null | undefined) => (value ?? "").replace(/\D/g, "").slice(-10);

type ChildForMatch = {
  id: string;
  admission_no: string;
  first_name: string;
  last_name: string | null;
  phone: string | null;
  address: string | null;
  student_guardians: {
    parents_guardians: {
      id: string; relationship: string | null; first_name: string; last_name: string | null;
      phone: string; user_id: string | null;
    };
  }[];
};

// A parent is linked to a child only when name and phone match what was saved
// at the child's admission (nothing else is compared):
//   father / mother -> the child's saved father / mother (name + phone),
//                      phone falls back to the child's phone when none was saved
//   guardian / other -> phone of the child or of a saved parent
// Name: the first name must match; a last name, when typed, must match too.
// Returns the child's saved father / mother record to reuse (null for others).
function nameMatches(saved: { first_name: string; last_name: string | null }, data: CreateParentAccountInput) {
  if (!data.last_name) return normText(saved.first_name) === normText(data.first_name);
  return normText(fullName(saved)) === normText(`${data.first_name} ${data.last_name}`);
}

function matchChild(child: ChildForMatch, data: CreateParentAccountInput) {
  const wrong: string[] = [];
  const phone = normPhone(data.phone);
  const guardians = child.student_guardians.map((l) => l.parents_guardians);
  let saved: ChildForMatch["student_guardians"][number]["parents_guardians"] | null = null;

  if (data.relationship === "father" || data.relationship === "mother") {
    saved = guardians.find((g) => g.relationship === data.relationship) ?? null;
    if (!saved) {
      return { saved: null, wrong: [`no ${data.relationship} is saved for this child`] };
    }
    if (!nameMatches(saved, data)) wrong.push("name");
    const savedPhone = normPhone(saved.phone) || normPhone(child.phone);
    if (savedPhone !== phone) wrong.push("phone");
  } else {
    const phones = [child.phone, ...guardians.map((g) => g.phone)].map(normPhone).filter(Boolean);
    if (!phones.includes(phone)) wrong.push("phone");
  }

  return { saved, wrong };
}

async function linkStudents(tx: Prisma.TransactionClient, schoolId: string, parentId: string, studentIds: string[]) {
  await tx.student_guardians.createMany({
    data: studentIds.map((student_id) => ({ school_id: schoolId, student_id, guardian_id: parentId })),
    skipDuplicates: true,
  });
}

// ==========================================
// 1. NEW PARENT (+ children, + login)
// ==========================================

export async function createParentAccount(actor: CommunicationActor, data: CreateParentAccountInput) {
  const schoolId = actor.schoolId;
  const password = data.create_login ? generatePassword() : null;
  // bcrypt is slow on purpose: outside the transaction
  const passwordHash = password ? await hashPassword(password) : null;

  const result = await withRetry(() =>
    prisma.$transaction(async (tx) => {
      const children: ChildForMatch[] = await tx.students.findMany({
        where: { school_id: schoolId, id: { in: data.student_ids } },
        select: {
          id: true, admission_no: true, first_name: true, last_name: true, phone: true, address: true,
          student_guardians: {
            select: {
              parents_guardians: {
                select: { id: true, relationship: true, first_name: true, last_name: true, phone: true, user_id: true },
              },
            },
          },
        },
      });
      if (children.length !== data.student_ids.length) {
        throw new StudentError(400, "One or more children were not found in this school");
      }

      // Details must match every chosen child's admission record
      const matches = children.map((child) => ({ child, ...matchChild(child, data) }));
      const failed = matches.filter((m) => m.wrong.length > 0);
      if (failed.length) {
        const lines = failed.map((m) => {
          const what = m.wrong[0]?.startsWith("no ") ? m.wrong[0] : `${m.wrong.join(", ")} ${m.wrong.length === 1 ? "does" : "do"} not match`;
          return `${fullName(m.child)} (${m.child.admission_no}): ${what}`;
        });
        throw new StudentError(
          400,
          `The parent's details do not match the child's admission record, so the child cannot be linked. ${lines.join("; ")}.`
        );
      }

      // Father / mother: reuse the record saved at admission instead of a duplicate
      const savedIds = [...new Set(matches.map((m) => m.saved?.id).filter((id): id is string => Boolean(id)))];
      if (savedIds.length > 1) {
        throw new StudentError(
          409,
          `The chosen children have this ${data.relationship} saved as separate records. Add the parent for one child, then link the others from the list.`
        );
      }
      const existing = savedIds[0] ? matches.find((m) => m.saved?.id === savedIds[0])!.saved! : null;
      if (existing?.user_id && passwordHash) {
        throw new StudentError(409, "This parent already has a login. Find them in the list and use \"Reset password\" instead.");
      }

      const details = {
        alternate_phone: data.alternate_phone ?? null,
        email: data.email ?? null,
        occupation: data.occupation,
        address: data.address,
      };
      const select = { id: true, first_name: true, last_name: true, phone: true } as const;
      const parent = existing
        ? await tx.parents_guardians.update({
            where: { school_id_id: { school_id: schoolId, id: existing.id } },
            // Keep what admission saved; fill in what was missing
            data: {
              phone: existing.phone || data.phone,
              ...Object.fromEntries(Object.entries(details).filter(([, v]) => v != null)),
            },
            select,
          })
        : await tx.parents_guardians.create({
            data: {
              school_id: schoolId,
              first_name: data.first_name,
              last_name: data.last_name,
              relationship: data.relationship,
              phone: data.phone,
              ...details,
            },
            select,
          });
      await linkStudents(tx, schoolId, parent.id, data.student_ids);

      const username = passwordHash ? await createLogin(tx, schoolId, parent, data.email, passwordHash) : null;

      await createAuditLog(tx, actor, {
        action: existing ? "UPDATE" : "CREATE",
        module: AUDIT_MODULE,
        description: `Added parent ${fullName(parent)} for ${children.map((c) => c.admission_no).join(", ")}${username ? ` with login ${username}` : ""}`,
        entity_type: "parents_guardians",
        entity_id: parent.id,
        new_values: { name: fullName(parent), relationship: data.relationship, children: data.student_ids, username },
      });
      return { parentId: parent.id, username };
    }, TX_OPTIONS)
  );

  return {
    parent: await getParentById(schoolId, result.parentId),
    // Shown to the admin once; only the hash is stored
    credentials: result.username && password ? ({ username: result.username, password, generated: true } as ParentCredentials) : null,
  };
}

// ==========================================
// 2. LOGIN FOR AN EXISTING PARENT
// ==========================================

export async function createParentLogin(actor: CommunicationActor, parentId: string, data: CreateParentLoginInput) {
  const schoolId = actor.schoolId;
  const password = generatePassword();
  const passwordHash = await hashPassword(password);

  const username = await withRetry(() =>
    prisma.$transaction(async (tx) => {
      const parent = await requireParentRow(tx, schoolId, parentId);
      if (parent.user_id) throw new StudentError(409, "This parent already has a login. Use \"Reset password\" instead.");

      const children = await tx.student_guardians.count({ where: { school_id: schoolId, guardian_id: parentId } });
      if (children === 0) throw new StudentError(409, "Link at least one child before creating a login");

      const name = await createLogin(tx, schoolId, parent, data.email ?? parent.email, passwordHash);
      if (data.email && data.email !== parent.email) {
        await tx.parents_guardians.update({
          where: { school_id_id: { school_id: schoolId, id: parentId } },
          data: { email: data.email },
        });
      }

      await createAuditLog(tx, actor, {
        action: "CREATE",
        module: AUDIT_MODULE,
        description: `Created login ${name} for parent ${fullName(parent)}`,
        entity_type: "parents_guardians",
        entity_id: parentId,
        new_values: { username: name },
      });
      return name;
    }, TX_OPTIONS)
  );

  return {
    parent: await getParentById(schoolId, parentId),
    credentials: { username, password, generated: true } as ParentCredentials,
  };
}

// ==========================================
// 3. RESET PASSWORD
// ==========================================

export async function resetParentPassword(actor: CommunicationActor, parentId: string) {
  const schoolId = actor.schoolId;
  const password = generatePassword();
  const passwordHash = await hashPassword(password);

  return prisma.$transaction(async (tx) => {
    const parent = await requireParentRow(tx, schoolId, parentId);
    if (!parent.user_id || !parent.users) throw new StudentError(409, "This parent has no login yet");

    await tx.users.update({
      where: { school_id_id: { school_id: schoolId, id: parent.user_id } },
      data: { password_hash: passwordHash, password_changed_at: null, updated_at: new Date() },
    });
    // Old password sessions end
    await tx.user_sessions.updateMany({
      where: { school_id: schoolId, user_id: parent.user_id, revoked_at: null },
      data: { revoked_at: new Date(), revocation_reason: "password_reset" },
    });
    await createAuditLog(tx, actor, {
      action: "UPDATE",
      module: AUDIT_MODULE,
      description: `Reset login password of parent ${fullName(parent)} (${parent.users.username})`,
      entity_type: "parents_guardians",
      entity_id: parentId,
    });
    return { username: parent.users.username, password, generated: true } as ParentCredentials;
  }, { timeout: 30000, maxWait: 10000 });
}

// ==========================================
// 4. TURN THE LOGIN ON / OFF
// ==========================================

export async function setParentLoginStatus(actor: CommunicationActor, parentId: string, data: LoginStatusInput) {
  const schoolId = actor.schoolId;
  await prisma.$transaction(async (tx) => {
    const parent = await requireParentRow(tx, schoolId, parentId);
    if (!parent.user_id || !parent.users) throw new StudentError(409, "This parent has no login yet");
    if (parent.users.status === data.status) return;

    await tx.users.update({
      where: { school_id_id: { school_id: schoolId, id: parent.user_id } },
      data: { status: data.status, updated_at: new Date() },
    });
    if (data.status === "inactive") {
      await tx.user_sessions.updateMany({
        where: { school_id: schoolId, user_id: parent.user_id, revoked_at: null },
        data: { revoked_at: new Date(), revocation_reason: "account_disabled" },
      });
    }
    await createAuditLog(tx, actor, {
      action: "UPDATE",
      module: AUDIT_MODULE,
      description: `${data.status === "active" ? "Enabled" : "Disabled"} login ${parent.users.username} of parent ${fullName(parent)}`,
      entity_type: "parents_guardians",
      entity_id: parentId,
      old_values: { status: parent.users.status },
      new_values: { status: data.status },
    });
  }, { timeout: 30000, maxWait: 10000 });
  return getParentById(schoolId, parentId);
}

// ==========================================
// 5. LINK / UNLINK CHILDREN
// ==========================================

export async function linkParentChildren(actor: CommunicationActor, parentId: string, data: LinkChildrenInput) {
  const schoolId = actor.schoolId;
  await prisma.$transaction(async (tx) => {
    const parent = await requireParentRow(tx, schoolId, parentId);
    const children = await requireStudents(tx, schoolId, data.student_ids);
    await linkStudents(tx, schoolId, parentId, data.student_ids);
    await createAuditLog(tx, actor, {
      action: "UPDATE",
      module: AUDIT_MODULE,
      description: `Linked ${children.map((c) => c.admission_no).join(", ")} to parent ${fullName(parent)}`,
      entity_type: "parents_guardians",
      entity_id: parentId,
      new_values: { added_children: data.student_ids },
    });
  }, { timeout: 30000, maxWait: 10000 });
  return getParentById(schoolId, parentId);
}

export async function unlinkParentChild(actor: CommunicationActor, parentId: string, studentId: string) {
  const schoolId = actor.schoolId;
  await prisma.$transaction(async (tx) => {
    const parent = await requireParentRow(tx, schoolId, parentId);
    const links = await tx.student_guardians.findMany({
      where: { school_id: schoolId, guardian_id: parentId },
      select: { student_id: true, students: { select: { admission_no: true } } },
    });
    const link = links.find((l) => l.student_id === studentId);
    if (!link) throw new StudentError(404, "This child is not linked to the parent");
    if (parent.user_id && links.length === 1) {
      throw new StudentError(409, "A parent with a login needs at least one child. Link another child first or disable the login.");
    }
    await tx.student_guardians.delete({
      where: { school_id_student_id_guardian_id: { school_id: schoolId, student_id: studentId, guardian_id: parentId } },
    });
    await createAuditLog(tx, actor, {
      action: "UPDATE",
      module: AUDIT_MODULE,
      description: `Unlinked ${link.students.admission_no} from parent ${fullName(parent)}`,
      entity_type: "parents_guardians",
      entity_id: parentId,
      old_values: { removed_child: studentId },
    });
  }, { timeout: 30000, maxWait: 10000 });
  return getParentById(schoolId, parentId);
}
