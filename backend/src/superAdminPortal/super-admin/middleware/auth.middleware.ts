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
      error instanceof StudentError
    ) {
      // Do not clear cookies for an untrusted
      // cross-origin request.
      const origin = req.get("Origin");
      if (
        !origin &&
        ["GET", "HEAD"].includes(req.method)
      ) {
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