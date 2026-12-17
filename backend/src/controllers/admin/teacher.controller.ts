import type { Request, Response } from "express";

import { getSchoolId } from "../../utils/tenant";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import {
  staffIdSchema,
  createStaffSchema,
  updateStaffSchema,
  updateStaffStatusSchema,
  updateTeacherProfileSchema,
  assignClassTeacherSchema,
  assignTeacherSubjectSchema,
  staffQuerySchema,
} from "../../validations/admin/teacher.validation";

import * as service from "../../services/teacher.service";

// 1. Get all staff

export async function getStaffController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getStaff(
      getSchoolId(req),
      staffQuerySchema.parse(req.query)
    );

    return sendSuccess(
      res, 200, "Staff retrieved successfully", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// 2. Get staff details

export async function getStaffByIdController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getStaffById(
      getSchoolId(req),
      staffIdSchema.parse(req.params.id)
    );

    return sendSuccess(
      res, 200, "Staff retrieved successfully", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// 3. Create staff

export async function createStaffController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.createStaff(
      getSchoolId(req),
      createStaffSchema.parse(req.body)
    );

    return sendSuccess(
      res, 201, "Staff created successfully", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// 4. Update staff

export async function updateStaffController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.updateStaff(
      getSchoolId(req),
      staffIdSchema.parse(req.params.id),
      updateStaffSchema.parse(req.body)
    );

    return sendSuccess(
      res, 200, "Staff updated successfully", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// 5. Update staff status

export async function updateStaffStatusController(
  req: Request,
  res: Response
) {
  try {
    const input = updateStaffStatusSchema.parse(req.body);

    const data = await service.updateStaffStatus(
      getSchoolId(req),
      staffIdSchema.parse(req.params.id),
      input.status
    );

    return sendSuccess(
      res, 200, "Staff status updated", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// 6. Update teacher profile

export async function updateTeacherProfileController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.updateTeacherProfile(
      getSchoolId(req),
      staffIdSchema.parse(req.params.id),
      updateTeacherProfileSchema.parse(req.body)
    );

    return sendSuccess(
      res, 200, "Teacher profile updated", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// 7. Assign class teacher

export async function assignClassTeacherController(
  req: Request,
  res: Response
) {
  try {
    const input = assignClassTeacherSchema.parse(req.body);

    const data = await service.assignClassTeacher(
      getSchoolId(req),
      input.section_id,
      input.staff_id
    );

    return sendSuccess(
      res, 200, "Class teacher assignment updated", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// 8. Assign teacher subject

export async function assignTeacherSubjectController(
  req: Request,
  res: Response
) {
  try {
    const input =
      assignTeacherSubjectSchema.parse(req.body);

    const data = await service.assignTeacherSubject(
      getSchoolId(req),
      input.class_subject_id,
      input.staff_id
    );

    return sendSuccess(
      res, 200, "Subject assignment updated", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// 9. Get teacher assignments

export async function getTeacherAssignmentsController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getTeacherAssignments(
      getSchoolId(req),
      staffIdSchema.parse(req.params.id)
    );

    return sendSuccess(
      res, 200, "Teacher assignments retrieved", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}