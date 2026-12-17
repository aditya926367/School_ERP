// ======================================================================
// ADD STAFF feature (non-teaching staff: accountant, librarian, driver...)
// All files of this feature:
//   Frontend page : frontend/src/pages/admin/addStaff.tsx      (route /admin/add-staff)
//   Frontend API  : frontend/api/addStaffApi.ts
//   Backend route : backend/src/routes/addStaff.routes.ts (API /api/admin/add-staff)
//   Controller    : backend/src/controllers/admin/addStaff.controller.ts
//   Service       : backend/src/services/addStaff.service.ts
//   Validation    : backend/src/validations/addStaff.validation.ts
// ======================================================================

import type { Request, Response } from "express";

import { getSchoolId } from "../../utils/tenant";
import { sendSuccess, handleAcademicError } from "../../utils/academic-response";

import {
  staffIdSchema,
  createStaffSchema,
  updateStaffSchema,
  updateStaffStatusSchema,
  staffQuerySchema,
  addStaffRoleSchema,
} from "../../validations/admin/addStaff.validation";

import * as service from "../../services/addStaff.service";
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

// GET /api/admin/add-staff/form-options
export async function getStaffFormOptionsController(req: Request, res: Response) {
  try {
    const data = await service.getStaffFormOptions(getSchoolId(req));
    return sendSuccess(res, 200, "Form options retrieved successfully", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// POST /api/admin/add-staff/roles   { name }
export async function addStaffRoleController(req: Request, res: Response) {
  try {
    const { name } = addStaffRoleSchema.parse(req.body);
    const data = await service.addStaffRole(getActor(req), name);
    return sendSuccess(res, 201, "Staff role saved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// GET /api/admin/add-staff
export async function getStaffListController(req: Request, res: Response) {
  try {
    const data = await service.getStaffList(getSchoolId(req), staffQuerySchema.parse(req.query));
    return sendSuccess(res, 200, "Staff retrieved successfully", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// GET /api/admin/add-staff/:id
export async function getStaffByIdController(req: Request, res: Response) {
  try {
    const data = await service.getStaffById(getSchoolId(req), staffIdSchema.parse(req.params.id));
    return sendSuccess(res, 200, "Staff member retrieved successfully", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// GET /api/admin/add-staff/:id/photo
export async function getStaffPhotoController(req: Request, res: Response) {
  try {
    const photo = await service.getStaffPhoto(getSchoolId(req), staffIdSchema.parse(req.params.id));

    res.setHeader("Content-Type", photo.mimeType);
    res.setHeader("Cache-Control", "private, max-age=86400");
    res.setHeader("X-Content-Type-Options", "nosniff");
    return res.status(200).send(photo.data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// POST /api/admin/add-staff
export async function createStaffController(req: Request, res: Response) {
  try {
    const data = await service.createStaff(getActor(req), createStaffSchema.parse(req.body));
    return sendSuccess(res, 201, "Staff member added successfully", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// PATCH /api/admin/add-staff/:id
export async function updateStaffController(req: Request, res: Response) {
  try {
    const data = await service.updateStaff(
      getActor(req),
      staffIdSchema.parse(req.params.id),
      updateStaffSchema.parse(req.body)
    );
    return sendSuccess(res, 200, "Staff member updated successfully", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// PATCH /api/admin/add-staff/:id/status
export async function updateStaffStatusController(req: Request, res: Response) {
  try {
    const { status } = updateStaffStatusSchema.parse(req.body);
    const data = await service.updateStaffStatus(
      getActor(req),
      staffIdSchema.parse(req.params.id),
      status
    );
    return sendSuccess(res, 200, "Staff status updated", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// POST /api/admin/add-staff/:id/reset-password
export async function resetStaffPasswordController(req: Request, res: Response) {
  try {
    const data = await service.resetStaffPassword(getActor(req), staffIdSchema.parse(req.params.id));
    return sendSuccess(res, 200, "Password reset successfully", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// DELETE /api/admin/add-staff/:id
export async function deleteStaffController(req: Request, res: Response) {
  try {
    await service.deleteStaff(getActor(req), staffIdSchema.parse(req.params.id));
    return sendSuccess(res, 200, "Staff member deleted successfully");
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
