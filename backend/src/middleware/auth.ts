import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import prisma from "../lib/prisma";
import { verifyAccessToken } from "../utils/token";
import type { AuthUser } from "../types/auth";

const tokenPayloadSchema = z.object({
  userId: z.uuid(),
  schoolId: z.uuid(),
  sessionId: z.uuid(),
  exp: z.number(),
});

export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  // 1. Extract authorization header
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({
      success: false,
      message: "Access token required",
    });
    return;
  }

  const token = authHeader.split(" ")[1];

  // 2. Verify access token
  let decoded;

  try {
    decoded = verifyAccessToken(token);
  } catch {
    res.status(401).json({
      success: false,
      message: "Invalid or expired access token",
    });
    return;
  }

  // 3. Validate token payload
  const parsed = tokenPayloadSchema.safeParse(decoded);

  if (!parsed.success) {
    res.status(401).json({
      success: false,
      message: "Invalid token payload",
    });
    return;
  }

  const { userId, schoolId, sessionId } = parsed.data;

  try {
    // 4. Verify active database session and load current roles.
    // One round trip: same conditions as before (session id, user,
    // school, not revoked, not expired, user active, school active),
    // checked against the database on every request (no caching), so
    // logout, revocation, deactivation and role removal still apply
    // immediately.
    const sessions = await prisma.$queryRaw<
      { roles: string[] | null }[]
    >(Prisma.sql`
      SELECT
        ARRAY(
          SELECT r.role_code::text
          FROM school_erp.user_roles ur
          JOIN school_erp.roles r
            ON r.school_id = ur.school_id
            AND r.id = ur.role_id
          WHERE ur.school_id = u.school_id
          AND ur.user_id = u.id
          ORDER BY r.role_code
        ) AS roles
      FROM school_erp.user_sessions s
      JOIN school_erp.users u
        ON u.school_id = s.school_id
        AND u.id = s.user_id
      JOIN school_erp.schools sc
        ON sc.id = s.school_id
      WHERE s.id = ${sessionId}::uuid
      AND s.user_id = ${userId}::uuid
      AND s.school_id = ${schoolId}::uuid
      AND s.revoked_at IS NULL
      AND s.expires_at > ${new Date()}::timestamptz
      AND u.status = 'active'
      AND sc.status = 'active'
      LIMIT 1
    `);

    const session = sessions[0];

    if (!session) {
      res.status(401).json({
        success: false,
        message: "Session expired or revoked",
      });
      return;
    }

    // 5. Extract current user roles
    const roles = session.roles ?? [];

    // 6. Attach authenticated user to request
    const authUser: AuthUser = {
      userId,
      schoolId,
      sessionId,
      roles,
    };

    req.user = authUser;

    // 7. Continue to next middleware or controller
    next();
  } catch (error) {
    console.error("Authentication error:", error);

    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
}