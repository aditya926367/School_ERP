import type { Request, Response } from "express";
import {
  sendSuccess,
  handleAcademicError,
} from "../../../utils/academic-response";
import {
  getSuperAdminActor,
} from "../middleware/auth.middleware";
import {
  createOrganizationSchema,
  platformListQuerySchema,
} from "../validations/super-admin.validation";
import * as service from "../services/organization.service";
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
      platformListQuerySchema.parse(req.query)
    );

    return sendSuccess(
      res, 200, "Organizations retrieved", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
