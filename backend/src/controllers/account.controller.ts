import type { Request, Response } from "express";
import { ZodError, type ZodType } from "zod";
import {
  AccountError,
  changeMyPassword,
  getMyAccount,
  signOutOtherSessions,
  updateMyAccount,
  updateMyPreferences,
} from "../services/account.service";
import {
  changeMyPasswordSchema,
  updateMyAccountSchema,
  updateMyPreferencesSchema,
} from "../validations/common/account.validation";

function actorOf(req: Request) {
  if (!req.user) throw new AccountError(401, "Unauthorized");
  return req.user;
}

function parse<T>(schema: ZodType<T>, body: unknown): T {
  return schema.parse(body);
}

function fail(res: Response, error: unknown) {
  if (error instanceof AccountError) {
    res.status(error.status).json({ success: false, message: error.message });
    return;
  }
  if (error instanceof ZodError) {
    res.status(400).json({
      success: false,
      message: error.issues[0]?.message ?? "Invalid request",
    });
    return;
  }
  console.error("Account error:", error);
  res.status(500).json({ success: false, message: "Internal server error" });
}

function ok(res: Response, message: string, data: unknown) {
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({ success: true, message, data });
}

export async function getMyAccountController(req: Request, res: Response) {
  try {
    ok(res, "Account retrieved successfully", await getMyAccount(actorOf(req)));
  } catch (error) {
    fail(res, error);
  }
}

export async function updateMyAccountController(req: Request, res: Response) {
  try {
    const data = parse(updateMyAccountSchema, req.body);
    ok(res, "Profile updated successfully", await updateMyAccount(actorOf(req), data));
  } catch (error) {
    fail(res, error);
  }
}

export async function changeMyPasswordController(req: Request, res: Response) {
  try {
    const data = parse(changeMyPasswordSchema, req.body);
    ok(res, "Password changed successfully", await changeMyPassword(actorOf(req), data));
  } catch (error) {
    fail(res, error);
  }
}

export async function updateMyPreferencesController(req: Request, res: Response) {
  try {
    const data = parse(updateMyPreferencesSchema, req.body);
    ok(res, "Settings saved successfully", await updateMyPreferences(actorOf(req), data));
  } catch (error) {
    fail(res, error);
  }
}

export async function signOutOtherSessionsController(req: Request, res: Response) {
  try {
    ok(res, "Other devices signed out", await signOutOtherSessions(actorOf(req)));
  } catch (error) {
    fail(res, error);
  }
}
