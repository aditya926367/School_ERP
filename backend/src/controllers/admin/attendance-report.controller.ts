
import type { Request, Response } from "express";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import {
  getCommunicationActor,
} from "../common/notification.controller";

import {
  attendanceReportQuerySchema,
  studentAttendanceReportQuerySchema,
  monthlyAttendanceReportQuerySchema,
  lowAttendanceReportQuerySchema,
  staffAttendanceReportQuerySchema,
} from "../../validations/admin/attendance-report.validation";

import * as service from "../../services/attendance-report.service";

export async function getAttendanceOverviewController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getAttendanceOverview(
      getCommunicationActor(req),
      attendanceReportQuerySchema.parse(req.query)
    );

    return sendSuccess(res, 200, "Attendance overview retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getClassAttendanceReportController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getClassAttendanceReport(
      getCommunicationActor(req),
      attendanceReportQuerySchema.parse(req.query)
    );

    return sendSuccess(res, 200, "Class attendance retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getStudentAttendanceReportController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getStudentAttendanceReport(
      getCommunicationActor(req),
      studentAttendanceReportQuerySchema.parse(req.query)
    );

    return sendSuccess(res, 200, "Student attendance retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getMonthlyAttendanceReportController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getMonthlyAttendanceReport(
      getCommunicationActor(req),
      monthlyAttendanceReportQuerySchema.parse(req.query)
    );

    return sendSuccess(res, 200, "Monthly attendance retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getLowAttendanceReportController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getLowAttendanceReport(
      getCommunicationActor(req),
      lowAttendanceReportQuerySchema.parse(req.query)
    );

    return sendSuccess(res, 200, "Low attendance report retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getStaffAttendanceReportController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getStaffAttendanceReport(
      getCommunicationActor(req),
      staffAttendanceReportQuerySchema.parse(req.query)
    );

    return sendSuccess(res, 200, "Staff attendance report retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
