import type { Request, Response } from "express";

import { getSchoolId } from "../../utils/tenant";
import { sendSuccess, handleAcademicError } from "../../utils/academic-response";

import {
  createAcademicTerm,
  updateAcademicTerm,
  deleteAcademicTerm,
} from "../../services/academic-term.service";

import {
  academicYearIdSchema,
  academicTermIdSchema,
  createAcademicTermSchema,
  updateAcademicTermSchema,
} from "../../validations/admin/academic-year.validation";

// POST /api/admin/academic-years/:id/terms
export async function createAcademicTermController(req: Request, res: Response) {
  try {
    const data = await createAcademicTerm(
      getSchoolId(req),
      academicYearIdSchema.parse(req.params.id),
      createAcademicTermSchema.parse(req.body)
    );

    return sendSuccess(res, 201, "Term created successfully", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// PATCH /api/admin/academic-years/:id/terms/:termId
export async function updateAcademicTermController(req: Request, res: Response) {
  try {
    const data = await updateAcademicTerm(
      getSchoolId(req),
      academicYearIdSchema.parse(req.params.id),
      academicTermIdSchema.parse(req.params.termId),
      updateAcademicTermSchema.parse(req.body)
    );

    return sendSuccess(res, 200, "Term updated successfully", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// DELETE /api/admin/academic-years/:id/terms/:termId
export async function deleteAcademicTermController(req: Request, res: Response) {
  try {
    const data = await deleteAcademicTerm(
      getSchoolId(req),
      academicYearIdSchema.parse(req.params.id),
      academicTermIdSchema.parse(req.params.termId)
    );

    return sendSuccess(res, 200, "Term deleted successfully", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
