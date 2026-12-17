import type {
  Request,
  Response,
} from "express";

import { getSchoolId } from "../../utils/tenant";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import {
  StudentError,
} from "../../services/student.service";

import type {
  FinanceActor,
} from "../../services/fee-assignment.service";

import {
  invoiceIdSchema,
  generateInvoiceSchema,
  bulkInvoiceSchema,
  invoiceQuerySchema,
  personalInvoiceQuerySchema,
} from "../../validations/accountant/student-fee-bill.validation";

import * as service
  from "../../services/student-fee-bill.service";

// ==========================================
// AUTHENTICATED ACTOR
// ==========================================

export function getInvoiceActor(
  req: Request
): FinanceActor {
  if (!req.user?.userId) {
    throw new StudentError(
      401,
      "Authentication required"
    );
  }

  return {
    schoolId: getSchoolId(req),

    userId: req.user.userId,

    roles: req.user.roles,
  };
}

// ==========================================
// 1. GENERATE INVOICE
// ==========================================

export async function generateInvoiceController(
  req: Request,
  res: Response
) {
  try {
    const data =
      await service.generateInvoice(
        getInvoiceActor(req),

        generateInvoiceSchema.parse(
          req.body
        )
      );

    return sendSuccess(
      res,
      201,
      "Invoice generated successfully",
      data
    );
  } catch (error) {
    return handleAcademicError(
      res,
      error
    );
  }
}

// ==========================================
// 2. BULK INVOICE GENERATION
// ==========================================

export async function bulkGenerateInvoicesController(
  req: Request,
  res: Response
) {
  try {
    const data =
      await service.bulkGenerateInvoices(
        getInvoiceActor(req),

        bulkInvoiceSchema.parse(req.body)
      );

    return sendSuccess(
      res,
      201,
      "Invoices generated successfully",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 3. GET INVOICES
// ==========================================

export async function getInvoicesController(
  req: Request,
  res: Response
) {
  try {
    const data =
      await service.getInvoices(
        getInvoiceActor(req),

        invoiceQuerySchema.parse(
          req.query
        )
      );

    return sendSuccess(
      res,
      200,
      "Invoices retrieved",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 4. GET INVOICE DETAILS
// ==========================================

export async function getInvoiceByIdController(
  req: Request,
  res: Response
) {
  try {
    const data =
      await service.getInvoiceById(
        getInvoiceActor(req),

        invoiceIdSchema.parse(
          req.params.id
        )
      );

    return sendSuccess(
      res,
      200,
      "Invoice retrieved",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 5. STUDENT: MY INVOICES
// ==========================================

export async function getMyInvoicesController(
  req: Request,
  res: Response
) {
  try {
    const data =
      await service.getPersonalInvoices(
        getInvoiceActor(req),

        personalInvoiceQuerySchema.parse(
          req.query
        )
      );

    return sendSuccess(
      res,
      200,
      "Student invoices retrieved",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 6. STUDENT: INVOICE DETAILS
// ==========================================

export async function getMyInvoiceByIdController(
  req: Request,
  res: Response
) {
  try {
    const data =
      await service.getPersonalInvoiceById(
        getInvoiceActor(req),

        invoiceIdSchema.parse(
          req.params.id
        )
      );

    return sendSuccess(
      res,
      200,
      "Student invoice retrieved",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 7. PARENT: CHILD INVOICES
// ==========================================

export async function getChildInvoicesController(
  req: Request,
  res: Response
) {
  try {
    const data =
      await service.getPersonalInvoices(
        getInvoiceActor(req),

        personalInvoiceQuerySchema.parse(
          req.query
        ),

        invoiceIdSchema.parse(
          req.params.studentId
        )
      );

    return sendSuccess(
      res,
      200,
      "Child invoices retrieved",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// ==========================================
// 8. PARENT: CHILD INVOICE DETAILS
// ==========================================

export async function getChildInvoiceByIdController(
  req: Request,
  res: Response
) {
  try {
    const data =
      await service.getPersonalInvoiceById(
        getInvoiceActor(req),

        invoiceIdSchema.parse(
          req.params.id
        ),

        invoiceIdSchema.parse(
          req.params.studentId
        )
      );

    return sendSuccess(
      res,
      200,
      "Child invoice retrieved",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}