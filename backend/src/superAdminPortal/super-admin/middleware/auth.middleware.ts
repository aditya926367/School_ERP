import { env } from "../../../config/env";
import type {
  Request,
  Response,
  NextFunction,
} from "express";
import { StudentError } from "../../../services/student.service";
import {
  authenticateSuperAdminToken,
} from "../services/auth.service";
import type {
  SuperAdminActor,
} from "../services/auth.service";
import {
  handleAcademicError,
} from "../../../utils/academic-response";
import {
  readSuperAdminSessionCookie,
  clearSuperAdminSessionCookie,
  validateSuperAdminOrigin,
} from "../utils/session-cookie";
export async function authenticateSuperAdmin(
  req: Request,
  res: Response,
  next: NextFunction
) {
  res.setHeader("Cache-Control", "no-store");
  try {
    validateSuperAdminOrigin(req);
    const token =
      readSuperAdminSessionCookie(req);
    const actor =
      await authenticateSuperAdminToken(token);
    res.locals.superAdmin = actor;
    return next();
  } catch (error) {
    if (
      error instanceof StudentError &&
      error.statusCode === 401
    ) {
      const origin = req.get("Origin");
      const trustedOrigin = new URL(env.clientUrl).origin;
      const safeRequest =
        ["GET", "HEAD"].includes(req.method);
      const trustedRequest =
        origin === trustedOrigin ||
        (!origin && safeRequest);
      if (trustedRequest) {
        clearSuperAdminSessionCookie(res);
      }
    }
    return handleAcademicError(res, error);
  }
}
export function getSuperAdminActor(
  res: Response
): SuperAdminActor {
  const actor = res.locals.superAdmin as
    SuperAdminActor | undefined;
  if (!actor) {
    throw new StudentError(
      401,
      "Super Admin authentication required"
    );
  }
  return actor;
}