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
  inventoryReportQuerySchema,
  circulationReportQuerySchema,
  fineCollectionReportQuerySchema,
  procurementReportQuerySchema,
  lostDamagedReportQuerySchema,
  overdueReportQuerySchema,
  memberReportQuerySchema,
  stockReportQuerySchema,
} from "../../validations/library/library-report.validation";

import * as service
  from "../../services/library-report.service";

// ==========================================
// 1. INVENTORY REPORT
// ==========================================

export async function getInventoryReportController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getInventoryReport(

        getLibraryActor(req),

        inventoryReportQuerySchema.parse(
          req.query
        )
      );

    return sendSuccess(
      res,
      200,
      "Inventory report retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 2. CATEGORY REPORT
// ==========================================

export async function getCategoryReportController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getCategoryReport(
        getLibraryActor(req)
      );

    return sendSuccess(
      res,
      200,
      "Category report retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 3. CIRCULATION REPORT
// ==========================================

export async function getCirculationReportController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getCirculationReport(

        getLibraryActor(req),

        circulationReportQuerySchema.parse(
          req.query
        )
      );

    return sendSuccess(
      res,
      200,
      "Circulation report retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 4. OVERDUE REPORT
// ==========================================

export async function getOverdueReportController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getOverdueReport(

        getLibraryActor(req),

        overdueReportQuerySchema.parse(
          req.query
        )
      );

    return sendSuccess(
      res,
      200,
      "Overdue report retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 5. MEMBER REPORT
// ==========================================

export async function getMemberReportController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getMemberReport(

        getLibraryActor(req),

        memberReportQuerySchema.parse(
          req.query
        )
      );

    return sendSuccess(
      res,
      200,
      "Member report retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 6. FINE COLLECTION REPORT
// ==========================================

export async function getFineCollectionReportController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getFineCollectionReport(

        getLibraryActor(req),

        fineCollectionReportQuerySchema.parse(
          req.query
        )
      );

    return sendSuccess(
      res,
      200,
      "Fine collection report retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 7. PROCUREMENT REPORT
// ==========================================

export async function getProcurementReportController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getProcurementReport(

        getLibraryActor(req),

        procurementReportQuerySchema.parse(
          req.query
        )
      );

    return sendSuccess(
      res,
      200,
      "Procurement report retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 8. STOCK VERIFICATION REPORT
// ==========================================

export async function getStockVerificationReportController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getStockVerificationReport(

        getLibraryActor(req),

        stockReportQuerySchema.parse(
          req.query
        )
      );

    return sendSuccess(
      res,
      200,
      "Stock verification report retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 9. LOST AND DAMAGED BOOKS REPORT
// ==========================================

export async function getLostDamagedReportController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getLostDamagedReport(

        getLibraryActor(req),

        lostDamagedReportQuerySchema.parse(
          req.query
        )
      );

    return sendSuccess(
      res,
      200,
      "Lost and damaged books report retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}
