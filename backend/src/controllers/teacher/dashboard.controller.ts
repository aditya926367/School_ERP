
import type { Request, Response } from "express";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import {
  getCommunicationActor,
} from "../common/notification.controller";

import {
  teacherDashboardQuerySchema,
} from "../../validations/teacher/teacher-dashboard.validation";

import {
  getTeacherDashboard,
} from "../../services/teacher-dashboard.service";

export async function getTeacherDashboardController(
  req: Request,
  res: Response
) {
  try {
    const data = await getTeacherDashboard(
      getCommunicationActor(req),
      teacherDashboardQuerySchema.parse(req.query)
    );

    return sendSuccess(
      res,
      200,
      "Teacher dashboard retrieved",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
