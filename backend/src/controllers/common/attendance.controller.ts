import type { Request, Response } from "express";

import { getSchoolId } from "../../utils/tenant";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import { StudentError } from "../../services/student.service";

import {
  attendanceIdSchema,
  markAttendanceSchema,
  attendanceQuerySchema,
  attendanceHistorySchema,
} from "../../validations/attendance.validation";

import * as service from "../../services/attendance.service";

function getActor(
  req: Request
): service.AttendanceActor {
  if (!req.user?.userId) {
    throw new StudentError(
      401,
      "Authentication required"
    );
  }

  return {
    schoolId: getSchoolId(req),
    userId: req.user.userId,
    roles: req.user.roles,
  };
}

// ==========================================
// 1. GET SECTION ATTENDANCE
// ==========================================

export async function getSectionAttendanceController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getSectionAttendance(
      getActor(req),

      attendanceQuerySchema.parse(req.query)
    );

    return sendSuccess(
      res,
      200,
      "Attendance retrieved successfully",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// SECTIONS THE USER CAN MARK (teacher: class-teacher sections, admin: all)
// ==========================================

export async function getAttendanceSectionsController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getAttendanceSections(getActor(req));
    return sendSuccess(res, 200, "Attendance sections retrieved successfully", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 2. MARK ATTENDANCE
// ==========================================

export async function markAttendanceController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.markAttendance(
      getActor(req),

      markAttendanceSchema.parse(req.body)
    );

    return sendSuccess(
      res,
      200,
      "Attendance saved successfully",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 3. STUDENT ATTENDANCE HISTORY
// ==========================================

export async function getStudentAttendanceHistoryController(
  req: Request,
  res: Response
) {
  try {
    const data =
      await service.getStudentAttendanceHistory(
        getActor(req),

        attendanceIdSchema.parse(
          req.params.studentId
        ),

        attendanceHistorySchema.parse(req.query)
      );

    return sendSuccess(
      res,
      200,
      "Student attendance history retrieved",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 4. PARENT: CHILD ATTENDANCE
// ==========================================

export async function getChildAttendanceController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getChildAttendance(
      getActor(req),

      attendanceIdSchema.parse(
        req.params.studentId
      ),

      attendanceHistorySchema.parse(req.query)
    );

    return sendSuccess(
      res,
      200,
      "Child attendance retrieved successfully",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 5. STUDENT: OWN ATTENDANCE
// ==========================================

export async function getMyAttendanceController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getMyAttendance(
      getActor(req),
      attendanceHistorySchema.parse(req.query)
    );

    return sendSuccess(
      res,
      200,
      "Attendance retrieved successfully",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}