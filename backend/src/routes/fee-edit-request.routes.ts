// Fee structure amount changes with admin approval (see fee-edit-request.service.ts)
import { Router } from "express";

import {
  getEditRequestsController,
  createEditRequestController,
  cancelEditRequestController,
  decideEditRequestController,
  updateAmountsController,
} from "../controllers/accountant/fee-edit-request.controller";

// Mounted at /api/accountant (admin + accountant)
export const feeEditRequestRoutes = Router();

feeEditRequestRoutes.get("/fee-edit-requests", getEditRequestsController);
feeEditRequestRoutes.post("/fee-structures/:id/edit-requests", createEditRequestController);
feeEditRequestRoutes.patch("/fee-edit-requests/:id/cancel", cancelEditRequestController);
feeEditRequestRoutes.patch("/fee-structures/:id/amounts", updateAmountsController);

// Mounted at /api/admin (admin only)
export const feeEditDecisionRoutes = Router();

feeEditDecisionRoutes.get("/fee-edit-requests", getEditRequestsController);
feeEditDecisionRoutes.patch("/fee-edit-requests/:id/decision", decideEditRequestController);
