import type { Request, Response } from "express";

import { getSchoolId } from "../utils/tenant";

import {
  sendSuccess,
  handleAcademicError,
} from "../utils/academic-response";

import {
  admissionIdSchema,
  createAdmissionSchema,
  updateAdmissionSchema,
  admissionQuerySchema,
  updateAdmissionStatusSchema,
  convertAdmissionSchema,
  admissionDocumentSchema,
} from "../validations/admin/admission.validation";

import * as service from "../services/admission.service";

// 1. Get admissions
export async function getAdmissionsController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getAdmissions(
      getSchoolId(req),
      admissionQuerySchema.parse(req.query)
    );

    return sendSuccess(
      res, 200, "Admissions retrieved successfully", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// 2. Get admission details
export async function getAdmissionByIdController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getAdmissionById(
      getSchoolId(req),
      admissionIdSchema.parse(req.params.id)
    );

    return sendSuccess(
      res, 200, "Admission retrieved successfully", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// 3. Create admission
export async function createAdmissionController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.createAdmission(
      getSchoolId(req),
      createAdmissionSchema.parse(req.body)
    );

    return sendSuccess(
      res, 201, "Admission application created", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// 4. Update admission
export async function updateAdmissionController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.updateAdmission(
      getSchoolId(req),
      admissionIdSchema.parse(req.params.id),
      updateAdmissionSchema.parse(req.body)
    );

    return sendSuccess(
      res, 200, "Admission updated successfully", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// 5. Update admission status
export async function updateAdmissionStatusController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.updateAdmissionStatus(
      getSchoolId(req),
      admissionIdSchema.parse(req.params.id),
      updateAdmissionStatusSchema.parse(req.body)
    );

    return sendSuccess(
      res, 200, "Admission status updated", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// 6. Convert admission into student
export async function convertAdmissionController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.convertAdmission(
      getSchoolId(req),
      admissionIdSchema.parse(req.params.id),
      convertAdmissionSchema.parse(req.body)
    );

    return sendSuccess(
      res, 201, "Admission converted successfully", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// 7. Link document
export async function addAdmissionDocumentController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.addAdmissionDocument(
      getSchoolId(req),
      admissionIdSchema.parse(req.params.id),
      admissionDocumentSchema.parse(req.body)
    );

    return sendSuccess(
      res, 201, "Admission document linked", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}