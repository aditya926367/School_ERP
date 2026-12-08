
import { Prisma } from "@prisma/client";

import {
  randomBytes,
  createHash,
} from "node:crypto";

import bcrypt from "bcryptjs";

import prisma from "../../../lib/prisma";
import { StudentError } from "../../../services/student.service";

import type {
  SuperAdminLoginInput,
} from "../validations/super-admin.validation";

export interface SuperAdminSessionMetadata {
  ipAddress?: string | null;
  userAgent?: string | null;
}
export interface SuperAdminActor {
  id: string;
  username: string;
  email: string;
  full_name: string;
  session_id: string;
}

interface SuperAdminRecord {
  id: string;
  username: string;
  email: string;
  full_name: string;
  password_hash: string;
  status: string;
}

function readSessionMinutes(
  name: string,
  fallback: number,
  minimum: number,
  maximum: number
): number {
  const raw = process.env[name];
  const value = raw === undefined
    ? fallback
    : Number(raw);
  if (
    !Number.isInteger(value) ||
    value < minimum ||
    value > maximum
  ) {
    throw new Error(`Invalid session configuration: ${name}`);
  }
  return value;
}
const SUPER_ADMIN_SESSION_DURATION_MINUTES =
  readSessionMinutes(
    "SUPER_ADMIN_SESSION_DURATION_MINUTES",
    240,
    15,
    480
  );
const SUPER_ADMIN_IDLE_TIMEOUT_MINUTES =
  readSessionMinutes(
    "SUPER_ADMIN_IDLE_TIMEOUT_MINUTES",
    30,
    5,
    SUPER_ADMIN_SESSION_DURATION_MINUTES
  );
const SUPER_ADMIN_ACTIVITY_UPDATE_MINUTES =
  readSessionMinutes(
    "SUPER_ADMIN_ACTIVITY_UPDATE_MINUTES",
    5,
    1,
    SUPER_ADMIN_IDLE_TIMEOUT_MINUTES - 1
  );
const dummyHash = bcrypt.hashSync(
  randomBytes(32).toString("hex"),
  12
);

function hashToken(token: string) {
  return createHash("sha256")
    .update(token)
    .digest("hex");
}

// Internal platform authorization check.

export async function requireActiveSuperAdmin(
  tx: Prisma.TransactionClient,
  actor: SuperAdminActor
) {
  const rows = await tx.$queryRaw<
    { id: string }[]
  >(Prisma.sql`
    SELECT a.id

    FROM school_erp.super_admins a

    JOIN school_erp.super_admin_sessions s
      ON s.super_admin_id = a.id

    WHERE a.id = ${actor.id}::uuid
      AND s.id = ${actor.session_id}::uuid
      AND a.status = 'active'
      AND s.revoked_at IS NULL
      AND s.expires_at > CURRENT_TIMESTAMP
      AND COALESCE(s.last_seen_at, s.created_at) >
        CURRENT_TIMESTAMP -
        (${SUPER_ADMIN_IDLE_TIMEOUT_MINUTES}::integer * INTERVAL '1 minute')
      AND (
        a.password_changed_at IS NULL
        OR s.created_at >= a.password_changed_at
      )
  `);

  if (!rows[0]) {
    throw new StudentError(
      401,
      "Super Admin session is invalid"
    );
  }
}

// 1. Super Admin Login

export async function loginSuperAdmin(
  data: SuperAdminLoginInput,
  metadata: SuperAdminSessionMetadata = {}
) {
  const rows = await prisma.$queryRaw<
    SuperAdminRecord[]
  >(Prisma.sql`
    SELECT
      id,
      username,
      email,
      full_name,
      password_hash,
      status

    FROM school_erp.super_admins

    WHERE LOWER(username) = ${data.username}

    LIMIT 1
  `);

  const account = rows[0];

  const validPassword = await bcrypt.compare(
    data.password,
    account?.password_hash ?? dummyHash
  );

  if (
    !account ||
    !validPassword ||
    account.status !== "active" ||
    Buffer.byteLength(data.password, "utf8") > 72
  ) {
    throw new StudentError(
      401,
      "Invalid username or password"
    );
  }

  const token = randomBytes(32).toString("hex");
  const tokenHash = hashToken(token);

  return prisma.$transaction(async tx => {
    const active = await tx.$queryRaw<
      { id: string }[]
    >(Prisma.sql`
      SELECT id

      FROM school_erp.super_admins

      WHERE id = ${account.id}::uuid
        AND status = 'active'
        AND password_hash = ${account.password_hash}

      FOR UPDATE
    `);

    if (!active[0]) {
      throw new StudentError(
        401,
        "Invalid credentials"
      );
    }

    const sessions = await tx.$queryRaw<
      {
        id: string;
        expires_at: Date;
      }[]
    >(Prisma.sql`
      INSERT INTO school_erp.super_admin_sessions (
        super_admin_id,
        token_hash,
        expires_at,
        ip_address,
        user_agent,
        last_seen_at
      )

      VALUES (
        ${account.id}::uuid,
        ${tokenHash},
        CURRENT_TIMESTAMP + (${SUPER_ADMIN_SESSION_DURATION_MINUTES}::integer * INTERVAL '1 minute'),
        ${metadata.ipAddress?.slice(0, 64) ?? null},
        ${metadata.userAgent?.slice(0, 1000) ?? null},
        CURRENT_TIMESTAMP
      )

      RETURNING id, expires_at
    `);

    await tx.$executeRaw(Prisma.sql`
      UPDATE school_erp.super_admins

      SET last_login_at = CURRENT_TIMESTAMP

      WHERE id = ${account.id}::uuid
    `);

    await tx.$executeRaw(Prisma.sql`
      INSERT INTO school_erp.super_admin_audit_logs (
        super_admin_id,
        action,
        module,
        description
      )

      VALUES (
        ${account.id}::uuid,
        'LOGIN',
        'authentication',
        'Super Admin signed in'
      )
    `);

    return {
      access_token: token,
      token_type: "Bearer",
      expires_at: sessions[0]!.expires_at,

      user: {
        id: account.id,
        username: account.username,
        email: account.email,
        full_name: account.full_name,
        role: "super_admin",
      },
    };

  }, {
    isolationLevel: "Serializable",
  });
}

// 2. Authenticate session

export async function authenticateSuperAdminToken(
  token: string
): Promise<SuperAdminActor> {

  if (!/^[a-f0-9]{64}$/.test(token)) {
    throw new StudentError(
      401,
      "Invalid Super Admin token"
    );
  }

  const rows = await prisma.$queryRaw<
    SuperAdminActor[]
  >(Prisma.sql`
    SELECT
      a.id,
      a.username,
      a.email,
      a.full_name,
      s.id AS session_id

    FROM school_erp.super_admin_sessions s

    JOIN school_erp.super_admins a
      ON a.id = s.super_admin_id

    WHERE s.token_hash = ${hashToken(token)}
      AND s.revoked_at IS NULL
      AND s.expires_at > CURRENT_TIMESTAMP
      AND COALESCE(s.last_seen_at, s.created_at) >
        CURRENT_TIMESTAMP -
        (${SUPER_ADMIN_IDLE_TIMEOUT_MINUTES}::integer * INTERVAL '1 minute')
      AND (
        a.password_changed_at IS NULL
        OR s.created_at >= a.password_changed_at
      )
      AND a.status = 'active'

    LIMIT 1
  `);

  if (!rows[0]) {
    throw new StudentError(
      401,
      "Super Admin session expired or invalid"
    );
  }

  const actor = rows[0];
  await prisma.$executeRaw(Prisma.sql`
    UPDATE school_erp.super_admin_sessions
    SET last_seen_at = CURRENT_TIMESTAMP
    WHERE id = ${actor.session_id}::uuid
      AND revoked_at IS NULL
      AND expires_at > CURRENT_TIMESTAMP
      AND COALESCE(last_seen_at, created_at) >
        CURRENT_TIMESTAMP -
        (${SUPER_ADMIN_IDLE_TIMEOUT_MINUTES}::integer * INTERVAL '1 minute')
      AND (
        last_seen_at IS NULL
        OR last_seen_at <
          CURRENT_TIMESTAMP -
          (${SUPER_ADMIN_ACTIVITY_UPDATE_MINUTES}::integer * INTERVAL '1 minute')
      )
  `);
  return actor;
}

// 3. Logout

export async function logoutSuperAdmin(
  actor: SuperAdminActor
) {

  await prisma.$transaction(async tx => {
    await tx.$executeRaw(Prisma.sql`
      UPDATE school_erp.super_admin_sessions

      SET
        revoked_at = CURRENT_TIMESTAMP,
        revocation_reason = 'USER_LOGOUT'

      WHERE id = ${actor.session_id}::uuid
        AND super_admin_id = ${actor.id}::uuid
        AND revoked_at IS NULL
    `);

    await tx.$executeRaw(Prisma.sql`
      INSERT INTO school_erp.super_admin_audit_logs (
        super_admin_id,
        action,
        module,
        description
      )

      VALUES (
        ${actor.id}::uuid,
        'LOGOUT',
        'authentication',
        'Super Admin signed out'
      )
    `);
  });

  return {
    logged_out: true,
  };
}

// ==========================================
// LOGOUT ALL SUPER ADMIN DEVICES
// ==========================================
export async function logoutAllSuperAdminSessions(
  actor: SuperAdminActor
) {
  return prisma.$transaction(async tx => {
    await requireActiveSuperAdmin(tx, actor);
    const revokedCount = await tx.$executeRaw(Prisma.sql`
      UPDATE school_erp.super_admin_sessions
      SET
        revoked_at = CURRENT_TIMESTAMP,
        revocation_reason = 'LOGOUT_ALL_DEVICES'
      WHERE super_admin_id = ${actor.id}::uuid
        AND revoked_at IS NULL
        AND expires_at > CURRENT_TIMESTAMP
    `);
    await tx.$executeRaw(Prisma.sql`
      INSERT INTO school_erp.super_admin_audit_logs (
        super_admin_id,
        action,
        module,
        description
      )
      VALUES (
        ${actor.id}::uuid,
        'LOGOUT_ALL',
        'authentication',
        'Super Admin revoked all active sessions'
      )
    `);
    return {
      logged_out: true,
      revoked_sessions: revokedCount,
    };
  }, {
    isolationLevel: "Serializable",
  });
}
// Logout also works for idle-expired sessions.
export async function logoutSuperAdminByToken(token: string) {
  if (!/^[a-f0-9]{64}$/.test(token)) {
    return { logged_out: true };
  }
  await prisma.$transaction(async tx => {
    const rows = await tx.$queryRaw<
      { super_admin_id: string }[]
    >(Prisma.sql`
      UPDATE school_erp.super_admin_sessions
      SET
        revoked_at = CURRENT_TIMESTAMP,
        revocation_reason = 'USER_LOGOUT'
      WHERE token_hash = ${hashToken(token)}
        AND revoked_at IS NULL
      RETURNING super_admin_id
    `);
    const superAdminId = rows[0]?.super_admin_id;
    if (!superAdminId) return;
    await tx.$executeRaw(Prisma.sql`
      INSERT INTO school_erp.super_admin_audit_logs (
        super_admin_id,
        action,
        module,
        description
      )
      VALUES (
        ${superAdminId}::uuid,
        'LOGOUT',
        'authentication',
        'Super Admin signed out'
      )
    `);
  });
  return { logged_out: true };
}
