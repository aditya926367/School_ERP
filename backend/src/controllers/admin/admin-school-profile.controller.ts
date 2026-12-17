import type { Request, Response } from "express";

import { getSchoolId } from "../../utils/tenant";
import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import {
  brandingKindSchema,
  updateSchoolProfileSchema,
  uploadBrandingSchema,
} from "../../validations/admin/admin-school-profile.validation";

import * as service from "../../services/admin-school-profile.service";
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

// GET /api/admin/school-profile
export async function getSchoolProfileController(req: Request, res: Response) {
  try {
    const data = await service.getSchoolProfile(getSchoolId(req));
    return sendSuccess(res, 200, "School profile retrieved successfully", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// PATCH /api/admin/school-profile
export async function updateSchoolProfileController(req: Request, res: Response) {
  try {
    const data = await service.updateSchoolProfile(
      getActor(req),
      updateSchoolProfileSchema.parse(req.body)
    );
    return sendSuccess(res, 200, "School profile saved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// PUT /api/admin/school-profile/branding/:kind   { file_name, data_url }
export async function uploadBrandingController(req: Request, res: Response) {
  try {
    const data = await service.uploadBrandingFile(
      getActor(req),
      brandingKindSchema.parse(req.params.kind),
      uploadBrandingSchema.parse(req.body)
    );
    return sendSuccess(res, 200, "File uploaded", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// DELETE /api/admin/school-profile/branding/:kind
export async function removeBrandingController(req: Request, res: Response) {
  try {
    const data = await service.removeBrandingFile(getActor(req), brandingKindSchema.parse(req.params.kind));
    return sendSuccess(res, 200, "File removed", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// GET /api/school/header  (any logged-in school user)
export async function getSchoolHeaderController(req: Request, res: Response) {
  try {
    const data = await service.getSchoolHeader(getSchoolId(req));
    return sendSuccess(res, 200, "School header retrieved successfully", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// GET /api/school/header/logo  (any logged-in school user, logo only)
export async function getSchoolLogoController(req: Request, res: Response) {
  try {
    return sendFile(res, await service.getBrandingFile(getSchoolId(req), "logo"));
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// GET /api/admin/school-profile/branding/:kind/file
export async function getBrandingFileController(req: Request, res: Response) {
  try {
    const file = await service.getBrandingFile(getSchoolId(req), brandingKindSchema.parse(req.params.kind));
    return sendFile(res, file);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

function sendFile(res: Response, file: { fileName: string; mimeType: string; data: Buffer }) {
  res.setHeader("Content-Type", file.mimeType);
  res.setHeader("Cache-Control", "private, no-cache");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader(
    "Content-Disposition",
    `inline; filename="${encodeURIComponent(file.fileName)}"`
  );
  return res.status(200).send(file.data);
}
