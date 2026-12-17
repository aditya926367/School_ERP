// The signed-in user's own account: profile, password, preferences and
// sessions. Works for every role; the user always comes from the login
// session, never from the request.
import { Prisma } from "@prisma/client";
import prisma from "../lib/prisma";
import { hashPassword, verifyPassword } from "../utils/password";
import type { AuthUser } from "../types/auth";
import type {
  ChangeMyPasswordInput,
  UpdateMyAccountInput,
  UpdateMyPreferencesInput,
} from "../validations/common/account.validation";

export class AccountError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = "AccountError";
  }
}

type Actor = Pick<AuthUser, "userId" | "schoolId" | "sessionId">;

const accountSelect = {
  id: true,
  username: true,
  full_name: true,
  email: true,
  phone: true,
  created_at: true,
  last_login_at: true,
  password_changed_at: true,
  campuses: { select: { id: true, name: true } },
  schools: { select: { id: true, name: true, school_code: true } },
  user_roles: {
    select: { roles: { select: { role_code: true, role_name: true } } },
  },
} satisfies Prisma.usersSelect;

type AccountRow = Prisma.usersGetPayload<{ select: typeof accountSelect }>;

function activeSessionsWhere(actor: Actor) {
  return {
    school_id: actor.schoolId,
    user_id: actor.userId,
    revoked_at: null,
    expires_at: { gt: new Date() },
  } satisfies Prisma.user_sessionsWhereInput;
}

async function shape(user: AccountRow, actor: Actor) {
  const [preferences, activeSessions] = await Promise.all([
    prisma.user_preferences.findUnique({
      where: { user_id: actor.userId },
      select: { session_timeout_mins: true },
    }),
    prisma.user_sessions.count({ where: activeSessionsWhere(actor) }),
  ]);

  return {
    id: user.id,
    username: user.username,
    full_name: user.full_name,
    email: user.email,
    phone: user.phone,
    created_at: user.created_at,
    last_login_at: user.last_login_at,
    password_changed_at: user.password_changed_at,
    campus: user.campuses,
    school: user.schools,
    roles: user.user_roles.map((row) => ({
      code: row.roles.role_code,
      name: row.roles.role_name,
    })),
    preferences: {
      session_timeout_mins: preferences?.session_timeout_mins ?? null,
    },
    active_sessions: activeSessions,
  };
}

async function findActiveUser(actor: Actor) {
  const user = await prisma.users.findFirst({
    where: { id: actor.userId, school_id: actor.schoolId, status: "active" },
    select: accountSelect,
  });
  if (!user) throw new AccountError(404, "Account not found");
  return user;
}

export async function getMyAccount(actor: Actor) {
  return shape(await findActiveUser(actor), actor);
}

export async function updateMyAccount(actor: Actor, data: UpdateMyAccountInput) {
  const existing = await findActiveUser(actor);
  const emailChanged = data.email !== undefined && data.email !== existing.email;

  if (emailChanged) {
    const taken = await prisma.users.findFirst({
      where: {
        school_id: actor.schoolId,
        email: data.email,
        id: { not: actor.userId },
      },
      select: { id: true },
    });
    if (taken) throw new AccountError(409, "This email is already used by another account in your school");
  }

  try {
    const user = await prisma.users.update({
      where: { school_id_id: { school_id: actor.schoolId, id: actor.userId } },
      data: {
        full_name: data.full_name,
        email: data.email,
        phone: data.phone,
        updated_at: new Date(),
        ...(emailChanged && { email_verified_at: null }),
      },
      select: accountSelect,
    });

    // A password-reset link sent to the old address must not keep working
    if (emailChanged) {
      await prisma.password_reset_tokens.updateMany({
        where: { school_id: actor.schoolId, user_id: actor.userId, used_at: null },
        data: { used_at: new Date() },
      });
    }

    return shape(user, actor);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new AccountError(409, "This email is already used by another account in your school");
    }
    throw error;
  }
}

// Checks the current password, saves the new one, and signs out every other
// device. The session making this request stays signed in.
export async function changeMyPassword(actor: Actor, data: ChangeMyPasswordInput) {
  const user = await prisma.users.findFirst({
    where: { id: actor.userId, school_id: actor.schoolId, status: "active" },
    select: { id: true, password_hash: true },
  });
  if (!user) throw new AccountError(404, "Account not found");

  if (!(await verifyPassword(data.current_password, user.password_hash))) {
    throw new AccountError(400, "Current password is incorrect");
  }

  const passwordHash = await hashPassword(data.new_password);
  const now = new Date();

  const signedOut = await prisma.$transaction(async (tx) => {
    await tx.users.update({
      where: { school_id_id: { school_id: actor.schoolId, id: actor.userId } },
      data: { password_hash: passwordHash, password_changed_at: now, updated_at: now },
    });

    const revoked = await tx.user_sessions.updateMany({
      where: { ...activeSessionsWhere(actor), id: { not: actor.sessionId } },
      data: { revoked_at: now, revocation_reason: "password_changed" },
    });

    await tx.password_reset_tokens.updateMany({
      where: { school_id: actor.schoolId, user_id: actor.userId, used_at: null },
      data: { used_at: now },
    });

    return revoked.count;
  });

  return { password_changed_at: now, other_sessions_signed_out: signedOut };
}

export async function updateMyPreferences(actor: Actor, data: UpdateMyPreferencesInput) {
  await findActiveUser(actor);

  await prisma.user_preferences.upsert({
    where: { user_id: actor.userId },
    create: {
      school_id: actor.schoolId,
      user_id: actor.userId,
      session_timeout_mins: data.session_timeout_mins,
    },
    update: { session_timeout_mins: data.session_timeout_mins },
  });

  return { session_timeout_mins: data.session_timeout_mins };
}

export async function signOutOtherSessions(actor: Actor) {
  const revoked = await prisma.user_sessions.updateMany({
    where: { ...activeSessionsWhere(actor), id: { not: actor.sessionId } },
    data: { revoked_at: new Date(), revocation_reason: "signed_out_by_user" },
  });
  return { signed_out: revoked.count };
}
