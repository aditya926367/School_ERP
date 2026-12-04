import type { Request, Response } from "express";
import {
  sendSuccess,
  handleAcademicError,
} from "../../../utils/academic-response";
import {
  getSuperAdminActor,
} from "../middleware/auth.middleware";
import {
  platformIdSchema,
} from "../validations/super-admin.validation";
import {
  createSchoolAdminSchema,
  updateSchoolAdminSchema,
  schoolAdminStatusSchema,
  resetSchoolAdminPasswordSchema,
  schoolAdminQuerySchema,
} from "../validations/school-admin.validation";
import * as service from "../services/school-admin.service";
export async function getSchoolAdminsController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getSchoolAdmins(
      getSuperAdminActor(res),
      schoolAdminQuerySchema.parse(req.query)
    );
    return sendSuccess(
      res, 200, "School administrators retrieved", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
export async function createSchoolAdminController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.createSchoolAdmin(
      getSuperAdminActor(res),
      createSchoolAdminSchema.parse(req.body)
    );
    return sendSuccess(
      res, 201, "School administrator created", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
export async function getSchoolAdminByIdController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getSchoolAdminById(
      getSuperAdminActor(res),
      platformIdSchema.parse(req.params.id)
    );
    return sendSuccess(
      res, 200, "School administrator retrieved", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
export async function updateSchoolAdminController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.updateSchoolAdmin(
      getSuperAdminActor(res),
      platformIdSchema.parse(req.params.id),
      updateSchoolAdminSchema.parse(req.body)
    );
    return sendSuccess(
      res, 200, "School administrator updated", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
export async function updateSchoolAdminStatusController(
  req: Request,
  res: Response
) {
  try {
    const input = schoolAdminStatusSchema.parse(req.body);
    const data = await service.updateSchoolAdminStatus(
      getSuperAdminActor(res),
      platformIdSchema.parse(req.params.id),
      input.status
    );
    return sendSuccess(
      res, 200, "Administrator status updated", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
export async function resetSchoolAdminPasswordController(
  req: Request,
  res: Response
) {
  try {
    const input =
      resetSchoolAdminPasswordSchema.parse(req.body);
    const data = await service.resetSchoolAdminPassword(
      getSuperAdminActor(res),
      platformIdSchema.parse(req.params.id),
      input.password
    );
    return sendSuccess(
      res, 200, "Administrator password reset", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
export async function revokeSchoolAdminSessionsController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.revokeSchoolAdminSessions(
      getSuperAdminActor(res),
      platformIdSchema.parse(req.params.id)
    );
    return sendSuccess(
      res, 200, "Administrator sessions revoked", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}