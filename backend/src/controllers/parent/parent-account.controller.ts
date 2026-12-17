// Admin > Parents: logins for the parent dashboard (see parent-account.service.ts)
import type { Request, Response } from "express";
import { z } from "zod";

import { sendSuccess, handleAcademicError } from "../../utils/academic-response";
import { getCommunicationActor } from "../common/notification.controller";
import { parentIdSchema } from "../../validations/parent/parent.validation";
import {
  createParentAccountSchema,
  createParentLoginSchema,
  linkChildrenSchema,
  loginStatusSchema,
} from "../../validations/parent/parent-account.validation";
import * as service from "../../services/parent-account.service";

const studentIdSchema = z.uuid();

// POST /api/admin/parents/accounts
export async function createParentAccountController(req: Request, res: Response) {
  try {
    const data = await service.createParentAccount(getCommunicationActor(req), createParentAccountSchema.parse(req.body));
    return sendSuccess(res, 201, data.credentials ? "Parent added with login" : "Parent added", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// POST /api/admin/parents/:id/login
export async function createParentLoginController(req: Request, res: Response) {
  try {
    const data = await service.createParentLogin(
      getCommunicationActor(req),
      parentIdSchema.parse(req.params.id),
      createParentLoginSchema.parse(req.body ?? {})
    );
    return sendSuccess(res, 201, "Parent login created", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// POST /api/admin/parents/:id/reset-password
export async function resetParentPasswordController(req: Request, res: Response) {
  try {
    const credentials = await service.resetParentPassword(getCommunicationActor(req), parentIdSchema.parse(req.params.id));
    return sendSuccess(res, 200, "New password generated", { credentials });
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// PATCH /api/admin/parents/:id/login-status
export async function setParentLoginStatusController(req: Request, res: Response) {
  try {
    const data = await service.setParentLoginStatus(
      getCommunicationActor(req),
      parentIdSchema.parse(req.params.id),
      loginStatusSchema.parse(req.body)
    );
    return sendSuccess(res, 200, "Login status updated", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// POST /api/admin/parents/:id/children
export async function linkParentChildrenController(req: Request, res: Response) {
  try {
    const data = await service.linkParentChildren(
      getCommunicationActor(req),
      parentIdSchema.parse(req.params.id),
      linkChildrenSchema.parse(req.body)
    );
    return sendSuccess(res, 200, "Children linked", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// DELETE /api/admin/parents/:id/children/:studentId
export async function unlinkParentChildController(req: Request, res: Response) {
  try {
    const data = await service.unlinkParentChild(
      getCommunicationActor(req),
      parentIdSchema.parse(req.params.id),
      studentIdSchema.parse(req.params.studentId)
    );
    return sendSuccess(res, 200, "Child unlinked", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
