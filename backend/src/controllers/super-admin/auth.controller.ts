
import type {
  Request,
  Response,
} from "express";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import {
  getSuperAdminActor,
} from "../../middleware/super-admin-auth.middleware";

import {
  superAdminLoginSchema,
} from "../../validations/super-admin.validation";

import {
  loginSuperAdmin,
  logoutSuperAdmin,
} from "../../services/super-admin-auth.service";

export async function loginSuperAdminController(
  req: Request,
  res: Response
) {
  try {
    const data = await loginSuperAdmin(
      superAdminLoginSchema.parse(req.body)
    );

    return sendSuccess(
      res,
      200,
      "Super Admin login successful",
      data
    );

  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function logoutSuperAdminController(
  _req: Request,
  res: Response
) {
  try {
    const data = await logoutSuperAdmin(
      getSuperAdminActor(res)
    );

    return sendSuccess(
      res,
      200,
      "Super Admin logout successful",
      data
    );

  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export function getSuperAdminProfileController(
  _req: Request,
  res: Response
) {
  try {
    const actor = getSuperAdminActor(res);

    return sendSuccess(
      res,
      200,
      "Super Admin profile retrieved",
      {
        id: actor.id,
        username: actor.username,
        email: actor.email,
        full_name: actor.full_name,
        role: "super_admin",
      }
    );

  } catch (error) {
    return handleAcademicError(res, error);
  }
}
