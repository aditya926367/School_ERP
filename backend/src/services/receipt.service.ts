import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";

import {
  StudentError,
  toDate,
} from "./student.service";

import type {
  FinanceActor,
} from "./fee-assignment.service";

import type {
  PaymentHistoryQuery,
  PersonalPaymentHistoryQuery,
} from "../validations/accountant/receipt.validation";

// ==========================================
// FINANCE ACCESS CONTROL
// ==========================================

function requireFinanceAccess(
  actor: FinanceActor
) {
  if (
    !actor.roles.includes("admin") &&
    !actor.roles.includes("accountant")
  ) {
    throw new StudentError(
      403,
      "Finance access required"
    );
  }
}

// ==========================================
// PAYMENT INCLUDE
// ==========================================

export const receiptInclude = {
  students: {
    select: {
      id: true,
      admission_no: true,
      first_name: true,
      last_name: true,
    },
  },

  payment_allocations: {
    include: {
      student_invoices: {
        select: {
          id: true,
          invoice_no: true,
          billing_cycle: true,
          period_start: true,
          period_end: true,
          total_amount: true,
          academic_years: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
    },
  },
} satisfies Prisma.fee_paymentsInclude;

type ReceiptRecord =
  Prisma.fee_paymentsGetPayload<{
    include: typeof receiptInclude;
  }>;

// ==========================================
// FORMAT PAYMENT RECORD
// ==========================================

export function formatPayment(
  payment: ReceiptRecord,
  personal = false
) {
  const allocatedAmount =
    payment.payment_allocations.reduce(
      (sum, item) =>
        sum.plus(item.amount),

      new Prisma.Decimal(0)
    );

  return {
    id: payment.id,

    receipt_no: payment.receipt_no,

    student: payment.students,

    payment_date: payment.payment_date,

    payment_mode: payment.payment_mode,

    transaction_reference:
      personal
        ? null
        : payment.transaction_reference,

    amount:
      payment.amount.toFixed(2),

    allocated_amount:
      allocatedAmount.toFixed(2),

    unallocated_amount:
      payment.amount
        .minus(allocatedAmount)
        .toFixed(2),

    status: payment.status,

    remarks:
      personal ? null : payment.remarks,

    created_at: payment.created_at,

    allocations:
      payment.payment_allocations.map(
        (item) => ({
          invoice_id:
            item.invoice_id,

          invoice_no:
            item.student_invoices.invoice_no,

          academic_year:
            item.student_invoices.academic_years,

          billing_cycle:
            item.student_invoices.billing_cycle,

          period_start:
            item.student_invoices.period_start,

          period_end:
            item.student_invoices.period_end,

          invoice_total:
            item.student_invoices.total_amount
              .toFixed(2),

          amount:
            item.amount.toFixed(2),
        })
      ),
  };
}

// ==========================================
// BUILD PAYMENT FILTERS
// ==========================================

export function buildPaymentWhere(
  schoolId: string,
  filters: PaymentHistoryQuery,
  personal = false
): Prisma.fee_paymentsWhereInput {

  const where:
    Prisma.fee_paymentsWhereInput = {

      school_id: schoolId,

      student_id: filters.student_id,

      payment_mode: filters.payment_mode,

      status: filters.status,
    };

  if (
    filters.from_date ||
    filters.to_date
  ) {
    where.payment_date = {
      gte: filters.from_date
        ? toDate(filters.from_date)
        : undefined,

      lte: filters.to_date
        ? toDate(filters.to_date)
        : undefined,
    };
  }

  if (filters.search) {
    const searchFilters:
      Prisma.fee_paymentsWhereInput[] = [

        {
          receipt_no: {
            contains: filters.search,

            mode: "insensitive",
          },
        },

        {
          students: {
            admission_no: {
              contains: filters.search,

              mode: "insensitive",
            },
          },
        },

        {
          students: {
            first_name: {
              contains: filters.search,

              mode: "insensitive",
            },
          },
        },

        {
          students: {
            last_name: {
              contains: filters.search,

              mode: "insensitive",
            },
          },
        },
      ];

    if (!personal) {
      searchFilters.push({
        transaction_reference: {
          contains: filters.search,

          mode: "insensitive",
        },
      });
    }

    where.OR = searchFilters;
  }

  return where;
}

// ==========================================
// LIST PAYMENT HISTORY
// ==========================================

async function listPayments(
  tx: Prisma.TransactionClient,
  schoolId: string,
  filters: PaymentHistoryQuery,
  personal = false
) {
  const where = buildPaymentWhere(
    schoolId,
    filters,
    personal
  );

  const payments =
    await tx.fee_payments.findMany({
      where,

      include: receiptInclude,

      skip:
        (filters.page - 1) *
        filters.limit,

      take: filters.limit,

      orderBy: [
        { payment_date: "desc" },
        { created_at: "desc" },
        { id: "asc" },
      ],
    });

  const total =
    await tx.fee_payments.count({
      where,
    });

  const successfulWhere:
    Prisma.fee_paymentsWhereInput = {
      AND: [
        where,
        { status: "success" },
      ],
    };

  const summary =
    await tx.fee_payments.aggregate({
      where: successfulWhere,

      _sum: {
        amount: true,
      },

      _count: {
        _all: true,
      },
    });

  return {
    summary: {
      total_collected:
        (
          summary._sum.amount ??
          new Prisma.Decimal(0)
        ).toFixed(2),

      successful_payment_count:
        summary._count._all,
    },

    payments:
      payments.map((payment) =>
        formatPayment(
          payment,
          personal
        )
      ),

    pagination: {
      page: filters.page,

      limit: filters.limit,

      total,

      totalPages: Math.ceil(
        total / filters.limit
      ),
    },
  };
}

// ==========================================
// 1. ADMIN / ACCOUNTANT PAYMENT HISTORY
// ==========================================

export async function getPaymentHistory(
  actor: FinanceActor,
  filters: PaymentHistoryQuery
) {
  requireFinanceAccess(actor);

  return prisma.$transaction(
    (tx) =>
      listPayments(
        tx,
        actor.schoolId,
        filters
      ),

    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// 2. PAYMENT COLLECTION SUMMARY
// ==========================================

export async function getCollectionSummary(
  actor: FinanceActor,
  filters: PaymentHistoryQuery
) {
  requireFinanceAccess(actor);

  const where =
    buildPaymentWhere(
      actor.schoolId,
      filters
    );

  const successfulWhere:
    Prisma.fee_paymentsWhereInput = {
      AND: [
        where,
        { status: "success" },
      ],
    };

  return prisma.$transaction(
    async (tx) => {

      const records =
        await tx.fee_payments.groupBy({
          by: ["payment_mode"],

          where: successfulWhere,

          _sum: {
            amount: true,
          },

          _count: {
            _all: true,
          },

          orderBy: {
            payment_mode: "asc",
          },
        });

      let total =
        new Prisma.Decimal(0);

      let paymentCount = 0;

      const paymentModes =
        records.map((record) => {

          const amount =
            record._sum.amount ??
            new Prisma.Decimal(0);

          total = total.plus(amount);

          paymentCount +=
            record._count._all;

          return {
            payment_mode:
              record.payment_mode,

            amount:
              amount.toFixed(2),

            payment_count:
              record._count._all,
          };
        });

      return {
        total_collected:
          total.toFixed(2),

        payment_count:
          paymentCount,

        payment_modes:
          paymentModes,
      };
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// RESOLVE STUDENT / PARENT ACCESS
// ==========================================

async function resolveStudent(
  tx: Prisma.TransactionClient,
  actor: FinanceActor,
  childId?: string
) {
  if (childId) {

    if (!actor.roles.includes("parent")) {
      throw new StudentError(
        403,
        "Parent access required"
      );
    }

    const child =
      await tx.student_guardians.findFirst({
        where: {
          school_id: actor.schoolId,

          student_id: childId,

          parents_guardians: {
            user_id: actor.userId,

            users: {
              status: "active",
            },
          },
        },

        select: {
          student_id: true,
        },
      });

    if (!child) {
      throw new StudentError(
        404,
        "Student not found"
      );
    }

    return child.student_id;
  }

  if (!actor.roles.includes("student")) {
    throw new StudentError(
      403,
      "Student access required"
    );
  }

  const student =
    await tx.students.findFirst({
      where: {
        school_id: actor.schoolId,

        user_id: actor.userId,

        status: "active",
      },

      select: {
        id: true,
      },
    });

  if (!student) {
    throw new StudentError(
      404,
      "Student profile not found"
    );
  }

  return student.id;
}

// ==========================================
// 3. STUDENT / PARENT PAYMENT HISTORY
// ==========================================

export async function getPersonalPaymentHistory(
  actor: FinanceActor,
  filters: PersonalPaymentHistoryQuery,
  childId?: string
) {
  return prisma.$transaction(
    async (tx) => {

      const studentId =
        await resolveStudent(
          tx,
          actor,
          childId
        );

      return listPayments(
        tx,

        actor.schoolId,

        {
          ...filters,

          student_id: studentId,

          status: "success",
        },

        true
      );
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// HELPER: GENERATE RECEIPT DATA
// ==========================================

async function buildReceipt(
  tx: Prisma.TransactionClient,
  schoolId: string,
  paymentId: string,
  studentId?: string,
  personal = false
) {
  const payment =
    await tx.fee_payments.findFirst({
      where: {
        id: paymentId,

        school_id: schoolId,

        student_id: studentId,
      },

      include: receiptInclude,
    });

  if (!payment) {
    throw new StudentError(
      404,
      "Payment not found"
    );
  }

  if (payment.status !== "success") {
    throw new StudentError(
      409,
      "Receipt is available only for successful payments"
    );
  }

  const school =
    await tx.schools.findUnique({
      where: {
        id: schoolId,
      },

      select: {
        id: true,
        name: true,
        school_code: true,
        address: true,
        phone: true,
        email: true,
        logo_url: true,
        currency: true,
      },
    });

  if (!school) {
    throw new StudentError(
      404,
      "School not found"
    );
  }

  const collectedBy =
    payment.collected_by_user_id

      ? await tx.users.findFirst({
          where: {
            school_id: schoolId,

            id: payment.collected_by_user_id,
          },

          select: {
            full_name: true,
          },
        })

      : null;

  const formatted =
    formatPayment(
      payment,
      personal
    );

  return {
    document_type: "fee_receipt",

    school,

    ...formatted,

    collected_by:
      collectedBy?.full_name ?? null,

    generated_at: new Date(),
  };
}

// ==========================================
// 4. ADMIN / ACCOUNTANT RECEIPT
// ==========================================

export async function getReceipt(
  actor: FinanceActor,
  paymentId: string
) {
  requireFinanceAccess(actor);

  return prisma.$transaction(
    (tx) =>
      buildReceipt(
        tx,
        actor.schoolId,
        paymentId
      ),

    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// 5. STUDENT / PARENT RECEIPT
// ==========================================

export async function getPersonalReceipt(
  actor: FinanceActor,
  paymentId: string,
  childId?: string
) {
  return prisma.$transaction(
    async (tx) => {

      const studentId =
        await resolveStudent(
          tx,
          actor,
          childId
        );

      return buildReceipt(
        tx,
        actor.schoolId,
        paymentId,
        studentId,
        true
      );
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}