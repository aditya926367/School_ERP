import type { Request, Response } from "express";

import { sendSuccess, handleAcademicError } from "../../utils/academic-response";
import { getInvoiceActor } from "./student-fee-bill.controller";
import { feeIdSchema } from "../../validations/accountant/fee-structure.validation";
import {
  editRequestIdSchema,
  editRequestQuerySchema,
  createEditRequestSchema,
  decideEditRequestSchema,
  updateAmountsSchema,
} from "../../validations/accountant/fee-edit-request.validation";
import * as service from "../../services/fee-edit-request.service";

// GET /api/accountant/fee-edit-requests  (admin + accountant)
export async function getEditRequestsController(req: Request, res: Response) {
  try {
    const data = await service.getEditRequests(getInvoiceActor(req), editRequestQuerySchema.parse(req.query));
    return sendSuccess(res, 200, "Fee amount change requests retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// GET /api/accountant/fee-edit-requests/summary  (admin + accountant)
export async function getEditRequestSummaryController(req: Request, res: Response) {
  try {
    const data = await service.getEditRequestSummary(getInvoiceActor(req));
    return sendSuccess(res, 200, "Fee amount change request counts retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// POST /api/accountant/fee-structures/:id/edit-requests  (accountant)
export async function createEditRequestController(req: Request, res: Response) {
  try {
    const data = await service.createEditRequest(
      getInvoiceActor(req),
      feeIdSchema.parse(req.params.id),
      createEditRequestSchema.parse(req.body)
    );
    return sendSuccess(res, 201, "Request sent to the admin", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// PATCH /api/accountant/fee-edit-requests/:id/cancel  (the requester)
export async function cancelEditRequestController(req: Request, res: Response) {
  try {
    const data = await service.cancelEditRequest(getInvoiceActor(req), editRequestIdSchema.parse(req.params.id));
    return sendSuccess(res, 200, "Request cancelled", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// PATCH /api/admin/fee-edit-requests/:id/decision  (admin only)
export async function decideEditRequestController(req: Request, res: Response) {
  try {
    const input = decideEditRequestSchema.parse(req.body);
    const data = await service.decideEditRequest(
      getInvoiceActor(req),
      editRequestIdSchema.parse(req.params.id),
      input
    );
    return sendSuccess(res, 200, input.decision === "approve" ? "Request approved" : "Request rejected", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// PATCH /api/accountant/fee-structures/:id/amounts  (admin directly; accountant with approval)
export async function updateAmountsController(req: Request, res: Response) {
  try {
    const data = await service.updateFeeStructureAmounts(
      getInvoiceActor(req),
      feeIdSchema.parse(req.params.id),
      updateAmountsSchema.parse(req.body)
    );
    return sendSuccess(res, 200, "Fee amounts updated", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
