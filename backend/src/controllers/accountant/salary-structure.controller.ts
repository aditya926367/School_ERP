import type {
  Request,
  Response,
} from "express";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import {
  getInvoiceActor,
} from "./student-fee-bill.controller";

import {
  salaryIdSchema,
  createSalaryStructureSchema,
  salaryStructureQuerySchema,
  effectiveSalaryQuerySchema,
} from "../../validations/accountant/salary-structure.validation";

import * as service
  from "../../services/salary-structure.service";

// ==========================================
// 1. CREATE SALARY STRUCTURE
// ==========================================

export async function createSalaryStructureController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.createSalaryStructure(

        getInvoiceActor(req),

        createSalaryStructureSchema.parse(
          req.body
        )
      );

    return sendSuccess(
      res,
      201,
      "Salary structure created successfully",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 2. GET ALL SALARY STRUCTURES
// ==========================================

export async function getSalaryStructuresController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getSalaryStructures(

        getInvoiceActor(req),

        salaryStructureQuerySchema.parse(
          req.query
        )
      );

    return sendSuccess(
      res,
      200,
      "Salary structures retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 3. GET SALARY STRUCTURE DETAILS
// ==========================================

export async function getSalaryStructureByIdController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getSalaryStructureById(

        getInvoiceActor(req),

        salaryIdSchema.parse(
          req.params.id
        )
      );

    return sendSuccess(
      res,
      200,
      "Salary structure retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 4. GET EFFECTIVE STAFF SALARY
// ==========================================

export async function getEffectiveSalaryController(
  req: Request,
  res: Response
) {

  try {

    const filters =
      effectiveSalaryQuerySchema.parse(
        req.query
      );

    const data =
      await service.getEffectiveSalary(

        getInvoiceActor(req),

        salaryIdSchema.parse(
          req.params.staffId
        ),

        filters.as_of_date
      );

    return sendSuccess(
      res,
      200,
      "Effective salary retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 5. GET SALARY REVISION HISTORY
// ==========================================

export async function getSalaryHistoryController(
  req: Request,
  res: Response
) {

  try {

    const data =
      await service.getSalaryHistory(

        getInvoiceActor(req),

        salaryIdSchema.parse(
          req.params.staffId
        )
      );

    return sendSuccess(
      res,
      200,
      "Salary history retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}