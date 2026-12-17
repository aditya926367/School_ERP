import type { Request, Response } from "express";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import { getCommunicationActor } from "../common/notification.controller";
import {
  getAttendanceHistory,
  getMyClasses,
  getMyProfile,
  getMyResults,
  getMyStudents,
} from "../../services/teacher-portal.service";
import { attendanceHistoryQuerySchema } from "../../validations/teacher/teacher-portal.validation";

// GET /api/teacher/my-classes
export async function getMyClassesController(req: Request, res: Response) {
  try {
    const data = await getMyClasses(getCommunicationActor(req));

    return sendSuccess(res, 200, "Teacher classes retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// GET /api/teacher/profile (own record, read only)
export async function getMyProfileController(req: Request, res: Response) {
  try {
    const data = await getMyProfile(getCommunicationActor(req));

    return sendSuccess(res, 200, "Teacher profile retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// GET /api/teacher/my-students
export async function getMyStudentsController(req: Request, res: Response) {
  try {
    const data = await getMyStudents(getCommunicationActor(req));

    return sendSuccess(res, 200, "Teacher students retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// GET /api/teacher/attendance-history?from=&to=&section_id=
export async function getAttendanceHistoryController(req: Request, res: Response) {
  try {
    const data = await getAttendanceHistory(
      getCommunicationActor(req),
      attendanceHistoryQuerySchema.parse(req.query)
    );

    return sendSuccess(res, 200, "Attendance history retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// GET /api/teacher/my-results
export async function getMyResultsController(req: Request, res: Response) {
  try {
    const data = await getMyResults(getCommunicationActor(req));

    return sendSuccess(res, 200, "Teacher results retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
