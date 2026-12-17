
import type { Request, Response } from "express";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import {
  getCommunicationActor,
} from "../common/notification.controller";

import {
  adminDashboardQuerySchema,
} from "../../validations/admin/admin-dashboard.validation";

import {
  getAdminDashboard,
} from "../../services/admin-dashboard.service";

export async function getAdminDashboardController(
  req: Request,
  res: Response
) {
  try {
    const data = await getAdminDashboard(
      getCommunicationActor(req),
      adminDashboardQuerySchema.parse(req.query)
    );

    return sendSuccess(
      res,
      200,
      "Admin dashboard retrieved",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
