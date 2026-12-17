import type {
  Request,
  Response,
} from "express";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import {
  getLibraryActor,
} from "./category.controller";

import {
  libraryFineIdSchema,
  collectLibraryFineSchema,
  waiveLibraryFineSchema,
  libraryFineQuerySchema,
  libraryFinePaymentQuerySchema,
  assessLibraryPenaltySchema,
} from "../../validations/library/library-fine.validation";

import * as service
  from "../../services/library-fine.service";

// ==========================================
// 1. GET FINES
// ==========================================

export async function getLibraryFinesController(
  req: Request,
  res: Response
) {

  try {

    const data = await service.getLibraryFines(

      getLibraryActor(req),

      libraryFineQuerySchema.parse(req.query)
    );

    return sendSuccess(
      res,
      200,
      "Library fines retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 2. GET FINE DETAILS
// ==========================================

export async function getLibraryFineByIdController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getLibraryFineById(

        getLibraryActor(req),

        libraryFineIdSchema.parse(
          req.params.id
        )
      );

    return sendSuccess(
      res,
      200,
      "Library fine retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 3. COLLECT PAYMENT
// ==========================================

export async function collectLibraryFineController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.collectLibraryFine(

        getLibraryActor(req),

        libraryFineIdSchema.parse(
          req.params.id
        ),

        collectLibraryFineSchema.parse(
          req.body
        )
      );

    return sendSuccess(

      res,

      data.replayed ? 200 : 201,

      data.replayed
        ? "Payment already recorded"
        : "Library fine payment collected",

      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 4. WAIVE FINE
// ==========================================

export async function waiveLibraryFineController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.waiveLibraryFine(

        getLibraryActor(req),

        libraryFineIdSchema.parse(
          req.params.id
        ),

        waiveLibraryFineSchema.parse(
          req.body
        )
      );

    return sendSuccess(
      res,
      200,
      "Outstanding library fine waived",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 5. PAYMENT HISTORY
// ==========================================

export async function getLibraryFinePaymentsController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getLibraryFinePayments(

        getLibraryActor(req),

        libraryFinePaymentQuerySchema.parse(
          req.query
        )
      );

    return sendSuccess(
      res,
      200,
      "Library fine payments retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 6. PAYMENT RECEIPT
// ==========================================

export async function getLibraryFineReceiptController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getLibraryFineReceipt(

        getLibraryActor(req),

        libraryFineIdSchema.parse(
          req.params.paymentId
        )
      );

    return sendSuccess(
      res,
      200,
      "Library fine receipt retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 7. FINE SUMMARY
// ==========================================

export async function getLibraryFineSummaryController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getLibraryFineSummary(
        getLibraryActor(req)
      );

    return sendSuccess(
      res,
      200,
      "Library fine summary retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}


// ==========================================
// DAMAGE / LOSS CHARGE
// ==========================================

export async function assessLibraryPenaltyController(
  req: Request,
  res: Response
) {

  try {

    const data = await service.assessLibraryPenalty(
      getLibraryActor(req),
      assessLibraryPenaltySchema.parse(req.body)
    );

    return sendSuccess(
      res,
      201,
      "Charge added",
      data
    );

  } catch (error) {
    return handleAcademicError(res, error);
  }
}
