import type { Request, Response } from "express";

import { getSchoolId } from "../../utils/tenant";
import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import {
  teacherIdSchema,
  createTeacherSchema,
  updateTeacherSchema,
  updateTeacherStatusSchema,
  teacherQuerySchema,
} from "../../validations/admin/admin-teacher.validation";

import {
  optionCategorySchema,
  addOptionSchema,
} from "../../validations/admin/admin-teacher.validation";

import * as service from "../../services/admin-teacher.service";
import * as optionsService from "../../services/teacher-options.service";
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

// GET /api/admin/teachers/form-options
export async function getTeacherFormOptionsController(req: Request, res: Response) {
  try {
    const data = await optionsService.getTeacherFormOptions(getSchoolId(req));
    return sendSuccess(res, 200, "Form options retrieved successfully", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// POST /api/admin/teachers/form-options/:category   { name }
export async function addTeacherOptionController(req: Request, res: Response) {
  try {
    const category = optionCategorySchema.parse(req.params.category);
    const { name } = addOptionSchema.parse(req.body);
    const data = await optionsService.addTeacherOption(getActor(req), category, name);
    return sendSuccess(res, 201, "Option saved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// GET /api/admin/teachers
export async function getTeachersController(req: Request, res: Response) {
  try {
    const data = await service.getTeachers(
      getSchoolId(req),
      teacherQuerySchema.parse(req.query)
    );
    return sendSuccess(res, 200, "Teachers retrieved successfully", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// GET /api/admin/teachers/:id
export async function getTeacherByIdController(req: Request, res: Response) {
  try {
    const data = await service.getTeacherById(
      getSchoolId(req),
      teacherIdSchema.parse(req.params.id)
    );
    return sendSuccess(res, 200, "Teacher retrieved successfully", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// GET /api/admin/teachers/:id/photo
export async function getTeacherPhotoController(req: Request, res: Response) {
  try {
    const photo = await service.getTeacherPhoto(
      getSchoolId(req),
      teacherIdSchema.parse(req.params.id)
    );

    res.setHeader("Content-Type", photo.mimeType);
    res.setHeader("Cache-Control", "private, max-age=86400");
    res.setHeader("X-Content-Type-Options", "nosniff");
    return res.status(200).send(photo.data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// POST /api/admin/teachers
export async function createTeacherController(req: Request, res: Response) {
  try {
    const data = await service.createTeacher(
      getActor(req),
      createTeacherSchema.parse(req.body)
    );
    return sendSuccess(res, 201, "Teacher added successfully", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// PATCH /api/admin/teachers/:id
export async function updateTeacherController(req: Request, res: Response) {
  try {
    const data = await service.updateTeacher(
      getActor(req),
      teacherIdSchema.parse(req.params.id),
      updateTeacherSchema.parse(req.body)
    );
    return sendSuccess(res, 200, "Teacher updated successfully", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// PATCH /api/admin/teachers/:id/status
export async function updateTeacherStatusController(req: Request, res: Response) {
  try {
    const { status } = updateTeacherStatusSchema.parse(req.body);
    const data = await service.updateTeacherStatus(
      getActor(req),
      teacherIdSchema.parse(req.params.id),
      status
    );
    return sendSuccess(res, 200, "Teacher status updated", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// POST /api/admin/teachers/:id/reset-password
export async function resetTeacherPasswordController(req: Request, res: Response) {
  try {
    const data = await service.resetTeacherPassword(
      getActor(req),
      teacherIdSchema.parse(req.params.id)
    );
    return sendSuccess(res, 200, "Password reset successfully", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// DELETE /api/admin/teachers/:id
export async function deleteTeacherController(req: Request, res: Response) {
  try {
    await service.deleteTeacher(
      getActor(req),
      teacherIdSchema.parse(req.params.id)
    );
    return sendSuccess(res, 200, "Teacher deleted successfully");
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
