
import type { Request, Response } from "express";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import {
  getCommunicationActor,
} from "../common/notification.controller";

import {
  auditLogIdSchema,
  auditLogQuerySchema,
  auditSummaryQuerySchema,
} from "../../validations/admin/audit-log.validation";

import * as service from "../../services/audit-log.service";

export async function getAuditLogsController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getAuditLogs(
      getCommunicationActor(req),
      auditLogQuerySchema.parse(req.query)
    );

    return sendSuccess(
      res, 200, "Audit logs retrieved", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getAuditLogByIdController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getAuditLogById(
      getCommunicationActor(req),
      auditLogIdSchema.parse(req.params.id)
    );

    return sendSuccess(
      res, 200, "Audit log retrieved", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getAuditSummaryController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getAuditSummary(
      getCommunicationActor(req),
      auditSummaryQuerySchema.parse(req.query)
    );

    return sendSuccess(
      res, 200, "Audit summary retrieved", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getAuditFiltersController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getAuditFilters(
      getCommunicationActor(req)
    );

    return sendSuccess(
      res, 200, "Audit filters retrieved", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
