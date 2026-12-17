
import type { Request, Response } from "express";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import {
  getCommunicationActor,
} from "../common/notification.controller";

import {
  parentDashboardQuerySchema,
} from "../../validations/parent/parent-dashboard.validation";

import {
  getParentDashboard,
} from "../../services/parent-dashboard.service";

export async function getParentDashboardController(
  req: Request,
  res: Response
) {
  try {
    const data = await getParentDashboard(
      getCommunicationActor(req),
      parentDashboardQuerySchema.parse(req.query)
    );

    return sendSuccess(
      res,
      200,
      "Parent dashboard retrieved",
      data
    );

  } catch (error) {
    return handleAcademicError(res, error);
  }
}
