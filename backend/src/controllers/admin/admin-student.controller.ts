import type { Request, Response } from "express";

import { getSchoolId } from "../../utils/tenant";
import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import {
  studentRecordIdSchema,
  createStudentRecordSchema,
  updateStudentRecordSchema,
  studentRecordQuerySchema,
  addClassSchema,
  addSectionSchema,
  addAcademicYearSchema,
} from "../../validations/admin/admin-student.validation";

import * as service from "../../services/admin-student.service";
import type { CommunicationActor } from "../../services/notification.service";

function getActor(req: Request): CommunicationActor {
  if (!req.user) {
    throw new Error("Authenticated user is missing");
  }
  return {
    schoolId: getSchoolId(req),
    userId: req.user.userId,
    roles: req.user.roles,
  };
}

// GET /api/admin/student-records/form-options
export async function getStudentFormOptionsController(req: Request, res: Response) {
  try {
    const data = await service.getStudentFormOptions(getSchoolId(req));
    return sendSuccess(res, 200, "Form options retrieved successfully", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// POST /api/admin/student-records/form-options/class   { name }
export async function addClassController(req: Request, res: Response) {
  try {
    const { name } = addClassSchema.parse(req.body);
    const data = await service.addClass(getActor(req), name);
    return sendSuccess(res, 201, "Class saved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// POST /api/admin/student-records/form-options/section   { class_id, name, capacity? }
export async function addSectionController(req: Request, res: Response) {
  try {
    const data = await service.addSection(getActor(req), addSectionSchema.parse(req.body));
    return sendSuccess(res, 201, "Section saved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// POST /api/admin/student-records/form-options/academic-year   { name, start_date, end_date }
export async function addAcademicYearController(req: Request, res: Response) {
  try {
    const data = await service.addAcademicYear(getActor(req), addAcademicYearSchema.parse(req.body));
    return sendSuccess(res, 201, "Academic year saved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// GET /api/admin/student-records
export async function getStudentRecordsController(req: Request, res: Response) {
  try {
    const data = await service.getStudentRecords(
      getSchoolId(req),
      studentRecordQuerySchema.parse(req.query)
    );
    return sendSuccess(res, 200, "Students retrieved successfully", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// GET /api/admin/student-records/:id
export async function getStudentRecordController(req: Request, res: Response) {
  try {
    const data = await service.getStudentRecord(
      getSchoolId(req),
      studentRecordIdSchema.parse(req.params.id)
    );
    return sendSuccess(res, 200, "Student retrieved successfully", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// POST /api/admin/student-records
export async function createStudentRecordController(req: Request, res: Response) {
  try {
    const data = await service.createStudentRecord(
      getActor(req),
      createStudentRecordSchema.parse(req.body)
    );
    return sendSuccess(res, 201, "Student added successfully", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// PATCH /api/admin/student-records/:id
export async function updateStudentRecordController(req: Request, res: Response) {
  try {
    const data = await service.updateStudentRecord(
      getActor(req),
      studentRecordIdSchema.parse(req.params.id),
      updateStudentRecordSchema.parse(req.body)
    );
    return sendSuccess(res, 200, "Student updated successfully", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// POST /api/admin/student-records/:id/login
// Creates the student's login, or resets its password. The password is returned once.
export async function issueStudentLoginController(req: Request, res: Response) {
  try {
    const data = await service.issueStudentLogin(
      getActor(req),
      studentRecordIdSchema.parse(req.params.id)
    );
    return sendSuccess(
      res,
      data.created ? 201 : 200,
      data.created ? "Student login created" : "Student password reset",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
