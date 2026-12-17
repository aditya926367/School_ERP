import type { Request, Response } from "express";

import { getSchoolId } from "../../utils/tenant";
import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import {
  classIdSchema,
  createClassSchema,
  updateClassSchema,
  createSectionSchema,
  updateSectionSchema,
  addClassSubjectSchema,
  updateClassSubjectSchema,
} from "../../validations/admin/admin-class.validation";

import * as service from "../../services/admin-class.service";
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

const idParam = (req: Request) => classIdSchema.parse(req.params.id);

// GET /api/admin/class-management
export async function getClassOverviewController(req: Request, res: Response) {
  try {
    const data = await service.getClassOverview(getSchoolId(req));
    return sendSuccess(res, 200, "Classes retrieved successfully", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// POST /api/admin/class-management/classes   { name }
export async function createClassController(req: Request, res: Response) {
  try {
    const data = await service.createClass(getActor(req), createClassSchema.parse(req.body));
    return sendSuccess(res, 201, "Class added", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// PATCH /api/admin/class-management/classes/:id   { name?, status? }
export async function updateClassController(req: Request, res: Response) {
  try {
    const data = await service.updateClass(
      getActor(req),
      idParam(req),
      updateClassSchema.parse(req.body)
    );
    return sendSuccess(res, 200, "Class updated", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// DELETE /api/admin/class-management/classes/:id
export async function deleteClassController(req: Request, res: Response) {
  try {
    await service.deleteClass(getActor(req), idParam(req));
    return sendSuccess(res, 200, "Class deleted");
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// POST /api/admin/class-management/classes/:id/sections   { name, capacity?, class_teacher_staff_id? }
export async function createSectionController(req: Request, res: Response) {
  try {
    const data = await service.createSection(
      getActor(req),
      idParam(req),
      createSectionSchema.parse(req.body)
    );
    return sendSuccess(res, 201, "Section added", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// PATCH /api/admin/class-management/sections/:id
export async function updateSectionController(req: Request, res: Response) {
  try {
    const data = await service.updateSection(
      getActor(req),
      idParam(req),
      updateSectionSchema.parse(req.body)
    );
    return sendSuccess(res, 200, "Section updated", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// DELETE /api/admin/class-management/sections/:id
export async function deleteSectionController(req: Request, res: Response) {
  try {
    await service.deleteSection(getActor(req), idParam(req));
    return sendSuccess(res, 200, "Section deleted");
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// POST /api/admin/class-management/classes/:id/subjects   { subject_id, teacher_staff_id? }
export async function addClassSubjectController(req: Request, res: Response) {
  try {
    const data = await service.addClassSubject(
      getActor(req),
      idParam(req),
      addClassSubjectSchema.parse(req.body)
    );
    return sendSuccess(res, 201, "Subject added to class", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// PATCH /api/admin/class-management/class-subjects/:id   { teacher_staff_id }
export async function updateClassSubjectController(req: Request, res: Response) {
  try {
    const { teacher_staff_id } = updateClassSubjectSchema.parse(req.body);
    const data = await service.updateClassSubjectTeacher(
      getActor(req),
      idParam(req),
      teacher_staff_id
    );
    return sendSuccess(res, 200, "Subject teacher updated", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// DELETE /api/admin/class-management/class-subjects/:id
export async function removeClassSubjectController(req: Request, res: Response) {
  try {
    await service.removeClassSubject(getActor(req), idParam(req));
    return sendSuccess(res, 200, "Subject removed from class");
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
