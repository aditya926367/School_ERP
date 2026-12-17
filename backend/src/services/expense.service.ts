import { Prisma } from "@prisma/client";

import { randomUUID } from "node:crypto";

import prisma from "../lib/prisma";

import {
  StudentError,
} from "./student.service";

import { createNotification } from "./notification.service";

import type {
  FinanceActor,
} from "./fee-assignment.service";

import type {
  CreateExpenseInput,
  UpdateExpenseInput,
  PayExpenseInput,
  CancelExpenseInput,
  ExpenseQueryInput,
} from "../validations/accountant/expense.validation";

// ==========================================
// EXPENSE RECORD TYPE
// ==========================================

interface ExpenseRecord {

  id: string;
  school_id: string;
  expense_no: string;
  expense_date: Date;
  category: string;
  payee: string | null;
  description: string | null;
  amount: Prisma.Decimal;
  payment_mode: string | null;
  reference_no: string | null;
  recorded_by_user_id: string | null;
  status: string;

  submitted_at: Date | null;

  approved_by_user_id: string | null;
  approved_at: Date | null;

  paid_by_user_id: string | null;
  paid_at: Date | null;
  payment_date: Date | null;

  cancelled_by_user_id: string | null;
  cancelled_at: Date | null;
  cancellation_reason: string | null;

  // NULL for expenses recorded before the workflow columns were added
  created_at: Date | null;
  updated_at: Date | null;
}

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

function requireAdmin(actor: FinanceActor) {

  if (!actor.roles.includes("admin")) {

    throw new StudentError(
      403,
      "Admin access required"
    );
  }
}

// ==========================================
// SCHOOL DATE
// ==========================================

function todayDate(): string {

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

  return `${get("year")}-${get("month")}-${get("day")}`;
}

// ==========================================
// VALIDATE MONEY
// ==========================================

function validateMoney(value: string) {

  const amount = new Prisma.Decimal(value);

  if (
    amount.lessThanOrEqualTo(0) ||
    amount.greaterThan("9999999999.99") ||
    amount.decimalPlaces() > 2
  ) {

    throw new StudentError(
      400,
      "Invalid expense amount"
    );
  }

  return amount.toFixed(2);
}

// ==========================================
// EXPENSE NUMBER
// ==========================================

function generateExpenseNumber() {

  return `EXP-${todayDate().replace(/-/g, "")}-${
    randomUUID().replace(/-/g, "").toUpperCase()
  }`;
}

// ==========================================
// RESPONSE FORMAT
// ==========================================

function formatExpense(
  expense: ExpenseRecord
) {

  return {
    ...expense,

    amount: expense.amount.toFixed(2),
  };
}

// ==========================================
// FIND EXPENSE
// ==========================================

async function requireExpense(
  tx: Prisma.TransactionClient,
  schoolId: string,
  expenseId: string,
  lock = false
) {

  const rows = await tx.$queryRaw<ExpenseRecord[]>(
    Prisma.sql`

      SELECT *

      FROM school_erp.expenses

      WHERE school_id = ${schoolId}::uuid

      AND id = ${expenseId}::uuid

      ${lock ? Prisma.sql`FOR UPDATE` : Prisma.empty}

    `
  );

  if (!rows[0]) {

    throw new StudentError(
      404,
      "Expense not found"
    );
  }

  return rows[0];
}

// ==========================================
// EXPENSE FILTERS
// ==========================================

function buildExpenseWhere(
  schoolId: string,
  filters: ExpenseQueryInput
) {

  const conditions: Prisma.Sql[] = [

    Prisma.sql`
      school_id = ${schoolId}::uuid
    `,
  ];

  if (filters.category) {

    conditions.push(
      Prisma.sql`
        LOWER(category) =
        LOWER(${filters.category})
      `
    );
  }

  if (filters.status) {

    conditions.push(
      Prisma.sql`
        status = ${filters.status}
      `
    );
  }

  if (filters.payment_mode) {

    conditions.push(
      Prisma.sql`
        payment_mode = ${filters.payment_mode}
      `
    );
  }

  if (filters.from_date) {

    conditions.push(
      Prisma.sql`
        expense_date >= ${filters.from_date}::date
      `
    );
  }

  if (filters.to_date) {

    conditions.push(
      Prisma.sql`
        expense_date <= ${filters.to_date}::date
      `
    );
  }

  if (filters.search) {

    const search = `%${filters.search}%`;

    conditions.push(
      Prisma.sql`

        (
          expense_no ILIKE ${search}

          OR category ILIKE ${search}

          OR payee ILIKE ${search}

          OR description ILIKE ${search}

          OR reference_no ILIKE ${search}
        )

      `
    );
  }

  return Prisma.join(conditions, " AND ");
}

// ==========================================
// 1. CREATE EXPENSE
// ==========================================

export async function createExpense(
  actor: FinanceActor,
  data: CreateExpenseInput
) {

  requireFinanceAccess(actor);

  if (data.expense_date > todayDate()) {

    throw new StudentError(
      400,
      "Expense date cannot be in the future"
    );
  }

  const amount = validateMoney(data.amount);

  const rows = await prisma.$queryRaw<ExpenseRecord[]>(
    Prisma.sql`

      INSERT INTO school_erp.expenses (

        school_id,
        expense_no,
        expense_date,
        category,
        payee,
        description,
        amount,
        recorded_by_user_id,
        status

      )

      VALUES (

        ${actor.schoolId}::uuid,

        ${generateExpenseNumber()},

        ${data.expense_date}::date,

        ${data.category},

        ${data.payee ?? null},

        ${data.description},

        ${amount}::numeric,

        ${actor.userId}::uuid,

        'draft'

      )

      RETURNING *

    `
  );

  return formatExpense(rows[0]!);
}

// ==========================================
// 2. GET ALL EXPENSES
// ==========================================

export async function getExpenses(
  actor: FinanceActor,
  filters: ExpenseQueryInput
) {

  requireFinanceAccess(actor);

  const where = buildExpenseWhere(
    actor.schoolId,
    filters
  );

  const offset =
    (filters.page - 1) * filters.limit;

  return prisma.$transaction(

    async (tx) => {

      const rows = await tx.$queryRaw<ExpenseRecord[]>(
        Prisma.sql`

          SELECT *

          FROM school_erp.expenses

          WHERE ${where}

          ORDER BY

            expense_date DESC,
            -- Expenses recorded before the workflow columns existed have no created_at
            created_at DESC NULLS LAST,
            id ASC

          LIMIT ${filters.limit}

          OFFSET ${offset}

        `
      );

      const counts = await tx.$queryRaw<
        { total: number }[]
      >(
        Prisma.sql`

          SELECT
            COUNT(*)::integer AS total

          FROM school_erp.expenses

          WHERE ${where}

        `
      );

      const total = counts[0]?.total ?? 0;

      return {

        expenses: rows.map(formatExpense),

        pagination: {

          page: filters.page,

          limit: filters.limit,

          total,

          totalPages: Math.ceil(
            total / filters.limit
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
// 3. GET EXPENSE DETAILS
// ==========================================

export async function getExpenseById(
  actor: FinanceActor,
  expenseId: string
) {

  requireFinanceAccess(actor);

  const expense = await requireExpense(
    prisma,
    actor.schoolId,
    expenseId
  );

  return formatExpense(expense);
}

// ==========================================
// 4. UPDATE DRAFT EXPENSE
// ==========================================

export async function updateExpense(
  actor: FinanceActor,
  expenseId: string,
  data: UpdateExpenseInput
) {

  requireFinanceAccess(actor);

  return prisma.$transaction(

    async (tx) => {

      const current = await requireExpense(
        tx,
        actor.schoolId,
        expenseId,
        true
      );

      if (current.status !== "draft") {

        throw new StudentError(
          409,
          "Only draft expenses can be edited"
        );
      }

      if (
        data.expense_date &&
        data.expense_date > todayDate()
      ) {

        throw new StudentError(
          400,
          "Expense date cannot be in the future"
        );
      }

      const updates: Prisma.Sql[] = [

        Prisma.sql`
          updated_at = CURRENT_TIMESTAMP
        `,
      ];

      if (data.expense_date !== undefined) {

        updates.push(
          Prisma.sql`
            expense_date = ${data.expense_date}::date
          `
        );
      }

      if (data.category !== undefined) {

        updates.push(
          Prisma.sql`
            category = ${data.category}
          `
        );
      }

      if (data.payee !== undefined) {

        updates.push(
          Prisma.sql`
            payee = ${data.payee}
          `
        );
      }

      if (data.description !== undefined) {

        updates.push(
          Prisma.sql`
            description = ${data.description}
          `
        );
      }

      if (data.amount !== undefined) {

        updates.push(
          Prisma.sql`
            amount = ${validateMoney(data.amount)}::numeric
          `
        );
      }

      const rows = await tx.$queryRaw<ExpenseRecord[]>(
        Prisma.sql`

          UPDATE school_erp.expenses

          SET ${Prisma.join(updates, ", ")}

          WHERE school_id = ${actor.schoolId}::uuid

          AND id = ${expenseId}::uuid

          AND status = 'draft'

          RETURNING *

        `
      );

      if (!rows[0]) {

        throw new StudentError(
          409,
          "Expense could not be updated"
        );
      }

      return formatExpense(rows[0]);
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// EXPENSE NOTIFICATIONS (header bell)
// ==========================================
// Type "general": the notifications table's check constraint has no "expense"
// type. The bell recognises these by the "Expense " title prefix and opens
// Expense Management. The table allows one notification per
// (user, type, reference), so only the first event an expense sends to a person
// carries the expense id; later events go without a reference.

async function activeAdminIds(
  tx: Prisma.TransactionClient,
  schoolId: string
) {
  const admins = await tx.users.findMany({
    where: {
      school_id: schoolId,
      status: "active",
      user_roles: { some: { roles: { role_code: "admin" } } },
    },
    select: { id: true },
  });
  return admins.map((admin) => admin.id);
}

async function actorName(
  tx: Prisma.TransactionClient,
  actor: FinanceActor
) {
  const user = await tx.users.findFirst({
    where: { school_id: actor.schoolId, id: actor.userId },
    select: { full_name: true, username: true },
  });
  return user?.full_name || user?.username || "Someone";
}

function expenseLabel(expense: ExpenseRecord) {
  const amount = Number(expense.amount).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${expense.expense_no} (${expense.category}, ₹${amount}${expense.payee ? ` to ${expense.payee}` : ""})`;
}

async function notifyExpense(
  tx: Prisma.TransactionClient,
  actor: FinanceActor,
  recipients: (string | null)[],
  title: string,
  body: string,
  referenceId: string | null
) {
  // Never notify the person who did it; each recipient once
  const ids = [...new Set(
    recipients.filter((id): id is string => !!id && id !== actor.userId)
  )];
  for (const userId of ids) {
    await createNotification(tx, {
      school_id: actor.schoolId,
      user_id: userId,
      title,
      body,
      notification_type: "general",
      reference_id: referenceId,
    });
  }
}

// ==========================================
// 5. SUBMIT EXPENSE
// ==========================================

export async function submitExpense(
  actor: FinanceActor,
  expenseId: string
) {

  requireFinanceAccess(actor);

  return prisma.$transaction(async (tx) => {

  const rows = await tx.$queryRaw<ExpenseRecord[]>(
    Prisma.sql`

      UPDATE school_erp.expenses

      SET

        status = 'submitted',

        submitted_at = CURRENT_TIMESTAMP,

        updated_at = CURRENT_TIMESTAMP

      WHERE school_id = ${actor.schoolId}::uuid

      AND id = ${expenseId}::uuid

      AND status = 'draft'

      RETURNING *

    `
  );

  if (!rows[0]) {

    throw new StudentError(
      409,
      "Only draft expenses can be submitted"
    );
  }

  // Every active admin: an expense waits for approval
  await notifyExpense(
    tx,
    actor,
    await activeAdminIds(tx, actor.schoolId),
    "Expense waiting for approval",
    `${await actorName(tx, actor)} submitted expense ${expenseLabel(rows[0])} for your approval.`,
    rows[0].id
  );

  return formatExpense(rows[0]);
  });
}

// ==========================================
// 6. APPROVE EXPENSE
// ==========================================

export async function approveExpense(
  actor: FinanceActor,
  expenseId: string
) {

  requireAdmin(actor);

  return prisma.$transaction(async (tx) => {

  const rows = await tx.$queryRaw<ExpenseRecord[]>(
    Prisma.sql`

      UPDATE school_erp.expenses

      SET

        status = 'approved',

        approved_by_user_id =
          ${actor.userId}::uuid,

        approved_at = CURRENT_TIMESTAMP,

        updated_at = CURRENT_TIMESTAMP

      WHERE school_id = ${actor.schoolId}::uuid

      AND id = ${expenseId}::uuid

      AND status = 'submitted'

      RETURNING *

    `
  );

  if (!rows[0]) {

    throw new StudentError(
      409,
      "Only submitted expenses can be approved"
    );
  }

  // The person who recorded it can now pay it
  await notifyExpense(
    tx,
    actor,
    [rows[0].recorded_by_user_id],
    "Expense approved",
    `${await actorName(tx, actor)} approved expense ${expenseLabel(rows[0])}. You can now record the payment.`,
    rows[0].id
  );

  return formatExpense(rows[0]);
  });
}

// ==========================================
// 7. RECORD EXPENSE PAYMENT
// ==========================================

export async function payExpense(
  actor: FinanceActor,
  expenseId: string,
  data: PayExpenseInput
) {

  requireFinanceAccess(actor);

  if (data.payment_date > todayDate()) {

    throw new StudentError(
      400,
      "Payment date cannot be in the future"
    );
  }

  return prisma.$transaction(

    async (tx) => {

      const expense = await requireExpense(
        tx,
        actor.schoolId,
        expenseId,
        true
      );

      if (expense.status !== "approved") {

        throw new StudentError(
          409,
          "Only approved expenses can be paid"
        );
      }

      const expenseDate =
        expense.expense_date
          .toISOString()
          .slice(0, 10);

      if (data.payment_date < expenseDate) {

        throw new StudentError(
          400,
          "Payment date cannot precede expense date"
        );
      }

      // Check recorded transaction reference.

      if (data.reference_no) {

        const duplicates = await tx.$queryRaw<
          { id: string }[]
        >(
          Prisma.sql`

            SELECT id

            FROM school_erp.expenses

            WHERE school_id = ${actor.schoolId}::uuid

            AND id <> ${expenseId}::uuid

            AND status = 'paid'

            AND payment_mode = ${data.payment_mode}

            AND reference_no = ${data.reference_no}

            LIMIT 1

          `
        );

        if (duplicates.length > 0) {

          throw new StudentError(
            409,
            "Payment reference is already recorded"
          );
        }
      }

      const rows = await tx.$queryRaw<ExpenseRecord[]>(
        Prisma.sql`

          UPDATE school_erp.expenses

          SET

            status = 'paid',

            payment_mode = ${data.payment_mode},

            reference_no = ${data.reference_no ?? null},

            payment_date = ${data.payment_date}::date,

            paid_by_user_id = ${actor.userId}::uuid,

            paid_at = CURRENT_TIMESTAMP,

            updated_at = CURRENT_TIMESTAMP

          WHERE school_id = ${actor.schoolId}::uuid

          AND id = ${expenseId}::uuid

          AND status = 'approved'

          RETURNING *

        `
      );

      if (!rows[0]) {

        throw new StudentError(
          409,
          "Expense payment could not be recorded"
        );
      }

      // The admin who approved it. No reference: that admin already has the
      // "waiting for approval" one for this expense
      await notifyExpense(
        tx,
        actor,
        [rows[0].approved_by_user_id],
        "Expense paid",
        `${await actorName(tx, actor)} recorded the payment of expense ${expenseLabel(rows[0])} on ${data.payment_date}.`,
        null
      );

      return formatExpense(rows[0]);
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 8. CANCEL UNPAID EXPENSE
// ==========================================

export async function cancelExpense(
  actor: FinanceActor,
  expenseId: string,
  data: CancelExpenseInput
) {

  requireAdmin(actor);

  return prisma.$transaction(async (tx) => {

  const rows = await tx.$queryRaw<ExpenseRecord[]>(
    Prisma.sql`

      UPDATE school_erp.expenses

      SET

        status = 'cancelled',

        cancellation_reason = ${data.reason},

        cancelled_by_user_id =
          ${actor.userId}::uuid,

        cancelled_at = CURRENT_TIMESTAMP,

        updated_at = CURRENT_TIMESTAMP

      WHERE school_id = ${actor.schoolId}::uuid

      AND id = ${expenseId}::uuid

      AND status IN (
        'draft',
        'submitted',
        'approved'
      )

      RETURNING *

    `
  );

  if (!rows[0]) {

    throw new StudentError(
      409,
      "Expense cannot be cancelled"
    );
  }

  // No reference: the recorder may already have the "approved" one for this expense
  await notifyExpense(
    tx,
    actor,
    [rows[0].recorded_by_user_id],
    "Expense cancelled",
    `${await actorName(tx, actor)} cancelled expense ${expenseLabel(rows[0])}. Reason: ${data.reason}`,
    null
  );

  return formatExpense(rows[0]);
  });
}

// ==========================================
// 9. EXPENSE SUMMARY
// ==========================================

export async function getExpenseSummary(
  actor: FinanceActor,
  filters: ExpenseQueryInput
) {

  requireFinanceAccess(actor);

  const where = buildExpenseWhere(
    actor.schoolId,
    filters
  );

  return prisma.$transaction(

    async (tx) => {

      const totals = await tx.$queryRaw<
        {
          total_expenses: string;
          total_paid: string;
          total_approved: string;
          total_submitted: string;
          total_draft: string;
          total_cancelled: string;
          expense_count: number;
        }[]
      >(
        Prisma.sql`

          SELECT

            COALESCE(
              SUM(amount) FILTER (
                WHERE status <> 'cancelled'
              ),
              0
            )::text AS total_expenses,

            COALESCE(
              SUM(amount) FILTER (
                WHERE status = 'paid'
              ),
              0
            )::text AS total_paid,

            COALESCE(
              SUM(amount) FILTER (
                WHERE status = 'approved'
              ),
              0
            )::text AS total_approved,

            COALESCE(
              SUM(amount) FILTER (
                WHERE status = 'submitted'
              ),
              0
            )::text AS total_submitted,

            COALESCE(
              SUM(amount) FILTER (
                WHERE status = 'draft'
              ),
              0
            )::text AS total_draft,

            COALESCE(
              SUM(amount) FILTER (
                WHERE status = 'cancelled'
              ),
              0
            )::text AS total_cancelled,

            COUNT(*)::integer AS expense_count

          FROM school_erp.expenses

          WHERE ${where}

        `
      );

      const categories = await tx.$queryRaw<
        {
          category: string;
          total_amount: string;
          paid_amount: string;
          expense_count: number;
        }[]
      >(
        Prisma.sql`

          SELECT

            LOWER(category) AS category,

            SUM(amount)::text AS total_amount,

            COALESCE(
              SUM(amount) FILTER (
                WHERE status = 'paid'
              ),
              0
            )::text AS paid_amount,

            COUNT(*)::integer AS expense_count

          FROM school_erp.expenses

          WHERE ${where}

          AND status <> 'cancelled'

          GROUP BY LOWER(category)

          ORDER BY SUM(amount) DESC

        `
      );

      return {

        summary: totals[0],

        categories,
      };
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}