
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
  platformIdSchema,
  createOrganizationSchema,
  createSchoolSchema,
  updateSchoolSchema,
  schoolStatusSchema,
  schoolQuerySchema,
  platformListQuerySchema,
} from "../../validations/super-admin.validation";

import * as service from "../../services/super-admin.service";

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

export async function createSchoolController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.createSchool(
      getSuperAdminActor(res),
      createSchoolSchema.parse(req.body)
    );

    return sendSuccess(
      res, 201, "School created successfully", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getSchoolsController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getSchools(
      getSuperAdminActor(res),
      schoolQuerySchema.parse(req.query)
    );

    return sendSuccess(
      res, 200, "Schools retrieved", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getSchoolByIdController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getSchoolById(
      getSuperAdminActor(res),
      platformIdSchema.parse(req.params.id)
    );

    return sendSuccess(
      res, 200, "School details retrieved", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function updateSchoolController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.updateSchool(
      getSuperAdminActor(res),
      platformIdSchema.parse(req.params.id),
      updateSchoolSchema.parse(req.body)
    );

    return sendSuccess(
      res, 200, "School updated", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function updateSchoolStatusController(
  req: Request,
  res: Response
) {
  try {
    const input = schoolStatusSchema.parse(req.body);

    const data = await service.updateSchoolStatus(
      getSuperAdminActor(res),
      platformIdSchema.parse(req.params.id),
      input.status
    );

    return sendSuccess(
      res, 200, "School status updated", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getSuperAdminDashboardController(
  _req: Request,
  res: Response
) {
  try {
    const data = await service.getSuperAdminDashboard(
      getSuperAdminActor(res)
    );

    return sendSuccess(
      res, 200, "Super Admin dashboard retrieved", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getPlatformAuditLogsController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getPlatformAuditLogs(
      getSuperAdminActor(res),
      platformListQuerySchema.parse(req.query)
    );

    return sendSuccess(
      res, 200, "Platform audit logs retrieved", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
