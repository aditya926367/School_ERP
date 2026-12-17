import type { Request, Response } from "express";

import { getSchoolId } from "../../utils/tenant";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import {
  resultIdSchema,
  resultQuerySchema,
  personalResultQuerySchema,
} from "../../validations/common/result.validation";

import { getExamActor } from "./exam.controller";

import * as service from "../../services/result.service";

export async function getExamResultsController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getExamResults(
      getSchoolId(req),
      resultIdSchema.parse(req.params.examId),
      resultQuerySchema.parse(req.query)
    );

    return sendSuccess(res, 200, "Exam results retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function publishResultsController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.publishResults(
      getSchoolId(req),
      resultIdSchema.parse(req.params.examId)
    );

    return sendSuccess(res, 200, "Results published", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getMyResultsController(
  req: Request,
  res: Response
) {
  try {
    const input = personalResultQuerySchema.parse(req.query);

    const data = await service.getPersonalResults(
      getExamActor(req),
      input.academic_year_id
    );

    return sendSuccess(res, 200, "Results retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getMyReportCardController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getPersonalReportCard(
      getExamActor(req),
      resultIdSchema.parse(req.params.examId)
    );

    return sendSuccess(res, 200, "Report card retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getChildResultsController(
  req: Request,
  res: Response
) {
  try {
    const input = personalResultQuerySchema.parse(req.query);

    const data = await service.getPersonalResults(
      getExamActor(req),
      input.academic_year_id,
      resultIdSchema.parse(req.params.studentId)
    );

    return sendSuccess(res, 200, "Child results retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getChildReportCardController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getPersonalReportCard(
      getExamActor(req),
      resultIdSchema.parse(req.params.examId),
      resultIdSchema.parse(req.params.studentId)
    );

    return sendSuccess(res, 200, "Child report card retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}