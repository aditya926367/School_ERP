import { Prisma } from "@prisma/client";
import { randomUUID, createHash } from "node:crypto";

import prisma from "../lib/prisma";

import {
  StudentError,
  toDate,
} from "./student.service";

import type { FinanceActor } from "./fee-assignment.service";

import type {
  CollectPaymentInput,
  OutstandingInvoiceQueryInput,
} from "../validations/accountant/fee-collection.validation";

// ==========================================
// FINANCE ACCESS CONTROL
// ==========================================

function requireFinanceAccess(actor: FinanceActor) {
  if (
    !actor.roles.includes("admin") &&
    !actor.roles.includes("accountant")
  ) {
    throw new StudentError(403, "Finance access required");
  }
}

// ==========================================
// CURRENT SCHOOL DATE
// ==========================================

function todayDate(): Date {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value;

  return toDate(
    `${get("year")}-${get("month")}-${get("day")}`
  );
}

// ==========================================
// MONEY VALIDATION
// ==========================================

function toMoney(value: string) {
  const amount = new Prisma.Decimal(value);

  if (
    amount.lessThanOrEqualTo(0) ||
    amount.greaterThan("9999999999.99") ||
    amount.decimalPlaces() > 2
  ) {
    throw new StudentError(400, "Invalid payment amount");
  }

  return amount;
}

// ==========================================
// RECEIPT NUMBER GENERATION
// ==========================================

function generateReceiptNumber(paymentDate: Date) {
  const date = paymentDate
    .toISOString()
    .slice(0, 10)
    .replace(/-/g, "");

  const unique = randomUUID()
    .replace(/-/g, "")
    .toUpperCase();

  return `REC-${date}-${unique}`;
}

// ==========================================
// IDEMPOTENCY REQUEST HASH
// ==========================================

function generateRequestHash(data: CollectPaymentInput) {
  const normalized = {
    student_id: data.student_id,
    payment_date: data.payment_date,
    amount: toMoney(data.amount).toFixed(2),
    payment_mode: data.payment_mode,

    transaction_reference:
      data.transaction_reference ?? null,

    remarks: data.remarks ?? null,

    allocations: data.allocations
      .map((item) => ({
        invoice_id: item.invoice_id,
        amount: toMoney(item.amount).toFixed(2),
      }))
      .sort((a, b) =>
        a.invoice_id.localeCompare(b.invoice_id)
      ),
  };

  return createHash("sha256")
    .update(JSON.stringify(normalized))
    .digest("hex");
}

// ==========================================
// CALCULATE SUCCESSFUL PAYMENTS
// ==========================================

async function getInvoicePaidAmount(
  tx: Prisma.TransactionClient,
  schoolId: string,
  invoiceId: string
) {
  const result = await tx.payment_allocations.aggregate({
    where: {
      school_id: schoolId,
      invoice_id: invoiceId,

      fee_payments: {
        status: "success",
      },
    },

    _sum: {
      amount: true,
    },
  });

  return result._sum.amount ?? new Prisma.Decimal(0);
}

// ==========================================
// PAYMENT RESPONSE INCLUDE
// ==========================================

const paymentInclude = {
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
          total_amount: true,
          status: true,
          due_date: true,
        },
      },
    },
  },
} satisfies Prisma.fee_paymentsInclude;

type PaymentRecord = Prisma.fee_paymentsGetPayload<{
  include: typeof paymentInclude;
}>;

// ==========================================
// FORMAT PAYMENT RESPONSE
// ==========================================

function formatPayment(payment: PaymentRecord) {
  const allocated = payment.payment_allocations.reduce(
    (sum, item) => sum.plus(item.amount),
    new Prisma.Decimal(0)
  );

  return {
    id: payment.id,
    student_id: payment.student_id,
    student: payment.students,
    receipt_no: payment.receipt_no,
    payment_date: payment.payment_date,
    payment_mode: payment.payment_mode,

    transaction_reference:
      payment.transaction_reference,

    amount: payment.amount.toFixed(2),

    allocated_amount: allocated.toFixed(2),

    unallocated_amount:
      payment.amount.minus(allocated).toFixed(2),

    status: payment.status,
    remarks: payment.remarks,
    collected_by_user_id: payment.collected_by_user_id,
    created_at: payment.created_at,

    allocations: payment.payment_allocations.map(
      (item) => ({
        invoice_id: item.invoice_id,

        invoice_no:
          item.student_invoices.invoice_no,

        amount: item.amount.toFixed(2),

        invoice_total:
          item.student_invoices.total_amount.toFixed(2),

        invoice_status:
          item.student_invoices.status,
      })
    ),
  };
}

// ==========================================
// CHECK EXISTING IDEMPOTENT PAYMENT
// ==========================================

async function findExistingPayment(
  tx: Prisma.TransactionClient,
  actor: FinanceActor,
  key: string,
  requestHash: string
) {
  const existing = await tx.fee_payments.findFirst({
    where: {
      school_id: actor.schoolId,
      idempotency_key: key,
    },

    include: paymentInclude,
  });

  if (!existing) {
    return null;
  }

  if (existing.request_hash !== requestHash) {
    throw new StudentError(
      409,
      "Idempotency key already used with different payment details"
    );
  }

  return {
    replayed: true,
    payment: formatPayment(existing),
  };
}

// ==========================================
// 1. COLLECT STUDENT PAYMENT
// ==========================================

export async function collectPayment(
  actor: FinanceActor,
  data: CollectPaymentInput
) {
  requireFinanceAccess(actor);

  const requestHash = generateRequestHash(data);

  try {
    return await prisma.$transaction(
      async (tx) => {

        // Check duplicate request

        const existing = await findExistingPayment(
          tx,
          actor,
          data.idempotency_key,
          requestHash
        );

        if (existing) {
          return existing;
        }

        // Validate payment date

        const paymentDate = toDate(data.payment_date);

        if (paymentDate > todayDate()) {
          throw new StudentError(
            400,
            "Payment date cannot be in the future"
          );
        }

        // Validate student

        const student = await tx.students.findFirst({
          where: {
            school_id: actor.schoolId,
            id: data.student_id,
          },

          select: {
            id: true,
          },
        });

        if (!student) {
          throw new StudentError(404, "Student not found");
        }

        // Validate total payment amount

        const paymentAmount = toMoney(data.amount);

        const allocatedAmount = data.allocations.reduce(
          (sum, item) => sum.plus(toMoney(item.amount)),
          new Prisma.Decimal(0)
        );

        if (!allocatedAmount.equals(paymentAmount)) {
          throw new StudentError(
            400,
            "Total allocations must equal payment amount"
          );
        }

        // Check duplicate transaction reference

        if (data.transaction_reference) {
          const duplicate = await tx.fee_payments.findFirst({
            where: {
              school_id: actor.schoolId,
              payment_mode: data.payment_mode,

              transaction_reference:
                data.transaction_reference,
            },

            select: {
              receipt_no: true,
            },
          });

          if (duplicate) {
            throw new StudentError(
              409,
              `Transaction already recorded: ${duplicate.receipt_no}`
            );
          }
        }

        // Retrieve invoices

        const invoiceIds = data.allocations.map(
          (item) => item.invoice_id
        );

        const invoices = await tx.student_invoices.findMany({
          where: {
            school_id: actor.schoolId,
            student_id: data.student_id,

            id: {
              in: invoiceIds,
            },
          },
        });

        if (invoices.length !== invoiceIds.length) {
          throw new StudentError(
            400,
            "One or more invoices do not belong to this student"
          );
        }

        const invoiceMap = new Map(
          invoices.map((invoice) => [
            invoice.id,
            invoice,
          ])
        );

        const validatedAllocations = [];

        // Validate every invoice balance

        for (const allocation of data.allocations) {
          const invoice = invoiceMap.get(
            allocation.invoice_id
          );

          if (!invoice) {
            throw new StudentError(404, "Invoice not found");
          }

          if (
            !["unpaid", "partially_paid", "paid"].includes(
              invoice.status
            )
          ) {
            throw new StudentError(
              409,
              `Invoice ${invoice.invoice_no} is not payable`
            );
          }

          if (paymentDate < invoice.invoice_date) {
            throw new StudentError(
              400,
              "Payment date cannot precede invoice date"
            );
          }

          const alreadyPaid = await getInvoicePaidAmount(
            tx,
            actor.schoolId,
            invoice.id
          );

          const outstanding =
            invoice.total_amount.minus(alreadyPaid);

          if (outstanding.lessThan(0)) {
            throw new StudentError(
              409,
              `Invoice ${invoice.invoice_no} requires reconciliation`
            );
          }

          if (outstanding.equals(0)) {
            throw new StudentError(
              409,
              `Invoice ${invoice.invoice_no} is already paid`
            );
          }

          const amount = toMoney(allocation.amount);

          if (amount.greaterThan(outstanding)) {
            throw new StudentError(
              400,
              `Payment exceeds outstanding balance for invoice ${invoice.invoice_no}`
            );
          }

          const remaining = outstanding.minus(amount);

          validatedAllocations.push({
            invoice_id: invoice.id,
            amount,
            remaining,

            status: remaining.equals(0)
              ? "paid"
              : "partially_paid",
          });
        }

        // Create payment record

        const payment = await tx.fee_payments.create({
          data: {
            school_id: actor.schoolId,
            student_id: data.student_id,

            receipt_no: generateReceiptNumber(paymentDate),

            payment_date: paymentDate,
            amount: paymentAmount,
            payment_mode: data.payment_mode,

            transaction_reference:
              data.transaction_reference ?? null,

            collected_by_user_id: actor.userId,

            remarks: data.remarks ?? null,

            idempotency_key: data.idempotency_key,
            request_hash: requestHash,

            status: "success",
          },
        });

        // Create invoice allocations

        await tx.payment_allocations.createMany({
          data: validatedAllocations.map(
            (allocation) => ({
              school_id: actor.schoolId,
              student_id: data.student_id,
              payment_id: payment.id,

              invoice_id: allocation.invoice_id,
              amount: allocation.amount,
            })
          ),
        });

        // Update invoice statuses

        for (const allocation of validatedAllocations) {
          const updated = await tx.student_invoices.updateMany({
            where: {
              school_id: actor.schoolId,
              student_id: data.student_id,
              id: allocation.invoice_id,
            },

            data: {
              status: allocation.status,
              updated_at: new Date(),
            },
          });

          if (updated.count !== 1) {
            throw new StudentError(
              409,
              "Invoice could not be updated"
            );
          }
        }

        // Retrieve completed payment

        const created = await tx.fee_payments.findFirst({
          where: {
            school_id: actor.schoolId,
            id: payment.id,
          },

          include: paymentInclude,
        });

        if (!created) {
          throw new StudentError(
            500,
            "Payment record could not be retrieved"
          );
        }

        return {
          replayed: false,

          payment: formatPayment(created),

          updated_invoices: validatedAllocations.map(
            (allocation) => ({
              invoice_id: allocation.invoice_id,

              allocated_amount:
                allocation.amount.toFixed(2),

              outstanding_amount:
                allocation.remaining.toFixed(2),

              status: allocation.status,
            })
          ),
        };
      },

      {
        isolationLevel: "Serializable",
        timeout: 60000,
      }
    );

  } catch (error) {

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      ["P2002", "P2034"].includes(error.code)
    ) {

      const existing = await findExistingPayment(
        prisma,
        actor,
        data.idempotency_key,
        requestHash
      );

      if (existing) {
        return existing;
      }

      throw new StudentError(
        409,
        "Payment conflict. Refresh outstanding balances and retry using the same idempotency key if the request is unchanged."
      );
    }

    throw error;
  }
}

// ==========================================
// 2. GET STUDENT OUTSTANDING INVOICES
// ==========================================

export async function getOutstandingInvoices(
  actor: FinanceActor,
  studentId: string,
  filters: OutstandingInvoiceQueryInput
) {
  requireFinanceAccess(actor);

  return prisma.$transaction(
    async (tx) => {

      const student = await tx.students.findFirst({
        where: {
          school_id: actor.schoolId,
          id: studentId,
        },

        select: {
          id: true,
          admission_no: true,
          first_name: true,
          last_name: true,
        },
      });

      if (!student) {
        throw new StudentError(404, "Student not found");
      }

      const invoices = await tx.student_invoices.findMany({
        where: {
          school_id: actor.schoolId,
          student_id: studentId,

          academic_year_id:
            filters.academic_year_id,

          status: {
            in: [
              "unpaid",
              "partially_paid",
              "paid",
            ],
          },
        },

        select: {
          id: true,
          invoice_no: true,
          invoice_date: true,
          due_date: true,
          billing_cycle: true,
          period_start: true,
          period_end: true,
          total_amount: true,
          status: true,

          payment_allocations: {
            where: {
              fee_payments: {
                status: "success",
              },
            },

            select: {
              amount: true,
            },
          },
        },

        orderBy: [
          { due_date: "asc" },
          { id: "asc" },
        ],
      });

      let totalOutstanding = new Prisma.Decimal(0);

      let totalOverdue = new Prisma.Decimal(0);

      const outstandingInvoices = [];

      const inconsistentInvoices = [];

      const today = todayDate();

      for (const invoice of invoices) {

        const paid = invoice.payment_allocations.reduce(
          (sum, allocation) =>
            sum.plus(allocation.amount),

          new Prisma.Decimal(0)
        );

        const outstanding =
          invoice.total_amount.minus(paid);

        if (outstanding.lessThan(0)) {

          inconsistentInvoices.push({
            invoice_id: invoice.id,
            invoice_no: invoice.invoice_no,

            excess_amount:
              outstanding.abs().toFixed(2),
          });

          continue;
        }

        if (outstanding.equals(0)) {
          continue;
        }

        const isOverdue =
          invoice.due_date !== null &&
          invoice.due_date < today;

        totalOutstanding =
          totalOutstanding.plus(outstanding);

        if (isOverdue) {
          totalOverdue =
            totalOverdue.plus(outstanding);
        }

        outstandingInvoices.push({
          id: invoice.id,
          invoice_no: invoice.invoice_no,
          invoice_date: invoice.invoice_date,
          due_date: invoice.due_date,
          billing_cycle: invoice.billing_cycle,
          period_start: invoice.period_start,
          period_end: invoice.period_end,

          total_amount:
            invoice.total_amount.toFixed(2),

          paid_amount: paid.toFixed(2),

          outstanding_amount:
            outstanding.toFixed(2),

          status: paid.greaterThan(0)
            ? "partially_paid"
            : "unpaid",

          is_overdue: isOverdue,
        });
      }

      const offset =
        (filters.page - 1) * filters.limit;

      return {
        student,

        summary: {
          total_outstanding:
            totalOutstanding.toFixed(2),

          total_overdue:
            totalOverdue.toFixed(2),

          outstanding_invoice_count:
            outstandingInvoices.length,

          reconciliation_required:
            inconsistentInvoices.length > 0,
        },

        inconsistent_invoices:
          inconsistentInvoices,

        invoices: outstandingInvoices.slice(
          offset,
          offset + filters.limit
        ),

        pagination: {
          page: filters.page,
          limit: filters.limit,

          total: outstandingInvoices.length,

          totalPages: Math.ceil(
            outstandingInvoices.length / filters.limit
          ),
        },
      };
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// 3. GET PAYMENT DETAILS
// ==========================================

export async function getPaymentById(
  actor: FinanceActor,
  paymentId: string
) {
  requireFinanceAccess(actor);

  return prisma.$transaction(
    async (tx) => {

      const payment = await tx.fee_payments.findFirst({
        where: {
          school_id: actor.schoolId,
          id: paymentId,
        },

        include: paymentInclude,
      });

      if (!payment) {
        throw new StudentError(
          404,
          "Payment not found"
        );
      }

      return formatPayment(payment);
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}