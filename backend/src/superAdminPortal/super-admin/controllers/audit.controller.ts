import type { Request, Response } from "express";
import {
  sendSuccess,
  handleAcademicError,
} from "../../../utils/academic-response";
import {
  getSuperAdminActor,
} from "../middleware/auth.middleware";
import {
  platformListQuerySchema,
} from "../validations/super-admin.validation";
import * as service from "../services/audit.service";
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
