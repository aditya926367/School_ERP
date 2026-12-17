import type { Request, Response } from "express";

import { getSchoolId } from "../../utils/tenant";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import {
  attendanceIdSchema,
} from "../../validations/common/attendance.validation";

import {
  markStaffAttendanceSchema,
  staffAttendanceQuerySchema,
  staffAttendanceHistorySchema,
} from "../../validations/admin/staff-attendance.validation";

import * as service from "../../services/staff-attendance.service";

// ==========================================
// 1. GET DAILY STAFF ATTENDANCE
// ==========================================

export async function getStaffAttendanceController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getStaffAttendance(
      getSchoolId(req),

      staffAttendanceQuerySchema.parse(req.query)
    );

    return sendSuccess(
      res,
      200,
      "Staff attendance retrieved successfully",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 2. MARK STAFF ATTENDANCE
// ==========================================

export async function markStaffAttendanceController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.markStaffAttendance(
      getSchoolId(req),

      markStaffAttendanceSchema.parse(req.body)
    );

    return sendSuccess(
      res,
      200,
      "Staff attendance saved successfully",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 3. STAFF ATTENDANCE HISTORY
// ==========================================

export async function getStaffAttendanceHistoryController(
  req: Request,
  res: Response
) {
  try {
    const data =
      await service.getStaffAttendanceHistory(
        getSchoolId(req),

        attendanceIdSchema.parse(
          req.params.staffId
        ),

        staffAttendanceHistorySchema.parse(
          req.query
        )
      );

    return sendSuccess(
      res,
      200,
      "Staff attendance history retrieved",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}