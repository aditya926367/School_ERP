import type { Request, Response } from "express";
import {
  sendSuccess,
  handleAcademicError,
} from "../../../utils/academic-response";
import { getSuperAdminActor } from
  "../middleware/auth.middleware";
import {
  platformIdSchema,
  createOrganizationSchema,
  updateOrganizationSchema,
  organizationStatusSchema,
  organizationQuerySchema,
} from "../validations/super-admin.validation";
import * as service from
  "../services/organization.service";
export async function createOrganizationController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.createOrganization(
      getSuperAdminActor(res),
      createOrganizationSchema.parse(req.body)
    );
    return sendSuccess(
      res, 201, "Organization created", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
export async function getOrganizationsController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getOrganizations(
      getSuperAdminActor(res),
      organizationQuerySchema.parse(req.query)
    );
    return sendSuccess(
      res, 200, "Organizations retrieved", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
export async function getOrganizationByIdController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getOrganizationById(
      getSuperAdminActor(res),
      platformIdSchema.parse(req.params.id)
    );
    return sendSuccess(
      res, 200, "Organization retrieved", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
export async function updateOrganizationController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.updateOrganization(
      getSuperAdminActor(res),
      platformIdSchema.parse(req.params.id),
      updateOrganizationSchema.parse(req.body)
    );
    return sendSuccess(
      res, 200, "Organization updated", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
export async function updateOrganizationStatusController(
  req: Request,
  res: Response
) {
  try {
    const data =
      await service.updateOrganizationStatus(
        getSuperAdminActor(res),
        platformIdSchema.parse(req.params.id),
        organizationStatusSchema.parse(req.body)
      );
    return sendSuccess(
      res, 200, "Organization status updated", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}