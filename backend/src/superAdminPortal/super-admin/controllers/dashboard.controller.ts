import type { Request, Response } from "express";
import {
  sendSuccess,
  handleAcademicError,
} from "../../../utils/academic-response";
import {
  getSuperAdminActor,
} from "../middleware/auth.middleware";
import * as service from "../services/dashboard.service";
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
