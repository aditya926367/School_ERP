import type {
  Request,
  Response,
} from "express";
import {
  sendSuccess,
  handleAcademicError,
} from "../../../utils/academic-response";
import {
  getSuperAdminActor,
} from "../middleware/auth.middleware";
import {
  superAdminLoginSchema,
} from "../validations/super-admin.validation";
import {
  loginSuperAdmin,
  logoutSuperAdminByToken,
} from "../services/auth.service";
import {
  setSuperAdminSessionCookie,
  clearSuperAdminSessionCookie,
  validateSuperAdminOrigin,
  SUPER_ADMIN_COOKIE,
} from "../utils/session-cookie";
export async function loginSuperAdminController(
  req: Request,
  res: Response
) {
  res.setHeader("Cache-Control", "no-store");
  try {
    validateSuperAdminOrigin(req);
    const data = await loginSuperAdmin(
      superAdminLoginSchema.parse(req.body),
      {
        ipAddress: req.ip ?? null,
        userAgent: req.get("User-Agent") ?? null,
      }
    );
    setSuperAdminSessionCookie(
      res,
      data.access_token,
      data.expires_at
    );
    return sendSuccess(
      res,
      200,
      "Super Admin login successful",
      {
        user: data.user,
        expires_at: data.expires_at,
      }
    );
  } catch (error) {
    console.error("[SUPER_ADMIN_AUTH_ERROR]", error);
    return handleAcademicError(res, error);
  }
}
export async function logoutSuperAdminController(
  req: Request,
  res: Response
) {
  res.setHeader("Cache-Control", "no-store");
  try {
    validateSuperAdminOrigin(req);
    const token: unknown =
      req.cookies?.[SUPER_ADMIN_COOKIE];
    const data = typeof token === "string"
      ? await logoutSuperAdminByToken(token)
      : { logged_out: true };
    clearSuperAdminSessionCookie(res);
    return sendSuccess(
      res,
      200,
      "Super Admin logout successful",
      data
    );
  } catch (error) {
    console.error("[SUPER_ADMIN_AUTH_ERROR]", error);
    return handleAcademicError(res, error);
  }
}
export function getSuperAdminProfileController(
  _req: Request,
  res: Response
) {
  res.setHeader("Cache-Control", "no-store");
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
    console.error("[SUPER_ADMIN_AUTH_ERROR]", error);
    return handleAcademicError(res, error);
  }
}
import {
  logoutAllSuperAdminSessions,
} from "../services/auth.service";
// ==========================================
// LOGOUT ALL SUPER ADMIN DEVICES
// ==========================================
export async function logoutAllSuperAdminController(
  req: Request,
  res: Response
) {
  res.setHeader("Cache-Control", "no-store");
  try {
    validateSuperAdminOrigin(req);
    const actor = getSuperAdminActor(res);
    const data =
      await logoutAllSuperAdminSessions(actor);
    clearSuperAdminSessionCookie(res);
    return sendSuccess(
      res,
      200,
      "All Super Admin sessions revoked successfully",
      data
    );
  } catch (error) {
    console.error("[SUPER_ADMIN_AUTH_ERROR]", error);
    return handleAcademicError(res, error);
  }
}