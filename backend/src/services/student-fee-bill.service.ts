import { Prisma } from "@prisma/client";

import { randomUUID } from "node:crypto";

import prisma from "../lib/prisma";

import {
  StudentError,
  toDate,
} from "./student.service";

import {
  requireAssignment,
  calculateDiscount,
} from "./fee-assignment.service";

import type {
  FinanceActor,
} from "./fee-assignment.service";

import type {
  GenerateInvoiceInput,
  BulkInvoiceInput,
  InvoiceQueryInput,
  PersonalInvoiceQueryInput,
} from "../validations/accountant/student-fee-bill.validation";

// ==========================================
// ACCESS CONTROL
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
// CURRENT SCHOOL DATE
// ==========================================

function todayDate(): Date {
  const parts = new Intl.DateTimeFormat(
    "en-CA",
    {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }
  ).formatToParts(new Date());

  const get = (type: string) =>
    parts.find(
      (part) => part.type === type
    )?.value;

  return toDate(
    `${get("year")}-${get("month")}-${get("day")}`
  );
}

function dateString(date: Date) {
  return date.toISOString().slice(0, 10);
}

// ==========================================
// DATE HELPERS
// ==========================================

function addMonths(
  date: Date,
  months: number
) {
  const year = date.getUTCFullYear();

  const month = date.getUTCMonth() + months;

  const day = date.getUTCDate();

  const lastDay = new Date(
    Date.UTC(year, month + 1, 0)
  ).getUTCDate();

  return new Date(
    Date.UTC(
      year,
      month,
      Math.min(day, lastDay)
    )
  );
}

function previousDay(date: Date) {
  return new Date(
    date.getTime() - 86400000
  );
}

// ==========================================
// BILLING PERIOD CALCULATION
// ==========================================

function calculateBillingPeriod(
  yearStart: Date,
  yearEnd: Date,
  frequency: string,
  cycle: number
) {
  if (
    frequency === "yearly" ||
    frequency === "one_time"
  ) {
    if (cycle !== 1) {
      throw new StudentError(
        400,
        "Only billing cycle 1 is allowed"
      );
    }

    return {
      periodStart: yearStart,
      periodEnd: yearEnd,
    };
  }

  const frequencies: Record<string, number> = {
    monthly: 1,
    quarterly: 3,
    half_yearly: 6,
  };

  const months = frequencies[frequency];

  if (!months) {
    throw new StudentError(
      400,
      "Unsupported billing frequency"
    );
  }

  const periodStart = addMonths(
    yearStart,
    (cycle - 1) * months
  );

  const nextPeriod = addMonths(
    yearStart,
    cycle * months
  );

  if (periodStart > yearEnd) {
    throw new StudentError(
      400,
      "Billing cycle is outside the academic year"
    );
  }

  const calculatedEnd =
    previousDay(nextPeriod);

  const periodEnd =
    calculatedEnd > yearEnd
      ? yearEnd
      : calculatedEnd;

  return {
    periodStart,
    periodEnd,
  };
}

// ==========================================
// DUE DATE CALCULATION
// ==========================================

function calculateDueDate(
  periodStart: Date,
  periodEnd: Date,
  dueDay: number | null,
  invoiceDate: Date,
  customDueDate?: string
) {
  if (customDueDate) {
    const dueDate = toDate(customDueDate);

    if (dueDate < invoiceDate) {
      throw new StudentError(
        400,
        "Due date cannot precede invoice date"
      );
    }

    return dueDate;
  }

  const year = periodStart.getUTCFullYear();

  const month = periodStart.getUTCMonth();

  const lastDayOfMonth = new Date(
    Date.UTC(year, month + 1, 0)
  ).getUTCDate();

  let dueDate = dueDay === null
    ? periodEnd
    : new Date(
        Date.UTC(
          year,
          month,
          Math.min(dueDay, lastDayOfMonth)
        )
      );

  if (dueDate < periodStart) {
    dueDate = periodStart;
  }

  if (dueDate > periodEnd) {
    dueDate = periodEnd;
  }

  // Do not issue a new invoice with an
  // already expired due date.

  if (dueDate < invoiceDate) {
    dueDate = invoiceDate;
  }

  return dueDate;
}

// ==========================================
// UNIQUE INVOICE NUMBER
// ==========================================

function generateInvoiceNumber(
  invoiceDate: Date
) {
  const date = dateString(invoiceDate)
    .replace(/-/g, "");

  const unique = randomUUID()
    .replace(/-/g, "")
    .toUpperCase();

  return `INV-${date}-${unique}`;
}

// ==========================================
// RESPONSE INCLUDE
// ==========================================

export const invoiceInclude = {
  students: {
    select: {
      id: true,
      admission_no: true,
      first_name: true,
      last_name: true,
    },
  },

  academic_years: {
    select: {
      id: true,
      name: true,
    },
  },

  invoice_items: true,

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
} satisfies Prisma.student_invoicesInclude;

type InvoiceRecord =
  Prisma.student_invoicesGetPayload<{
    include: typeof invoiceInclude;
  }>;

// ==========================================
// CALCULATE INVOICE BALANCE
// ==========================================

export function formatInvoice(
  invoice: InvoiceRecord
) {
  const paidAmount =
    invoice.payment_allocations.reduce(
      (sum, allocation) =>
        sum.plus(allocation.amount),

      new Prisma.Decimal(0)
    );

  const outstanding =
    invoice.total_amount.minus(paidAmount);

  let paymentStatus = "unpaid";

  if (invoice.status === "cancelled") {
    paymentStatus = "cancelled";

  } else if (outstanding.lessThan(0)) {
    paymentStatus = "inconsistent";

  } else if (outstanding.equals(0)) {
    paymentStatus = "paid";

  } else if (paidAmount.greaterThan(0)) {
    paymentStatus = "partially_paid";
  }

  return {
    ...invoice,

    subtotal:
      invoice.subtotal?.toFixed(2) ?? null,

    discount_amount:
      invoice.discount_amount?.toFixed(2)
      ?? null,

    fine_amount:
      invoice.fine_amount.toFixed(2),

    total_amount:
      invoice.total_amount.toFixed(2),

    paid_amount:
      paidAmount.toFixed(2),

    outstanding_amount:
      invoice.status === "cancelled"
        ? "0.00"
        : outstanding.toFixed(2),

    payment_status: paymentStatus,

    is_overdue:
      invoice.status !== "cancelled" &&
      outstanding.greaterThan(0) &&
      invoice.due_date !== null &&
      invoice.due_date < todayDate(),
  };
}

// ==========================================
// FIND INVOICE
// ==========================================

async function requireInvoice(
  tx: Prisma.TransactionClient,
  schoolId: string,
  invoiceId: string,
  studentId?: string
) {
  const invoice =
    await tx.student_invoices.findFirst({
      where: {
        school_id: schoolId,

        id: invoiceId,

        student_id: studentId,
      },

      include: invoiceInclude,
    });

  if (!invoice) {
    throw new StudentError(
      404,
      "Student invoice not found"
    );
  }

  return invoice;
}

// ==========================================
// CREATE INVOICE RECORD
// ==========================================

// ==========================================
// ONE-TIME FEES (ADMISSION)
// ==========================================

// "Admission fee", "admission", "ADMISSION_FEE", "QA_Admission"...
export function isAdmissionFeeHead(name: string, code: string) {
  return [name, code].some((value) =>
    /admission/i.test(value.replace(/[\s_-]/g, ""))
  );
}

async function withoutBilledOneTimeFees<
  T extends { fee_head_id: string }
>(
  tx: Prisma.TransactionClient,
  schoolId: string,
  assignmentId: string,
  frequency: string,
  items: T[]
): Promise<T[]> {
  // Yearly and one-time structures are billed once anyway
  if (frequency === "yearly" || frequency === "one_time") {
    return items;
  }

  const heads = await tx.fee_heads.findMany({
    where: {
      school_id: schoolId,
      id: { in: items.map((item) => item.fee_head_id) },
    },
    select: { id: true, name: true, code: true },
  });

  const oneTimeIds = new Set(
    heads
      .filter((head) => isAdmissionFeeHead(head.name, head.code))
      .map((head) => head.id)
  );

  if (!oneTimeIds.size) {
    return items;
  }

  const billed = await tx.invoice_items.findMany({
    where: {
      school_id: schoolId,
      fee_head_id: { in: [...oneTimeIds] },
      student_invoices: {
        assignment_id: assignmentId,
        status: { not: "cancelled" },
      },
    },
    select: { fee_head_id: true },
  });

  const alreadyBilled = new Set(
    billed.map((row) => row.fee_head_id)
  );

  return items.filter(
    (item) => !alreadyBilled.has(item.fee_head_id)
  );
}

async function createInvoiceRecord(
  tx: Prisma.TransactionClient,
  actor: FinanceActor,
  data: GenerateInvoiceInput
) {
  const assignment = await requireAssignment(
    tx,
    actor.schoolId,
    data.assignment_id
  );

  if (assignment.status !== "active") {
    throw new StudentError(
      409,
      "Fee assignment is inactive"
    );
  }

  const structure =
    assignment.fee_structures;

  const year = await tx.academic_years.findUnique({
    where: {
      school_id_id: {
        school_id: actor.schoolId,
        id: structure.academic_year_id,
      },
    },
  });

  if (!year || year.status === "completed") {
    throw new StudentError(
      409,
      "Academic year is not writable"
    );
  }

  const enrollment =
    await tx.student_enrollments.findFirst({
      where: {
        school_id: actor.schoolId,

        student_id: assignment.student_id,

        academic_year_id:
          structure.academic_year_id,

        class_id: structure.class_id,

        status: "active",

        students: {
          status: "active",
        },
      },
    });

  if (!enrollment) {
    throw new StudentError(
      409,
      "Student does not have an eligible active enrollment"
    );
  }

  // ========================================
  // CALCULATE BILLING PERIOD
  // ========================================

  const {
    periodStart,
    periodEnd,
  } = calculateBillingPeriod(
    year.start_date,
    year.end_date,
    structure.frequency,
    data.billing_cycle
  );

  if (
    periodEnd < assignment.assigned_date
  ) {
    throw new StudentError(
      400,
      "Billing period ended before fee assignment"
    );
  }

  // ========================================
  // DUPLICATE INVOICE CHECK
  // ========================================

  const duplicate =
    await tx.student_invoices.findFirst({
      where: {
        school_id: actor.schoolId,

        assignment_id: assignment.id,

        billing_cycle: data.billing_cycle,
      },
    });

  if (duplicate) {
    throw new StudentError(
      409,
      `A fee bill for this billing period already exists: ${duplicate.invoice_no}`
    );
  }

  const assignedItems =
    assignment.student_fee_assignment_items;

  if (!assignedItems.length) {
    throw new StudentError(
      400,
      "Fee assignment contains no items"
    );
  }

  // The admission fee is paid once: in a monthly / quarterly /
  // half-yearly structure it goes on the first bill of the
  // assignment only, not on every instalment.
  const items = await withoutBilledOneTimeFees(
    tx,
    actor.schoolId,
    assignment.id,
    structure.frequency,
    assignedItems
  );

  if (!items.length) {
    throw new StudentError(
      409,
      "Nothing to bill for this period: the one-time fees were already billed"
    );
  }

  // Prevent overlapping fee heads
  // from other assignment-based invoices.

  const overlappingInvoice =
    await tx.student_invoices.findFirst({
      where: {
        school_id: actor.schoolId,

        student_id: assignment.student_id,

        academic_year_id:
          structure.academic_year_id,

        status: {
          not: "cancelled",
        },

        period_start: {
          lte: periodEnd,
        },

        period_end: {
          gte: periodStart,
        },

        invoice_items: {
          some: {
            fee_head_id: {
              in: items.map(
                (item) => item.fee_head_id
              ),
            },
          },
        },
      },

      select: {
        invoice_no: true,
      },
    });

  if (overlappingInvoice) {
    throw new StudentError(
      409,
      `Overlapping fee bill exists: ${overlappingInvoice.invoice_no}`
    );
  }

  // ========================================
  // CALCULATE GROSS AMOUNT
  // ========================================

  const subtotal = items.reduce(
    (sum, item) => sum.plus(item.amount),

    new Prisma.Decimal(0)
  );

  if (
    subtotal.lessThanOrEqualTo(0) ||
    subtotal.greaterThan("9999999999.99")
  ) {
    throw new StudentError(
      400,
      "Invalid invoice subtotal"
    );
  }

  // ========================================
  // APPROVED DISCOUNT
  // ========================================

  const approvedDiscount =
    assignment.fee_discounts.find(
      (discount) =>
        discount.status === "approved"
    );

  const discountAmount = approvedDiscount
    ? calculateDiscount(
        subtotal,

        approvedDiscount.discount_type,

        approvedDiscount.value
      )
    : new Prisma.Decimal(0);

  const totalAmount =
    subtotal.minus(discountAmount);

  const invoiceDate = todayDate();

  const dueDate = calculateDueDate(
    periodStart,
    periodEnd,
    structure.due_day,
    invoiceDate,
    data.due_date
  );

  // ========================================
  // CREATE STUDENT INVOICE
  // ========================================

  const invoice =
    await tx.student_invoices.create({
      data: {
        school_id: actor.schoolId,

        student_id:
          assignment.student_id,

        academic_year_id:
          structure.academic_year_id,

        assignment_id:
          assignment.id,

        billing_cycle:
          data.billing_cycle,

        invoice_no:
          generateInvoiceNumber(invoiceDate),

        invoice_date:
          invoiceDate,

        due_date:
          dueDate,

        period_start:
          periodStart,

        period_end:
          periodEnd,

        subtotal,

        discount_amount:
          discountAmount,

        fine_amount:
          new Prisma.Decimal(0),

        total_amount:
          totalAmount,

        source_discount_id:
          approvedDiscount?.id ?? null,

        generated_by_user_id:
          actor.userId,

        status:
          totalAmount.equals(0)
            ? "paid"
            : "unpaid",
      },
    });

  // ========================================
  // CREATE INVOICE ITEM SNAPSHOTS
  // ========================================

  await tx.invoice_items.createMany({
    data: items.map((item) => ({
      school_id: actor.schoolId,

      invoice_id: invoice.id,

      fee_head_id: item.fee_head_id,

      description: item.fee_head_name,

      quantity: new Prisma.Decimal(1),

      unit_amount: item.amount,

      line_total: item.amount,
    })),
  });

  return requireInvoice(
    tx,
    actor.schoolId,
    invoice.id
  );
}

// ==========================================
// 1. GENERATE INDIVIDUAL INVOICE
// ==========================================

export async function generateInvoice(
  actor: FinanceActor,
  data: GenerateInvoiceInput
) {
  requireFinanceAccess(actor);

  try {
    return await prisma.$transaction(
      async (tx) => {
        const invoice =
          await createInvoiceRecord(
            tx,
            actor,
            data
          );

        return formatInvoice(invoice);
      },

      {
        isolationLevel: "Serializable",
      }
    );
  } catch (error) {
    // Two people generating the same bill at once: the unique key
    // (school_id, assignment_id, billing_cycle) stops the second one.
    if (isBillingCycleConflict(error)) {
      throw new StudentError(
        409,
        "A fee bill for this billing period was just generated. Refresh the list to see it."
      );
    }

    throw error;
  }
}

function isBillingCycleConflict(error: unknown) {
  if (
    !(error instanceof Prisma.PrismaClientKnownRequestError) ||
    error.code !== "P2002"
  ) {
    return false;
  }

  const meta = JSON.stringify(error.meta ?? {});

  return (
    meta.includes("student_invoices_assignment_cycle_key") ||
    meta.includes("billing_cycle")
  );
}

// ==========================================
// 2. GENERATE BULK INVOICES
// ==========================================

export async function bulkGenerateInvoices(
  actor: FinanceActor,
  data: BulkInvoiceInput
) {
  requireFinanceAccess(actor);

  return prisma.$transaction(
    async (tx) => {
      const invoices = [];

      for (const record of data.records) {
        const invoice =
          await createInvoiceRecord(
            tx,
            actor,
            record
          );

        invoices.push(
          formatInvoice(invoice)
        );
      }

      return {
        generated_count: invoices.length,

        invoices,
      };
    },

    {
      isolationLevel: "Serializable",
      timeout: 60000,
    }
  );
}

// ==========================================
// HELPER: LIST INVOICES
// ==========================================

async function listInvoices(
  tx: Prisma.TransactionClient,
  schoolId: string,
  filters: InvoiceQueryInput
) {
  const where:
    Prisma.student_invoicesWhereInput = {
      school_id: schoolId,

      student_id: filters.student_id,

      academic_year_id:
        filters.academic_year_id,

      assignment_id:
        filters.assignment_id,

      status: filters.status,
    };

  // Search by invoice no., admission no. or student name.
  // Every word must match one of those fields, so "rahul sharma"
  // finds first name Rahul + last name Sharma. The school_id filter
  // above still applies, and the student relation is scoped to the school.
  const terms = (filters.search ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 5);

  if (terms.length) {
    where.AND = terms.map((term) => ({
      OR: [
        {
          invoice_no: {
            contains: term,
            mode: "insensitive" as const,
          },
        },

        {
          students: {
            school_id: schoolId,

            OR: [
              { admission_no: { contains: term, mode: "insensitive" as const } },
              { first_name: { contains: term, mode: "insensitive" as const } },
              { last_name: { contains: term, mode: "insensitive" as const } },
            ],
          },
        },
      ],
    }));
  }

  const records =
    await tx.student_invoices.findMany({
      where,

      include: invoiceInclude,

      skip:
        (filters.page - 1) * filters.limit,

      take:
        filters.limit,

      orderBy: [
        { invoice_date: "desc" },
        { id: "asc" },
      ],
    });

  const total =
    await tx.student_invoices.count({
      where,
    });

  return {
    invoices: records.map(formatInvoice),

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
// 3. GET ALL INVOICES
// ==========================================

export async function getInvoices(
  actor: FinanceActor,
  filters: InvoiceQueryInput
) {
  requireFinanceAccess(actor);

  return prisma.$transaction(
    (tx) =>
      listInvoices(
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
// 4. GET INVOICE BY ID
// ==========================================

export async function getInvoiceById(
  actor: FinanceActor,
  invoiceId: string
) {
  requireFinanceAccess(actor);

  return prisma.$transaction(
    async (tx) => {
      const invoice =
        await requireInvoice(
          tx,
          actor.schoolId,
          invoiceId
        );

      return formatInvoice(invoice);
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// HELPER: RESOLVE STUDENT ACCESS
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
      });

    if (!child) {
      throw new StudentError(
        404,
        "Student not found"
      );
    }

    return childId;
  }

  if (!actor.roles.includes("student")) {
    throw new StudentError(
      403,
      "Student access required"
    );
  }

  const student = await tx.students.findFirst({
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
// 5. STUDENT / PARENT INVOICE LIST
// ==========================================

export async function getPersonalInvoices(
  actor: FinanceActor,
  filters: PersonalInvoiceQueryInput,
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

      return listInvoices(
        tx,
        actor.schoolId,
        {
          ...filters,

          student_id: studentId,
        }
      );
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// 6. STUDENT / PARENT INVOICE DETAILS
// ==========================================

export async function getPersonalInvoiceById(
  actor: FinanceActor,
  invoiceId: string,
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

      const invoice =
        await requireInvoice(
          tx,
          actor.schoolId,
          invoiceId,
          studentId
        );

      return formatInvoice(invoice);
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// 7. GENERATE FEE CHALLAN
// ==========================================

export async function getFeeChallan(
  actor: FinanceActor,
  invoiceId: string,
  childId?: string
) {
  return prisma.$transaction(
    async (tx) => {
      let studentId: string | undefined;

      if (childId) {
        studentId = await resolveStudent(
          tx,
          actor,
          childId
        );

      } else if (
        !actor.roles.includes("admin") &&
        !actor.roles.includes("accountant")
      ) {
        studentId = await resolveStudent(
          tx,
          actor
        );
      }

      const invoice =
        await requireInvoice(
          tx,
          actor.schoolId,
          invoiceId,
          studentId
        );

      const formatted =
        formatInvoice(invoice);

      if (
        formatted.payment_status ===
          "cancelled" ||
        formatted.payment_status ===
          "inconsistent"
      ) {
        throw new StudentError(
          409,
          "Challan cannot be generated"
        );
      }

      const school = await tx.schools.findUnique({
        where: {
          id: actor.schoolId,
        },

        select: {
          id: true,
          name: true,
          address: true,
          phone: true,
          email: true,
          logo_url: true,
          currency: true,
        },
      });

      return {
        challan_no:
          `CH-${invoice.invoice_no}`,

        invoice_id:
          invoice.id,

        invoice_no:
          invoice.invoice_no,

        school,

        student:
          invoice.students,

        academic_year:
          invoice.academic_years,

        billing_cycle:
          invoice.billing_cycle,

        period_start:
          invoice.period_start,

        period_end:
          invoice.period_end,

        due_date:
          invoice.due_date,

        items:
          invoice.invoice_items,

        subtotal:
          formatted.subtotal,

        discount_amount:
          formatted.discount_amount,

        fine_amount:
          formatted.fine_amount,

        total_amount:
          formatted.total_amount,

        paid_amount:
          formatted.paid_amount,

        amount_payable:
          formatted.outstanding_amount,

        payment_status:
          formatted.payment_status,

        is_overdue:
          formatted.is_overdue,

        generated_at:
          new Date(),
      };
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}