import type { Request, Response } from "express";

import { getSchoolId } from "../../utils/tenant";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import { StudentError } from "../../services/student.service";

import {
  timetableIdSchema,
  createTimetableSchema,
  updateTimetableSchema,
  timetableQuerySchema,
  personalTimetableQuerySchema,
} from "../../validations/common/timetable.validation";

import * as service from "../../services/timetable.service";

function getUserId(req: Request): string {
  if (!req.user?.userId) {
    throw new StudentError(
      401,
      "Authentication required"
    );
  }

  return req.user.userId;
}

// ==========================================
// ADMIN: FORM OPTIONS (sections, class subjects + teachers, current year)
// ==========================================

export async function getTimetableOptionsController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getTimetableOptions(getSchoolId(req));
    return sendSuccess(res, 200, "Timetable options retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 1. ADMIN: GET SECTION TIMETABLE
// ==========================================

export async function getTimetableController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getTimetable(
      getSchoolId(req),

      timetableQuerySchema.parse(req.query)
    );

    return sendSuccess(
      res,
      200,
      "Timetable retrieved successfully",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 2. ADMIN: GET TIMETABLE ENTRY
// ==========================================

export async function getTimetableByIdController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getTimetableById(
      getSchoolId(req),

      timetableIdSchema.parse(req.params.id)
    );

    return sendSuccess(
      res,
      200,
      "Timetable entry retrieved",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 3. ADMIN: CREATE PERIOD
// ==========================================

export async function createTimetableController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.createTimetable(
      getSchoolId(req),

      createTimetableSchema.parse(req.body)
    );

    return sendSuccess(
      res,
      201,
      "Timetable entry created successfully",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 4. ADMIN: UPDATE PERIOD
// ==========================================

export async function updateTimetableController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.updateTimetable(
      getSchoolId(req),

      timetableIdSchema.parse(req.params.id),

      updateTimetableSchema.parse(req.body)
    );

    return sendSuccess(
      res,
      200,
      "Timetable entry updated successfully",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 5. ADMIN: DELETE PERIOD
// ==========================================

export async function deleteTimetableController(
  req: Request,
  res: Response
) {
  try {
    await service.deleteTimetable(
      getSchoolId(req),

      timetableIdSchema.parse(req.params.id)
    );

    return sendSuccess(
      res,
      200,
      "Timetable entry deleted successfully"
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 6. TEACHER: MY TIMETABLE
// ==========================================

export async function getMyTeacherTimetableController(
  req: Request,
  res: Response
) {
  try {
    const data =
      await service.getMyTeacherTimetable(
        getSchoolId(req),

        getUserId(req),

        personalTimetableQuerySchema.parse(
          req.query
        )
      );

    return sendSuccess(
      res,
      200,
      "Teacher timetable retrieved",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// Period 1..N with times, built from the whole school's timetable
export async function getSchoolPeriodSlotsController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getSchoolPeriodSlots(
      getSchoolId(req),
      personalTimetableQuerySchema.parse(req.query),
      // Teacher route: use the teacher's own campus timetables only
      getUserId(req)
    );

    return sendSuccess(res, 200, "School periods retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 7. PARENT: CHILD TIMETABLE
// ==========================================

export async function getChildTimetableController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getChildTimetable(
      getSchoolId(req),

      getUserId(req),

      timetableIdSchema.parse(
        req.params.studentId
      ),

      personalTimetableQuerySchema.parse(
        req.query
      )
    );

    return sendSuccess(
      res,
      200,
      "Child timetable retrieved",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
// ==========================================
// 8. STUDENT: MY TIMETABLE (student from the login session)
// ==========================================

export async function getMyStudentTimetableController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getMyStudentTimetable(
      getSchoolId(req),
      getUserId(req),
      personalTimetableQuerySchema.parse(req.query)
    );

    return sendSuccess(res, 200, "Student timetable retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
