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
  expenseIdSchema,
  createExpenseSchema,
  updateExpenseSchema,
  payExpenseSchema,
  cancelExpenseSchema,
  expenseQuerySchema,
} from "../../validations/accountant/expense.validation";

import * as service
  from "../../services/expense.service";

// ==========================================
// 1. CREATE EXPENSE
// ==========================================

export async function createExpenseController(
  req: Request,
  res: Response
) {

  try {

    const data = await service.createExpense(
      getInvoiceActor(req),

      createExpenseSchema.parse(req.body)
    );

    return sendSuccess(
      res,
      201,
      "Expense created successfully",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 2. GET ALL EXPENSES
// ==========================================

export async function getExpensesController(
  req: Request,
  res: Response
) {

  try {

    const data = await service.getExpenses(
      getInvoiceActor(req),

      expenseQuerySchema.parse(req.query)
    );

    return sendSuccess(
      res,
      200,
      "Expenses retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 3. GET EXPENSE DETAILS
// ==========================================

export async function getExpenseByIdController(
  req: Request,
  res: Response
) {

  try {

    const data = await service.getExpenseById(
      getInvoiceActor(req),

      expenseIdSchema.parse(req.params.id)
    );

    return sendSuccess(
      res,
      200,
      "Expense retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 4. UPDATE EXPENSE
// ==========================================

export async function updateExpenseController(
  req: Request,
  res: Response
) {

  try {

    const data = await service.updateExpense(
      getInvoiceActor(req),

      expenseIdSchema.parse(req.params.id),

      updateExpenseSchema.parse(req.body)
    );

    return sendSuccess(
      res,
      200,
      "Expense updated successfully",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 5. SUBMIT EXPENSE
// ==========================================

export async function submitExpenseController(
  req: Request,
  res: Response
) {

  try {

    const data = await service.submitExpense(
      getInvoiceActor(req),

      expenseIdSchema.parse(req.params.id)
    );

    return sendSuccess(
      res,
      200,
      "Expense submitted for approval",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 6. APPROVE EXPENSE
// ==========================================

export async function approveExpenseController(
  req: Request,
  res: Response
) {

  try {

    const data = await service.approveExpense(
      getInvoiceActor(req),

      expenseIdSchema.parse(req.params.id)
    );

    return sendSuccess(
      res,
      200,
      "Expense approved successfully",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 7. RECORD EXPENSE PAYMENT
// ==========================================

export async function payExpenseController(
  req: Request,
  res: Response
) {

  try {

    const data = await service.payExpense(
      getInvoiceActor(req),

      expenseIdSchema.parse(req.params.id),

      payExpenseSchema.parse(req.body)
    );

    return sendSuccess(
      res,
      200,
      "Expense payment recorded successfully",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 8. CANCEL EXPENSE
// ==========================================

export async function cancelExpenseController(
  req: Request,
  res: Response
) {

  try {

    const data = await service.cancelExpense(
      getInvoiceActor(req),

      expenseIdSchema.parse(req.params.id),

      cancelExpenseSchema.parse(req.body)
    );

    return sendSuccess(
      res,
      200,
      "Expense cancelled successfully",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// 9. EXPENSE SUMMARY
// ==========================================

export async function getExpenseSummaryController(
  req: Request,
  res: Response
) {

  try {

    const data = await service.getExpenseSummary(
      getInvoiceActor(req),

      expenseQuerySchema.parse(req.query)
    );

    return sendSuccess(
      res,
      200,
      "Expense summary retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}