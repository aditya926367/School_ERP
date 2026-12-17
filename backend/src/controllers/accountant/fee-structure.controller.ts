import type { Request, Response } from "express";

import { getSchoolId } from "../../utils/tenant";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import {
  feeIdSchema,
  createFeeHeadSchema,
  updateFeeHeadSchema,
  feeHeadQuerySchema,
  updateFeeStatusSchema,
  createFeeStructureSchema,
  addFeeStructureItemsSchema,
  updateFeeStructureSchema,
  feeStructureQuerySchema,
} from "../../validations/accountant/fee-structure.validation";

import * as service from "../../services/fee-structure.service";

// ==========================================
// 1. GET FEE HEADS
// ==========================================

export async function getFeeHeadsController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getFeeHeads(
      getSchoolId(req),

      feeHeadQuerySchema.parse(req.query)
    );

    return sendSuccess(
      res, 200, "Fee heads retrieved", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 2. GET FEE HEAD BY ID
// ==========================================

export async function getFeeHeadByIdController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getFeeHeadById(
      getSchoolId(req),

      feeIdSchema.parse(req.params.id)
    );

    return sendSuccess(
      res, 200, "Fee head retrieved", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 3. CREATE FEE HEAD
// ==========================================

export async function createFeeHeadController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.createFeeHead(
      getSchoolId(req),

      createFeeHeadSchema.parse(req.body)
    );

    return sendSuccess(
      res, 201, "Fee head created", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 4. UPDATE FEE HEAD
// ==========================================

export async function updateFeeHeadController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.updateFeeHead(
      getSchoolId(req),

      feeIdSchema.parse(req.params.id),

      updateFeeHeadSchema.parse(req.body)
    );

    return sendSuccess(
      res, 200, "Fee head updated", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 5. UPDATE FEE HEAD STATUS
// ==========================================

export async function updateFeeHeadStatusController(
  req: Request,
  res: Response
) {
  try {
    const input =
      updateFeeStatusSchema.parse(req.body);

    const data =
      await service.updateFeeHeadStatus(
        getSchoolId(req),

        feeIdSchema.parse(req.params.id),

        input.status
      );

    return sendSuccess(
      res, 200, "Fee head status updated", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 6. GET FEE STRUCTURES
// ==========================================

export async function getFeeStructuresController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getFeeStructures(
      getSchoolId(req),

      feeStructureQuerySchema.parse(req.query)
    );

    return sendSuccess(
      res, 200, "Fee structures retrieved", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 7. GET FEE STRUCTURE BY ID
// ==========================================

export async function getFeeStructureByIdController(
  req: Request,
  res: Response
) {
  try {
    const data =
      await service.getFeeStructureById(
        getSchoolId(req),

        feeIdSchema.parse(req.params.id)
      );

    return sendSuccess(
      res, 200, "Fee structure retrieved", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 8. CREATE FEE STRUCTURE
// ==========================================

export async function createFeeStructureController(
  req: Request,
  res: Response
) {
  try {
    const data =
      await service.createFeeStructure(
        getSchoolId(req),

        createFeeStructureSchema.parse(req.body)
      );

    return sendSuccess(
      res, 201, "Fee structure created", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 8b. ADD FEE HEADS TO A STRUCTURE
// ==========================================

export async function addFeeStructureItemsController(
  req: Request,
  res: Response
) {
  try {
    const data =
      await service.addFeeStructureItems(
        getSchoolId(req),
        feeIdSchema.parse(req.params.id),
        addFeeStructureItemsSchema.parse(req.body)
      );

    return sendSuccess(
      res, 201, "Fee heads added to the fee structure", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 9. UPDATE FEE STRUCTURE
// ==========================================

export async function updateFeeStructureController(
  req: Request,
  res: Response
) {
  try {
    const data =
      await service.updateFeeStructure(
        getSchoolId(req),

        feeIdSchema.parse(req.params.id),

        updateFeeStructureSchema.parse(req.body)
      );

    return sendSuccess(
      res, 200, "Fee structure updated", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 10. UPDATE FEE STRUCTURE STATUS
// ==========================================

export async function updateFeeStructureStatusController(
  req: Request,
  res: Response
) {
  try {
    const input =
      updateFeeStatusSchema.parse(req.body);

    const data =
      await service.updateFeeStructureStatus(
        getSchoolId(req),

        feeIdSchema.parse(req.params.id),

        input.status
      );

    return sendSuccess(
      res, 200, "Fee structure status updated", data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
