
import type { Request, Response } from "express";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import {
  getCommunicationActor,
} from "../common/notification.controller";

import {
  studentDashboardQuerySchema,
} from "../../validations/student/student-dashboard.validation";

import {
  getStudentDashboard,
} from "../../services/student-dashboard.service";

export async function getStudentDashboardController(
  req: Request,
  res: Response
) {
  try {
    const data = await getStudentDashboard(
      getCommunicationActor(req),
      studentDashboardQuerySchema.parse(req.query)
    );

    return sendSuccess(
      res,
      200,
      "Student dashboard retrieved",
      data
    );

  } catch (error) {
    return handleAcademicError(res, error);
  }
}
