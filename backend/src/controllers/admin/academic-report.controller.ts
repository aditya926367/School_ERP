
import type { Request, Response } from "express";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import {
  getCommunicationActor,
} from "../common/notification.controller";

import {
  academicOverviewQuerySchema,
  academicPerformanceQuerySchema,
  studentPerformanceQuerySchema,
  rankReportQuerySchema,
} from "../../validations/admin/academic-report.validation";

import * as service from "../../services/academic-report.service";

export async function getAcademicOverviewController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getAcademicOverview(
      getCommunicationActor(req),
      academicOverviewQuerySchema.parse(req.query)
    );

    return sendSuccess(res, 200, "Academic overview retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getClassPerformanceController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getClassPerformance(
      getCommunicationActor(req),
      academicPerformanceQuerySchema.parse(req.query)
    );

    return sendSuccess(res, 200, "Class performance retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getSubjectPerformanceController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getSubjectPerformance(
      getCommunicationActor(req),
      academicPerformanceQuerySchema.parse(req.query)
    );

    return sendSuccess(res, 200, "Subject performance retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getStudentPerformanceController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getStudentPerformance(
      getCommunicationActor(req),
      studentPerformanceQuerySchema.parse(req.query)
    );

    return sendSuccess(res, 200, "Student performance retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getRankReportController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getRankReport(
      getCommunicationActor(req),
      rankReportQuerySchema.parse(req.query)
    );

    return sendSuccess(res, 200, "Rank report retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
