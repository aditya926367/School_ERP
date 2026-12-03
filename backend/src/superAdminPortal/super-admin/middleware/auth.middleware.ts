
import type {
  Request,
  Response,
  NextFunction,
} from "express";

import { StudentError } from "../../../services/student.service";

import {
  authenticateSuperAdminToken,
} from "../../../services/super-admin-auth.service";

import type {
  SuperAdminActor,
} from "../../../services/super-admin-auth.service";

import {
  handleAcademicError,
} from "../../../utils/academic-response";

export async function authenticateSuperAdmin(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const authorization =
      req.headers.authorization;

    const match = authorization?.match(
      /^Bearer ([a-f0-9]{64})$/i
    );

    if (!match?.[1]) {
      throw new StudentError(
        401,
        "Super Admin authentication required"
      );
    }

    const actor =
      await authenticateSuperAdminToken(match[1]);

    res.locals.superAdmin = actor;

    res.setHeader("Cache-Control", "no-store");

    return next();

  } catch (error) {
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
