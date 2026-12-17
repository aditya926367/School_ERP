import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";

import {
  StudentError,
} from "./student.service";

import type {
  FinanceActor,
} from "./fee-assignment.service";

import type {
  GeneratePayrollInput,
  UpdatePayrollItemInput,
  PayrollQueryInput,
  PayrollItemsQueryInput,
} from "../validations/accountant/payroll.validation";

// ==========================================
// TYPES
// ==========================================

interface PayrollRun {
  id: string;
  school_id: string;
  payroll_month: Date;
  working_days: number;
  status: string;
}

interface PayrollItem {
  id: string;
  staff_id: string;
  payroll_run_id: string;
  basic: Prisma.Decimal;
  allowances: Prisma.Decimal;
  configured_deductions: Prisma.Decimal;
  salary_structure_id: string | null;
}

interface SalarySource {
  id: string;
  staff_id: string;
  basic_salary: Prisma.Decimal;
  gross_salary: Prisma.Decimal;
  total_deductions: Prisma.Decimal;
  snapshot: Prisma.JsonValue;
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
// MONTH HELPERS
// ==========================================

function getMonthRange(month: string) {
  const start = new Date(
    `${month}T00:00:00.000Z`
  );

  const next = new Date(start);

  next.setUTCMonth(
    next.getUTCMonth() + 1
  );

  const end = new Date(
    next.getTime() - 86400000
  );

  return {
    start: month,

    end: end.toISOString().slice(0, 10),

    days: end.getUTCDate(),
  };
}

function todayDate() {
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
// REQUIRE PAYROLL RUN
// ==========================================

async function requireRun(
  tx: Prisma.TransactionClient,
  actor: FinanceActor,
  runId: string,
  lock = false
) {

  const rows = await tx.$queryRaw<PayrollRun[]>(
    Prisma.sql`

      SELECT *

      FROM school_erp.payroll_runs

      WHERE school_id = ${actor.schoolId}::uuid

      AND id = ${runId}::uuid

      ${lock
        ? Prisma.sql`FOR UPDATE`
        : Prisma.empty}

    `
  );

  if (!rows[0]) {
    throw new StudentError(
      404,
      "Payroll run not found"
    );
  }

  return rows[0];
}

// ==========================================
// PAYROLL SUMMARY
// ==========================================

async function calculateRunSummary(
  tx: Prisma.TransactionClient,
  schoolId: string,
  runId: string
) {

  const rows = await tx.$queryRaw<
    {
      staff_count: number;
      reviewed_count: number;
      gross_salary: string;
      total_deductions: string;
      net_payable: string;
      total_loss_of_pay: string;
    }[]
  >(
    Prisma.sql`

      SELECT

        COUNT(*)::integer AS staff_count,

        COUNT(*) FILTER (
          WHERE attendance_reviewed = true
        )::integer AS reviewed_count,

        COALESCE(
          SUM(gross_pay), 0
        )::text AS gross_salary,

        COALESCE(
          SUM(deductions), 0
        )::text AS total_deductions,

        COALESCE(
          SUM(net_pay), 0
        )::text AS net_payable,

        COALESCE(
          SUM(loss_of_pay), 0
        )::text AS total_loss_of_pay

      FROM school_erp.payroll_items

      WHERE school_id = ${schoolId}::uuid

      AND payroll_run_id = ${runId}::uuid

    `
  );

  return rows[0]!;
}

// ==========================================
// 1. GENERATE MONTHLY PAYROLL
// ==========================================

export async function generatePayroll(
  actor: FinanceActor,
  data: GeneratePayrollInput
) {

  requireFinanceAccess(actor);

  const month = getMonthRange(
    data.payroll_month
  );

  if (month.end >= todayDate()) {
    throw new StudentError(
      400,
      "Payroll can only be generated for completed months"
    );
  }

  if (data.working_days > month.days) {
    throw new StudentError(
      400,
      "Working days exceed calendar days"
    );
  }

  return prisma.$transaction(
    async (tx) => {

      const staff = await tx.$queryRaw<
        {
          id: string;
          staff_code: string;
          joining_date: Date | null;
        }[]
      >(
        Prisma.sql`

          SELECT
            id,
            staff_code,
            joining_date

          FROM school_erp.staff

          WHERE school_id = ${actor.schoolId}::uuid

          AND status = 'active'

          AND (
            joining_date IS NULL

            OR joining_date <= ${month.end}::date
          )

          ORDER BY id

          FOR UPDATE

        `
      );

      if (!staff.length) {
        throw new StudentError(
          409,
          "No eligible active staff found"
        );
      }

      // Partial-month employment needs
      // a separate approved proration policy.

      const partialStaff = staff.filter(
        (item) =>

          item.joining_date !== null &&

          item.joining_date
            .toISOString()
            .slice(0, 10) > month.start
      );

      if (partialStaff.length) {
        throw new StudentError(
          409,
          "Mid-month joining requires salary proration: " +
          partialStaff.map(
            (item) => item.staff_code
          ).join(", ")
        );
      }

      const staffIds = staff.map(
        (item) => Prisma.sql`${item.id}::uuid`
      );

      const midMonthRevisions =
        await tx.$queryRaw<
          { staff_id: string }[]
        >(
          Prisma.sql`

            SELECT DISTINCT staff_id

            FROM school_erp.salary_structures

            WHERE school_id = ${actor.schoolId}::uuid

            AND staff_id IN (
              ${Prisma.join(staffIds)}
            )

            AND effective_from > ${month.start}::date

            AND effective_from <= ${month.end}::date

          `
        );

      if (midMonthRevisions.length) {
        throw new StudentError(
          409,
          "Mid-month salary revisions require proration"
        );
      }

      // Select salary effective on month start.

      const salaries =
        await tx.$queryRaw<SalarySource[]>(
          Prisma.sql`

            SELECT DISTINCT ON (ss.staff_id)

              ss.id,

              ss.staff_id,

              ss.basic_salary,

              ss.gross_salary,

              ss.total_deductions,

              to_jsonb(ss) AS snapshot

            FROM school_erp.salary_structures ss

            WHERE ss.school_id = ${actor.schoolId}::uuid

            AND ss.staff_id IN (
              ${Prisma.join(staffIds)}
            )

            AND ss.effective_from <= ${month.start}::date

            ORDER BY
              ss.staff_id,
              ss.effective_from DESC

          `
        );

      const salaryMap = new Map(
        salaries.map(
          (salary) => [
            salary.staff_id,
            salary,
          ]
        )
      );

      const missing = staff.filter(
        (item) => !salaryMap.has(item.id)
      );

      if (missing.length) {
        throw new StudentError(
          409,
          "Salary structure missing for: " +
          missing.map(
            (item) => item.staff_code
          ).join(", ")
        );
      }

      const runs =
        await tx.$queryRaw<PayrollRun[]>(
          Prisma.sql`

            INSERT INTO school_erp.payroll_runs (
              school_id,
              payroll_month,
              working_days,
              status,
              generated_by_user_id
            )

            VALUES (
              ${actor.schoolId}::uuid,
              ${month.start}::date,
              ${data.working_days},
              'draft',
              ${actor.userId}::uuid
            )

            ON CONFLICT (
              school_id,
              payroll_month
            )

            DO NOTHING

            RETURNING *

          `
        );

      if (!runs[0]) {
        throw new StudentError(
          409,
          "Payroll already exists for this month"
        );
      }

      const run = runs[0];

      // Retrieve monthly attendance counts.

      const attendance =
        await tx.$queryRaw<
          {
            staff_id: string;
            present_days: number;
            absent_days: number;
            leave_days: number;
          }[]
        >(
          Prisma.sql`

            SELECT

              staff_id,

              COUNT(*) FILTER (
                WHERE status IN ('present', 'late')
              )::integer AS present_days,

              COUNT(*) FILTER (
                WHERE status = 'absent'
              )::integer AS absent_days,

              COUNT(*) FILTER (
                WHERE status = 'leave'
              )::integer AS leave_days

            FROM school_erp.staff_attendance

            WHERE school_id = ${actor.schoolId}::uuid

            AND attendance_date BETWEEN

              ${month.start}::date

              AND ${month.end}::date

            GROUP BY staff_id

          `
        );

      const attendanceMap = new Map(
        attendance.map(
          (record) => [
            record.staff_id,
            record,
          ]
        )
      );

      for (const employee of staff) {

        const salary =
          salaryMap.get(employee.id)!;

        const record =
          attendanceMap.get(employee.id);

        const allowances =
          salary.gross_salary.minus(
            salary.basic_salary
          );

        const net =
          salary.gross_salary.minus(
            salary.total_deductions
          );

        if (net.lessThan(0)) {
          throw new StudentError(
            409,
            "Invalid configured salary"
          );
        }

        await tx.$executeRaw(
          Prisma.sql`

            INSERT INTO school_erp.payroll_items (

              school_id,

              payroll_run_id,

              staff_id,

              salary_structure_id,

              present_days,

              absent_days,

              leave_days,

              basic,

              allowances,

              configured_deductions,

              deductions,

              gross_pay,

              net_pay,

              salary_snapshot,

              attendance_reviewed,

              payment_status
            )

            VALUES (

              ${actor.schoolId}::uuid,

              ${run.id}::uuid,

              ${employee.id}::uuid,

              ${salary.id}::uuid,

              ${record?.present_days ?? 0},

              ${record?.absent_days ?? 0},

              ${record?.leave_days ?? 0},

              ${salary.basic_salary.toFixed(2)}::numeric,

              ${allowances.toFixed(2)}::numeric,

              ${salary.total_deductions.toFixed(2)}::numeric,

              ${salary.total_deductions.toFixed(2)}::numeric,

              ${salary.gross_salary.toFixed(2)}::numeric,

              ${net.toFixed(2)}::numeric,

              ${JSON.stringify(salary.snapshot)}::jsonb,

              false,

              'unpaid'
            )

          `
        );
      }

      return {

        payroll: run,

        summary: await calculateRunSummary(
          tx,
          actor.schoolId,
          run.id
        ),
      };
    },

    {
      isolationLevel: "Serializable",
      timeout: 60000,
    }
  );
}

// ==========================================
// 2. GET PAYROLL RUNS
// ==========================================

export async function getPayrollRuns(
  actor: FinanceActor,
  filters: PayrollQueryInput
) {

  requireFinanceAccess(actor);

  const conditions: Prisma.Sql[] = [
    Prisma.sql`
      r.school_id = ${actor.schoolId}::uuid
    `,
  ];

  if (filters.payroll_month) {
    conditions.push(
      Prisma.sql`
        r.payroll_month =
          ${filters.payroll_month}::date
      `
    );
  }

  if (filters.status) {
    conditions.push(
      Prisma.sql`
        r.status = ${filters.status}
      `
    );
  }

  const where = Prisma.join(
    conditions,
    " AND "
  );

  const offset =
    (filters.page - 1) * filters.limit;

  return prisma.$transaction(
    async (tx) => {

      const records = await tx.$queryRaw(
        Prisma.sql`

          SELECT

            r.*,

            COUNT(i.id)::integer
              AS staff_count,

            COALESCE(
              SUM(i.gross_pay), 0
            )::text AS gross_salary,

            COALESCE(
              SUM(i.deductions), 0
            )::text AS total_deductions,

            COALESCE(
              SUM(i.net_pay), 0
            )::text AS net_payable

          FROM school_erp.payroll_runs r

          LEFT JOIN school_erp.payroll_items i

            ON i.school_id = r.school_id

            AND i.payroll_run_id = r.id

          WHERE ${where}

          GROUP BY r.id

          ORDER BY
            r.payroll_month DESC,
            r.id ASC

          LIMIT ${filters.limit}

          OFFSET ${offset}

        `
      );

      const counts = await tx.$queryRaw<
        { total: number }[]
      >(
        Prisma.sql`

          SELECT COUNT(*)::integer AS total

          FROM school_erp.payroll_runs r

          WHERE ${where}

        `
      );

      const total = counts[0]?.total ?? 0;

      return {

        payrolls: records,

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
// 3. GET PAYROLL DETAILS
// ==========================================

export async function getPayrollById(
  actor: FinanceActor,
  runId: string
) {

  requireFinanceAccess(actor);

  return prisma.$transaction(
    async (tx) => {

      const payroll = await requireRun(
        tx,
        actor,
        runId
      );

      return {

        payroll,

        summary: await calculateRunSummary(
          tx,
          actor.schoolId,
          runId
        ),
      };
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// 4. GET PAYROLL ITEMS
// ==========================================

export async function getPayrollItems(
  actor: FinanceActor,
  runId: string,
  filters: PayrollItemsQueryInput
) {

  requireFinanceAccess(actor);

  const offset =
    (filters.page - 1) * filters.limit;

  return prisma.$transaction(
    async (tx) => {

      await requireRun(
        tx,
        actor,
        runId
      );

      const items = await tx.$queryRaw(
        Prisma.sql`

          SELECT

            i.*,

            s.staff_code,

            CONCAT_WS(
              ' ',
              s.first_name,
              s.last_name
            ) AS staff_name,

            s.designation,

            s.staff_type

          FROM school_erp.payroll_items i

          INNER JOIN school_erp.staff s

            ON s.school_id = i.school_id

            AND s.id = i.staff_id

          WHERE i.school_id = ${actor.schoolId}::uuid

          AND i.payroll_run_id = ${runId}::uuid

          ORDER BY s.staff_code, i.id

          LIMIT ${filters.limit}

          OFFSET ${offset}

        `
      );

      const summary =
        await calculateRunSummary(
          tx,
          actor.schoolId,
          runId
        );

      return {
        items,
        summary,

        pagination: {

          page: filters.page,

          limit: filters.limit,

          total: summary.staff_count,

          totalPages: Math.ceil(
            summary.staff_count / filters.limit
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
// 5. REVIEW AND UPDATE PAYROLL ITEM
// ==========================================

export async function updatePayrollItem(
  actor: FinanceActor,
  runId: string,
  itemId: string,
  data: UpdatePayrollItemInput
) {

  requireFinanceAccess(actor);

  return prisma.$transaction(
    async (tx) => {

      const run = await requireRun(
        tx,
        actor,
        runId,
        true
      );

      if (run.status !== "draft") {
        throw new StudentError(
          409,
          "Only draft payroll can be edited"
        );
      }

      if (data.unpaid_days > run.working_days) {
        throw new StudentError(
          400,
          "Unpaid days exceed working days"
        );
      }

      const items =
        await tx.$queryRaw<PayrollItem[]>(
          Prisma.sql`

            SELECT *

            FROM school_erp.payroll_items

            WHERE school_id = ${actor.schoolId}::uuid

            AND payroll_run_id = ${runId}::uuid

            AND id = ${itemId}::uuid

            FOR UPDATE

          `
        );

      const item = items[0];

      if (!item) {
        throw new StudentError(
          404,
          "Payroll item not found"
        );
      }

      if (!item.salary_structure_id) {
        throw new StudentError(
          409,
          "Legacy payroll requires reconciliation"
        );
      }

      const baseGross =
        item.basic.plus(item.allowances);

      const lossOfPay = baseGross
        .dividedBy(run.working_days)
        .times(data.unpaid_days)
        .toDecimalPlaces(
          2,
          Prisma.Decimal.ROUND_HALF_UP
        );

      const gross = baseGross.plus(
        data.additional_earnings
      );

      const deductions =
        item.configured_deductions
          .plus(lossOfPay)
          .plus(data.additional_deductions);

      const net = gross.minus(deductions);

      if (net.lessThan(0)) {
        throw new StudentError(
          400,
          "Deductions exceed gross salary"
        );
      }

      const updated = await tx.$queryRaw<
        Record<string, unknown>[]
      >(
        Prisma.sql`

          UPDATE school_erp.payroll_items

          SET

            unpaid_days = ${data.unpaid_days},

            loss_of_pay =
              ${lossOfPay.toFixed(2)}::numeric,

            additional_earnings =
              ${data.additional_earnings}::numeric,

            additional_deductions =
              ${data.additional_deductions}::numeric,

            gross_pay =
              ${gross.toFixed(2)}::numeric,

            deductions =
              ${deductions.toFixed(2)}::numeric,

            net_pay =
              ${net.toFixed(2)}::numeric,

            attendance_reviewed = true,

            remarks = ${data.remarks},

            updated_at = CURRENT_TIMESTAMP

          WHERE school_id = ${actor.schoolId}::uuid

          AND payroll_run_id = ${runId}::uuid

          AND id = ${itemId}::uuid

          RETURNING *

        `
      );

      return updated[0];
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 6. SUBMIT PAYROLL
// ==========================================

export async function submitPayroll(
  actor: FinanceActor,
  runId: string
) {

  requireFinanceAccess(actor);

  return prisma.$transaction(
    async (tx) => {

      const run = await requireRun(
        tx,
        actor,
        runId,
        true
      );

      if (run.status !== "draft") {
        throw new StudentError(
          409,
          "Only draft payroll can be submitted"
        );
      }

      const summary =
        await calculateRunSummary(
          tx,
          actor.schoolId,
          runId
        );

      if (
        summary.staff_count === 0 ||
        summary.staff_count !== summary.reviewed_count
      ) {

        throw new StudentError(
          409,
          "Review every staff payroll item before submission"
        );
      }

      const rows = await tx.$queryRaw<
        PayrollRun[]
      >(
        Prisma.sql`

          UPDATE school_erp.payroll_runs

          SET

            status = 'submitted',

            submitted_at = CURRENT_TIMESTAMP,

            updated_at = CURRENT_TIMESTAMP

          WHERE school_id = ${actor.schoolId}::uuid

          AND id = ${runId}::uuid

          AND status = 'draft'

          RETURNING *

        `
      );

      return rows[0];
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 7. APPROVE PAYROLL
// ==========================================

export async function approvePayroll(
  actor: FinanceActor,
  runId: string
) {

  requireAdmin(actor);

  const rows = await prisma.$queryRaw<
    PayrollRun[]
  >(
    Prisma.sql`

      UPDATE school_erp.payroll_runs

      SET

        status = 'approved',

        approved_by_user_id =
          ${actor.userId}::uuid,

        approved_at = CURRENT_TIMESTAMP,

        updated_at = CURRENT_TIMESTAMP

      WHERE school_id = ${actor.schoolId}::uuid

      AND id = ${runId}::uuid

      AND status = 'submitted'

      RETURNING *

    `
  );

  if (!rows[0]) {

    throw new StudentError(
      409,
      "Only submitted payroll can be approved"
    );
  }

  return rows[0];
}

// ==========================================
// 8. CANCEL PAYROLL
// ==========================================

export async function cancelPayroll(
  actor: FinanceActor,
  runId: string,
  reason: string
) {

  requireAdmin(actor);

  const rows = await prisma.$queryRaw<
    PayrollRun[]
  >(
    Prisma.sql`

      UPDATE school_erp.payroll_runs r

      SET

        status = 'cancelled',

        cancelled_at = CURRENT_TIMESTAMP,

        cancelled_by_user_id =
          ${actor.userId}::uuid,

        cancellation_reason = ${reason},

        updated_at = CURRENT_TIMESTAMP

      WHERE r.school_id = ${actor.schoolId}::uuid

      AND r.id = ${runId}::uuid

      AND r.status IN (
        'draft',
        'submitted'
      )

      AND NOT EXISTS (

        SELECT 1

        FROM school_erp.payroll_items i

        INNER JOIN school_erp.salary_payments p

          ON p.school_id = i.school_id

          AND p.payroll_item_id = i.id

        WHERE i.school_id = r.school_id

        AND i.payroll_run_id = r.id
      )

      RETURNING *

    `
  );

  if (!rows[0]) {
    throw new StudentError(
      409,
      "Payroll cannot be cancelled"
    );
  }

  return rows[0];
}