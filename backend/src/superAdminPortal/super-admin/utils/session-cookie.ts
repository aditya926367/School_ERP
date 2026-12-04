import type {
  Request,
  Response,
  CookieOptions,
} from "express";
import { env } from "../../../config/env";
import { StudentError } from "../../../services/student.service";
export const SUPER_ADMIN_COOKIE =
  "erp_super_admin_session";
const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict",
  path: "/api/super-admin",
};
export function setSuperAdminSessionCookie(
  res: Response,
  token: string,
  expiresAt: Date
): void {
  res.cookie(
    SUPER_ADMIN_COOKIE,
    token,
    {
      ...cookieOptions,
      expires: new Date(expiresAt),
    }
  );
}
export function clearSuperAdminSessionCookie(
  res: Response
): void {
  res.clearCookie(
    SUPER_ADMIN_COOKIE,
    cookieOptions
  );
}
export function readSuperAdminSessionCookie(
  req: Request
): string {
  const token: unknown =
    req.cookies?.[SUPER_ADMIN_COOKIE];
  if (
    typeof token !== "string" ||
    !/^[a-f0-9]{64}$/.test(token)
  ) {
    throw new StudentError(
      401,
      "Super Admin authentication required"
    );
  }
  return token;
}
export function validateSuperAdminOrigin(
  req: Request
): void {
  const safeMethods = [
    "GET",
    "HEAD",
    "OPTIONS",
  ];
  if (safeMethods.includes(req.method)) {
    return;
  }
  const trustedOrigin =
    new URL(env.clientUrl).origin;
  const origin = req.get("Origin");
  if (!origin || origin !== trustedOrigin) {
    throw new StudentError(
      403,
      "Untrusted request origin"
    );
  }
}