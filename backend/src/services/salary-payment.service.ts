import { Prisma } from "@prisma/client";

import {
  randomUUID,
  createHash,
} from "node:crypto";

import prisma from "../lib/prisma";

import {
  StudentError,
} from "./student.service";

import type {
  FinanceActor,
} from "./fee-assignment.service";

import type {
  CreateSalaryPaymentInput,
  SalaryPaymentQueryInput,
  PendingSalaryQueryInput,
} from "../validations/accountant/salary-payment.validation";

// ==========================================
// TYPES
// ==========================================

interface SalaryPaymentRecord {
  id: string;
  school_id: string;
  payroll_item_id: string;
  payment_no: string | null;
  payment_date: Date;
  amount: Prisma.Decimal;
  payment_mode: string;
  transaction_reference: string | null;
  paid_by_user_id: string | null;
  remarks: string | null;
  request_hash: string | null;
  created_at: Date;
}

interface PayrollItemRecord {
  id: string;
  staff_id: string;
  payroll_run_id: string;
  net_pay: Prisma.Decimal;
}

interface PayrollRunRecord {
  id: string;
  status: string;
  payroll_month: Date;
  approved_at: Date | null;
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

// ==========================================
// DATE HELPERS
// ==========================================

function schoolDate(date = new Date()) {
  const parts = new Intl.DateTimeFormat(
    "en-CA",
    {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }
  ).formatToParts(date);

  const get = (type: string) =>
    parts.find(
      (part) => part.type === type
    )?.value;

  return `${get("year")}-${get("month")}-${get("day")}`;
}

// ==========================================
// PAYMENT NUMBER
// ==========================================

function generatePaymentNumber(
  paymentDate: string
) {
  return `SAL-${paymentDate.replace(/-/g, "")}-${
    randomUUID().replace(/-/g, "").toUpperCase()
  }`;
}

// ==========================================
// REQUEST HASH
// ==========================================

function generateRequestHash(
  data: CreateSalaryPaymentInput
) {
  const normalized = {

    payroll_item_id:
      data.payroll_item_id,

    payment_date:
      data.payment_date,

    amount:
      new Prisma.Decimal(data.amount)
        .toFixed(2),

    payment_mode:
      data.payment_mode,

    transaction_reference:
      data.transaction_reference ?? null,

    remarks:
      data.remarks ?? null,
  };

  return createHash("sha256")
    .update(JSON.stringify(normalized))
    .digest("hex");
}

// ==========================================
// FORMAT PAYMENT RESPONSE
// ==========================================

function formatPayment(
  payment: SalaryPaymentRecord
) {
  return {

    id: payment.id,

    payroll_item_id:
      payment.payroll_item_id,

    payment_no:
      payment.payment_no,

    payment_date:
      payment.payment_date,

    amount:
      payment.amount.toFixed(2),

    payment_mode:
      payment.payment_mode,

    transaction_reference:
      payment.transaction_reference,

    paid_by_user_id:
      payment.paid_by_user_id,

    remarks:
      payment.remarks,

    created_at:
      payment.created_at,
  };
}

// ==========================================
// CHECK IDEMPOTENCY
// ==========================================

async function findExistingPayment(
  tx: Prisma.TransactionClient,
  actor: FinanceActor,
  key: string,
  requestHash: string
) {

  const rows = await tx.$queryRaw<
    SalaryPaymentRecord[]
  >(
    Prisma.sql`

      SELECT *

      FROM school_erp.salary_payments

      WHERE school_id = ${actor.schoolId}::uuid

      AND idempotency_key = ${key}::uuid

    `
  );

  if (!rows[0]) {
    return null;
  }

  if (rows[0].request_hash !== requestHash) {
    throw new StudentError(
      409,
      "Idempotency key used with different payment details"
    );
  }

  return {

    replayed: true,

    payment: formatPayment(rows[0]),
  };
}

// ==========================================
// GET TOTAL PAID FOR PAYROLL ITEM
// ==========================================

async function getPaidAmount(
  tx: Prisma.TransactionClient,
  schoolId: string,
  itemId: string
) {

  const rows = await tx.$queryRaw<
    { total: Prisma.Decimal }[]
  >(
    Prisma.sql`

      SELECT COALESCE(
        SUM(amount), 0
      ) AS total

      FROM school_erp.salary_payments

      WHERE school_id = ${schoolId}::uuid

      AND payroll_item_id = ${itemId}::uuid

    `
  );

  return rows[0]?.total ??
    new Prisma.Decimal(0);
}

// ==========================================
// 1. RECORD SALARY PAYMENT
// ==========================================

export async function createSalaryPayment(
  actor: FinanceActor,
  data: CreateSalaryPaymentInput
) {

  requireFinanceAccess(actor);

  const amount =
    new Prisma.Decimal(data.amount);

  if (
    amount.lessThanOrEqualTo(0) ||
    amount.greaterThan("999999999999.99") ||
    amount.decimalPlaces() > 2
  ) {
    throw new StudentError(
      400,
      "Invalid payment amount"
    );
  }

  const requestHash =
    generateRequestHash(data);

  try {

    return await prisma.$transaction(
      async (tx) => {

        const existing =
          await findExistingPayment(
            tx,
            actor,
            data.idempotency_key,
            requestHash
          );

        if (existing) {
          return existing;
        }

        if (data.payment_date > schoolDate()) {
          throw new StudentError(
            400,
            "Payment date cannot be in the future"
          );
        }

        // Identify payroll item.

        const items =
          await tx.$queryRaw<PayrollItemRecord[]>(
            Prisma.sql`

              SELECT
                id,
                staff_id,
                payroll_run_id,
                net_pay

              FROM school_erp.payroll_items

              WHERE school_id = ${actor.schoolId}::uuid

              AND id = ${data.payroll_item_id}::uuid

            `
          );

        if (!items[0]) {
          throw new StudentError(
            404,
            "Payroll item not found"
          );
        }

        // Lock payroll run first.

        const runs =
          await tx.$queryRaw<PayrollRunRecord[]>(
            Prisma.sql`

              SELECT
                id,
                status,
                payroll_month,
                approved_at

              FROM school_erp.payroll_runs

              WHERE school_id = ${actor.schoolId}::uuid

              AND id = ${items[0].payroll_run_id}::uuid

              FOR UPDATE

            `
          );

        const run = runs[0];

        if (
          !run ||
          run.status !== "approved" ||
          !run.approved_at
        ) {
          throw new StudentError(
            409,
            "Payroll must be approved before payment"
          );
        }

        if (
          data.payment_date <
          schoolDate(run.approved_at)
        ) {
          throw new StudentError(
            400,
            "Payment date cannot precede payroll approval"
          );
        }

        // Lock payroll item.

        const lockedItems =
          await tx.$queryRaw<PayrollItemRecord[]>(
            Prisma.sql`

              SELECT
                id,
                staff_id,
                payroll_run_id,
                net_pay

              FROM school_erp.payroll_items

              WHERE school_id = ${actor.schoolId}::uuid

              AND payroll_run_id = ${run.id}::uuid

              AND id = ${data.payroll_item_id}::uuid

              FOR UPDATE

            `
          );

        const item = lockedItems[0];

        if (!item) {
          throw new StudentError(
            404,
            "Payroll item not found"
          );
        }

        const alreadyPaid =
          await getPaidAmount(
            tx,
            actor.schoolId,
            item.id
          );

        const outstanding =
          item.net_pay.minus(alreadyPaid);

        if (outstanding.lessThan(0)) {
          throw new StudentError(
            409,
            "Salary balance requires reconciliation"
          );
        }

        if (outstanding.equals(0)) {
          throw new StudentError(
            409,
            "No salary balance is outstanding"
          );
        }

        if (amount.greaterThan(outstanding)) {
          throw new StudentError(
            400,
            "Payment exceeds outstanding salary"
          );
        }

        // Prevent duplicate bank references.

        if (data.transaction_reference) {

          const duplicates =
            await tx.$queryRaw<{ id: string }[]>(
              Prisma.sql`

                SELECT id

                FROM school_erp.salary_payments

                WHERE school_id = ${actor.schoolId}::uuid

                AND payment_mode = ${data.payment_mode}

                AND transaction_reference =
                  ${data.transaction_reference}

                LIMIT 1

              `
            );

          if (duplicates.length) {
            throw new StudentError(
              409,
              "Transaction reference already recorded"
            );
          }
        }

        // Save payment.

        const payments =
          await tx.$queryRaw<SalaryPaymentRecord[]>(
            Prisma.sql`

              INSERT INTO school_erp.salary_payments (

                school_id,
                payroll_item_id,
                payment_no,
                payment_date,
                amount,
                payment_mode,
                transaction_reference,
                paid_by_user_id,
                remarks,
                idempotency_key,
                request_hash
              )

              VALUES (

                ${actor.schoolId}::uuid,

                ${item.id}::uuid,

                ${generatePaymentNumber(data.payment_date)},

                ${data.payment_date}::date,

                ${amount.toFixed(2)}::numeric,

                ${data.payment_mode},

                ${data.transaction_reference ?? null},

                ${actor.userId}::uuid,

                ${data.remarks ?? null},

                ${data.idempotency_key}::uuid,

                ${requestHash}
              )

              ON CONFLICT DO NOTHING

              RETURNING *

            `
          );

        if (!payments[0]) {
          throw new StudentError(
            409,
            "Payment already exists or payment reference conflicts"
          );
        }

        const totalPaid =
          alreadyPaid.plus(amount);

        const remaining =
          item.net_pay.minus(totalPaid);

        const paymentStatus =
          remaining.equals(0)

            ? "paid"

            : "partially_paid";

        // Update payroll payment status.

        const updated = await tx.$executeRaw(
          Prisma.sql`

            UPDATE school_erp.payroll_items

            SET

              payment_status = ${paymentStatus},

              updated_at = CURRENT_TIMESTAMP

            WHERE school_id = ${actor.schoolId}::uuid

            AND id = ${item.id}::uuid

          `
        );

        if (updated !== 1) {
          throw new StudentError(
            409,
            "Payroll item could not be updated"
          );
        }

        return {

          replayed: false,

          payment:
            formatPayment(payments[0]),

          salary_balance: {

            net_pay:
              item.net_pay.toFixed(2),

            total_paid:
              totalPaid.toFixed(2),

            outstanding_amount:
              remaining.toFixed(2),

            payment_status:
              paymentStatus,
          },
        };
      },

      {
        isolationLevel: "Serializable",
        timeout: 60000,
      }
    );

  } catch (error) {

    if (
      error instanceof StudentError &&
      error.statusCode === 409
    ) {

      const existing =
        await findExistingPayment(
          prisma,
          actor,
          data.idempotency_key,
          requestHash
        );

      if (existing) {
        return existing;
      }
    }

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      ["P2002", "P2034", "P2010"].includes(error.code)
    ) {

      const existing =
        await findExistingPayment(
          prisma,
          actor,
          data.idempotency_key,
          requestHash
        );

      if (existing) {
        return existing;
      }
    }

    throw error;
  }
}

// ==========================================
// BUILD SALARY BALANCE QUERY
// ==========================================

function buildBalanceQuery(
  actor: FinanceActor,
  filters: PendingSalaryQueryInput
) {

  const conditions: Prisma.Sql[] = [

    Prisma.sql`
      i.school_id = ${actor.schoolId}::uuid
    `,

    Prisma.sql`
      r.status = 'approved'
    `,
  ];

  if (filters.staff_id) {
    conditions.push(
      Prisma.sql`
        i.staff_id = ${filters.staff_id}::uuid
      `
    );
  }

  if (filters.payroll_run_id) {
    conditions.push(
      Prisma.sql`
        i.payroll_run_id =
          ${filters.payroll_run_id}::uuid
      `
    );
  }

  if (filters.staff_type) {
    conditions.push(
      Prisma.sql`
        s.staff_type = ${filters.staff_type}
      `
    );
  }

  return Prisma.sql`

    WITH paid_amounts AS (

      SELECT
        school_id,
        payroll_item_id,
        SUM(amount) AS paid_amount

      FROM school_erp.salary_payments

      WHERE school_id = ${actor.schoolId}::uuid

      GROUP BY
        school_id,
        payroll_item_id
    ),

    balances AS (

      SELECT

        i.id AS payroll_item_id,

        i.payroll_run_id,

        i.staff_id,

        s.staff_code,

        CONCAT_WS(
          ' ',
          s.first_name,
          s.last_name
        ) AS staff_name,

        s.staff_type,

        s.designation,

        r.payroll_month,

        i.gross_pay,

        i.deductions,

        i.net_pay,

        i.payment_status AS stored_payment_status,

        COALESCE(
          p.paid_amount, 0
        ) AS paid_amount,

        i.net_pay -
          COALESCE(
            p.paid_amount, 0
          ) AS outstanding_amount

      FROM school_erp.payroll_items i

      INNER JOIN school_erp.payroll_runs r

        ON r.school_id = i.school_id

        AND r.id = i.payroll_run_id

      INNER JOIN school_erp.staff s

        ON s.school_id = i.school_id

        AND s.id = i.staff_id

      LEFT JOIN paid_amounts p

        ON p.school_id = i.school_id

        AND p.payroll_item_id = i.id

      WHERE
        ${Prisma.join(conditions, " AND ")}
    )

  `;
}

// ==========================================
// 2. GET PENDING SALARIES
// ==========================================

export async function getPendingSalaries(
  actor: FinanceActor,
  filters: PendingSalaryQueryInput
) {

  requireFinanceAccess(actor);

  const baseQuery =
    buildBalanceQuery(actor, filters);

  const offset =
    (filters.page - 1) * filters.limit;

  return prisma.$transaction(
    async (tx) => {

      const salaries =
        await tx.$queryRaw(
          Prisma.sql`

            ${baseQuery}

            SELECT *,

              CASE

                WHEN paid_amount > 0
                  THEN 'partially_paid'

                ELSE 'unpaid'

              END AS payment_status

            FROM balances

            WHERE outstanding_amount > 0

            ORDER BY

              payroll_month ASC,

              staff_code ASC,

              payroll_item_id ASC

            LIMIT ${filters.limit}

            OFFSET ${offset}

          `
        );

      const counts =
        await tx.$queryRaw<
          { total: number }[]
        >(
          Prisma.sql`

            ${baseQuery}

            SELECT COUNT(*)::integer AS total

            FROM balances

            WHERE outstanding_amount > 0

          `
        );

      const total =
        counts[0]?.total ?? 0;

      return {

        salaries,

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
// 3. GET SALARY PAYMENT SUMMARY
// ==========================================

export async function getSalaryPaymentSummary(
  actor: FinanceActor,
  filters: PendingSalaryQueryInput
) {

  requireFinanceAccess(actor);

  const baseQuery =
    buildBalanceQuery(actor, filters);

  const rows =
    await prisma.$queryRaw(
      Prisma.sql`

        ${baseQuery}

        SELECT

          COUNT(*)::integer
            AS payroll_item_count,

          COUNT(DISTINCT staff_id)::integer
            AS staff_count,

          COALESCE(
            SUM(net_pay), 0
          )::text AS total_payable,

          COALESCE(
            SUM(paid_amount), 0
          )::text AS total_paid,

          COALESCE(
            SUM(
              GREATEST(outstanding_amount, 0)
            ), 0
          )::text AS total_outstanding,

          COUNT(*) FILTER (
            WHERE outstanding_amount = 0
          )::integer AS paid_count,

          COUNT(*) FILTER (
            WHERE outstanding_amount > 0
            AND paid_amount = 0
          )::integer AS unpaid_count,

          COUNT(*) FILTER (
            WHERE outstanding_amount > 0
            AND paid_amount > 0
          )::integer AS partially_paid_count,

          COUNT(*) FILTER (
            WHERE outstanding_amount < 0
          )::integer AS inconsistent_count

        FROM balances

      `
    );

  return (rows as Record<string, unknown>[])[0];
}

// ==========================================
// BUILD PAYMENT HISTORY FILTERS
// ==========================================

function buildHistoryWhere(
  actor: FinanceActor,
  filters: SalaryPaymentQueryInput
) {

  const conditions: Prisma.Sql[] = [

    Prisma.sql`
      p.school_id = ${actor.schoolId}::uuid
    `,
  ];

  if (filters.staff_id) {
    conditions.push(
      Prisma.sql`
        i.staff_id = ${filters.staff_id}::uuid
      `
    );
  }

  if (filters.payroll_run_id) {
    conditions.push(
      Prisma.sql`
        i.payroll_run_id =
          ${filters.payroll_run_id}::uuid
      `
    );
  }

  if (filters.payroll_item_id) {
    conditions.push(
      Prisma.sql`
        p.payroll_item_id =
          ${filters.payroll_item_id}::uuid
      `
    );
  }

  if (filters.payment_mode) {
    conditions.push(
      Prisma.sql`
        p.payment_mode = ${filters.payment_mode}
      `
    );
  }

  if (filters.from_date) {
    conditions.push(
      Prisma.sql`
        p.payment_date >= ${filters.from_date}::date
      `
    );
  }

  if (filters.to_date) {
    conditions.push(
      Prisma.sql`
        p.payment_date <= ${filters.to_date}::date
      `
    );
  }

  if (filters.search) {

    const search = `%${filters.search}%`;

    conditions.push(
      Prisma.sql`

        (
          p.payment_no ILIKE ${search}

          OR p.transaction_reference ILIKE ${search}

          OR s.staff_code ILIKE ${search}

          OR CONCAT_WS(
            ' ',
            s.first_name,
            s.last_name
          ) ILIKE ${search}
        )

      `
    );
  }

  return Prisma.join(
    conditions,
    " AND "
  );
}

const paymentHistoryJoin = Prisma.sql`

  FROM school_erp.salary_payments p

  INNER JOIN school_erp.payroll_items i

    ON i.school_id = p.school_id

    AND i.id = p.payroll_item_id

  INNER JOIN school_erp.payroll_runs r

    ON r.school_id = i.school_id

    AND r.id = i.payroll_run_id

  INNER JOIN school_erp.staff s

    ON s.school_id = i.school_id

    AND s.id = i.staff_id

`;

const paymentHistoryColumns = Prisma.sql`

  p.id,

  p.payment_no,

  p.payroll_item_id,

  p.payment_date,

  p.amount::text AS amount,

  p.payment_mode,

  p.transaction_reference,

  p.paid_by_user_id,

  p.remarks,

  p.created_at,

  i.staff_id,

  i.payroll_run_id,

  s.staff_code,

  CONCAT_WS(
    ' ',
    s.first_name,
    s.last_name
  ) AS staff_name,

  r.payroll_month,

  r.status AS payroll_status

`;

// ==========================================
// 4. GET SALARY PAYMENT HISTORY
// ==========================================

export async function getSalaryPayments(
  actor: FinanceActor,
  filters: SalaryPaymentQueryInput
) {

  requireFinanceAccess(actor);

  const where =
    buildHistoryWhere(actor, filters);

  const offset =
    (filters.page - 1) * filters.limit;

  return prisma.$transaction(
    async (tx) => {

      const payments =
        await tx.$queryRaw(
          Prisma.sql`

            SELECT
              ${paymentHistoryColumns}

            ${paymentHistoryJoin}

            WHERE ${where}

            ORDER BY

              p.payment_date DESC,

              p.created_at DESC,

              p.id ASC

            LIMIT ${filters.limit}

            OFFSET ${offset}

          `
        );

      const summaries =
        await tx.$queryRaw<
          {
            total: number;
            total_paid: string;
          }[]
        >(
          Prisma.sql`

            SELECT

              COUNT(*)::integer AS total,

              COALESCE(
                SUM(p.amount), 0
              )::text AS total_paid

            ${paymentHistoryJoin}

            WHERE ${where}

          `
        );

      const summary = summaries[0]!;

      return {

        summary,

        payments,

        pagination: {

          page: filters.page,

          limit: filters.limit,

          total: summary.total,

          totalPages: Math.ceil(
            summary.total / filters.limit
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
// 5. GET PAYMENT DETAILS
// ==========================================

export async function getSalaryPaymentById(
  actor: FinanceActor,
  paymentId: string
) {

  requireFinanceAccess(actor);

  const records =
    await prisma.$queryRaw<
      Record<string, unknown>[]
    >(
      Prisma.sql`

        SELECT
          ${paymentHistoryColumns}

        ${paymentHistoryJoin}

        WHERE p.school_id = ${actor.schoolId}::uuid

        AND p.id = ${paymentId}::uuid

      `
    );

  if (!records[0]) {
    throw new StudentError(
      404,
      "Salary payment not found"
    );
  }

  return records[0];
}