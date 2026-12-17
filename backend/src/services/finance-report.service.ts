import { Prisma } from "@prisma/client";
import {
  loadFeatureAccess,
  whenEnabled,
} from "../utils/feature-access";

import prisma from "../lib/prisma";

import { StudentError } from "./student.service";
import { transportOutflow } from "./transport.service";

import type {
  FinanceActor,
} from "./fee-assignment.service";

import type {
  FinanceReportQuery,
  CashReportQuery,
  ReconciliationQuery,
} from "../validations/accountant/finance-report.validation";

// ==========================================
// FINANCE ACCESS CONTROL
// ==========================================

function requireFinanceAccess(actor: FinanceActor) {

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

const schoolToday = Prisma.sql`
  (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date
`;

// ==========================================
// REPORT TYPES
// ==========================================

interface FinanceSummary {
  total_billed: string;
  total_collected: string;
  total_outstanding: string;
  total_overdue: string;
  total_discount: string;
  total_fine: string;
  invoice_count: number;
  paid_invoice_count: number;
  partial_invoice_count: number;
  unpaid_invoice_count: number;
  inconsistent_invoice_count: number;
}

interface DailyCollection {
  payment_date: string;
  total_collected: string;
  payment_count: number;
}

interface PaymentModeReport {
  payment_mode: string;
  total_collected: string;
  payment_count: number;
}

interface ClassReport {
  academic_year_id: string;
  academic_year: string;
  class_id: string | null;
  class_name: string | null;
  total_billed: string;
  total_collected: string;
  total_outstanding: string;
  student_count: number;
}

interface ReconciliationIssue {
  record_id: string;
  reference_no: string;
  student_id: string;
  issue_type: string;
  expected_value: string;
  actual_value: string;
}

// ==========================================
// BUILD INVOICE BALANCE QUERY
// ==========================================

function buildInvoiceQuery(
  schoolId: string,
  filters: FinanceReportQuery
) {

  const conditions: Prisma.Sql[] = [

    Prisma.sql`
      i.school_id = ${schoolId}::uuid
    `,

    Prisma.sql`
      i.status IN (
        'unpaid',
        'partially_paid',
        'paid'
      )
    `,
  ];

  if (filters.academic_year_id) {

    conditions.push(
      Prisma.sql`
        i.academic_year_id =
          ${filters.academic_year_id}::uuid
      `
    );
  }

  if (filters.class_id) {

    conditions.push(
      Prisma.sql`
        e.class_id =
          ${filters.class_id}::uuid
      `
    );
  }

  return Prisma.sql`

    WITH payments AS (

      SELECT
        a.school_id,
        a.student_id,
        a.invoice_id,
        SUM(a.amount) AS paid_amount

      FROM school_erp.payment_allocations a

      INNER JOIN school_erp.fee_payments p

        ON p.school_id = a.school_id
        AND p.student_id = a.student_id
        AND p.id = a.payment_id

      WHERE
        a.school_id = ${schoolId}::uuid
        AND p.status = 'success'

      GROUP BY
        a.school_id,
        a.student_id,
        a.invoice_id
    ),

    balances AS (

      SELECT
        i.id,
        i.student_id,
        i.academic_year_id,
        y.name AS academic_year,

        e.class_id,
        c.name AS class_name,

        i.total_amount,
        i.discount_amount,
        i.fine_amount,
        i.due_date,

        COALESCE(
          p.paid_amount, 0
        ) AS paid_amount,

        i.total_amount -
          COALESCE(
            p.paid_amount, 0
          ) AS outstanding_amount

      FROM school_erp.student_invoices i

      INNER JOIN school_erp.academic_years y

        ON y.school_id = i.school_id
        AND y.id = i.academic_year_id

      LEFT JOIN school_erp.student_enrollments e

        ON e.school_id = i.school_id
        AND e.student_id = i.student_id
        AND e.academic_year_id = i.academic_year_id

      LEFT JOIN school_erp.classes c

        ON c.school_id = e.school_id
        AND c.id = e.class_id

      LEFT JOIN payments p

        ON p.school_id = i.school_id
        AND p.student_id = i.student_id
        AND p.invoice_id = i.id

      WHERE
        ${Prisma.join(conditions, " AND ")}
    )

  `;
}

// ==========================================
// 1. FINANCE DASHBOARD SUMMARY
// ==========================================

export async function getFinanceSummary(
  actor: FinanceActor,
  filters: FinanceReportQuery
) {

  requireFinanceAccess(actor);

  const baseQuery = buildInvoiceQuery(
    actor.schoolId,
    filters
  );

  const rows = await prisma.$queryRaw<FinanceSummary[]>(
    Prisma.sql`

      ${baseQuery}

      SELECT

        COALESCE(
          SUM(total_amount), 0
        )::text AS total_billed,

        COALESCE(
          SUM(paid_amount), 0
        )::text AS total_collected,

        COALESCE(
          SUM(
            GREATEST(outstanding_amount, 0)
          ), 0
        )::text AS total_outstanding,

        COALESCE(
          SUM(
            GREATEST(outstanding_amount, 0)
          ) FILTER (
            WHERE due_date < ${schoolToday}
          ), 0
        )::text AS total_overdue,

        COALESCE(
          SUM(discount_amount), 0
        )::text AS total_discount,

        COALESCE(
          SUM(fine_amount), 0
        )::text AS total_fine,

        COUNT(*)::integer
          AS invoice_count,

        COUNT(*) FILTER (
          WHERE outstanding_amount = 0
        )::integer AS paid_invoice_count,

        COUNT(*) FILTER (
          WHERE outstanding_amount > 0
          AND paid_amount > 0
        )::integer AS partial_invoice_count,

        COUNT(*) FILTER (
          WHERE outstanding_amount > 0
          AND paid_amount = 0
        )::integer AS unpaid_invoice_count,

        COUNT(*) FILTER (
          WHERE outstanding_amount < 0
        )::integer AS inconsistent_invoice_count

      FROM balances

    `
  );

  const summary = rows[0]!;

  const billed = new Prisma.Decimal(
    summary.total_billed
  );

  const collected = new Prisma.Decimal(
    summary.total_collected
  );

  const efficiency =
    billed.greaterThan(0)

      ? collected
          .dividedBy(billed)
          .times(100)
          .toFixed(2)

      : "0.00";

  return {
    ...summary,

    collection_efficiency: efficiency,

    reconciliation_required:
      summary.inconsistent_invoice_count > 0,
  };
}

// ==========================================
// 2. DAILY COLLECTION REPORT
// ==========================================

export async function getDailyCollectionReport(
  actor: FinanceActor,
  filters: CashReportQuery
) {

  requireFinanceAccess(actor);

  const records = await prisma.$queryRaw<DailyCollection[]>(
    Prisma.sql`

      SELECT

        payment_date::text AS payment_date,

        SUM(amount)::text AS total_collected,

        COUNT(*)::integer AS payment_count

      FROM school_erp.fee_payments

      WHERE

        school_id = ${actor.schoolId}::uuid

        AND status = 'success'

        AND payment_date BETWEEN
          ${filters.from_date}::date
          AND ${filters.to_date}::date

      GROUP BY payment_date

      ORDER BY payment_date ASC

    `
  );

  const total = records.reduce(
    (sum, record) =>
      sum.plus(record.total_collected),

    new Prisma.Decimal(0)
  );

  return {
    from_date: filters.from_date,

    to_date: filters.to_date,

    total_collected: total.toFixed(2),

    records,
  };
}

// ==========================================
// 3. PAYMENT MODE REPORT
// ==========================================

export async function getPaymentModeReport(
  actor: FinanceActor,
  filters: CashReportQuery
) {

  requireFinanceAccess(actor);

  const records = await prisma.$queryRaw<PaymentModeReport[]>(
    Prisma.sql`

      SELECT

        payment_mode,

        SUM(amount)::text AS total_collected,

        COUNT(*)::integer AS payment_count

      FROM school_erp.fee_payments

      WHERE

        school_id = ${actor.schoolId}::uuid

        AND status = 'success'

        AND payment_date BETWEEN
          ${filters.from_date}::date
          AND ${filters.to_date}::date

      GROUP BY payment_mode

      ORDER BY SUM(amount) DESC

    `
  );

  return {
    from_date: filters.from_date,

    to_date: filters.to_date,

    records,
  };
}

// ==========================================
// 4. CLASS-WISE FINANCIAL REPORT
// ==========================================

export async function getClassWiseFinanceReport(
  actor: FinanceActor,
  filters: FinanceReportQuery
) {

  requireFinanceAccess(actor);

  const baseQuery = buildInvoiceQuery(
    actor.schoolId,
    filters
  );

  const records = await prisma.$queryRaw<ClassReport[]>(
    Prisma.sql`

      ${baseQuery}

      SELECT

        academic_year_id,
        academic_year,
        class_id,
        class_name,

        SUM(total_amount)::text
          AS total_billed,

        SUM(paid_amount)::text
          AS total_collected,

        SUM(
          GREATEST(outstanding_amount, 0)
        )::text AS total_outstanding,

        COUNT(DISTINCT student_id)::integer
          AS student_count

      FROM balances

      GROUP BY
        academic_year_id,
        academic_year,
        class_id,
        class_name

      ORDER BY
        academic_year,
        class_name NULLS LAST

    `
  );

  return {
    classes: records.map((record) => {

      const billed = new Prisma.Decimal(
        record.total_billed
      );

      const collected = new Prisma.Decimal(
        record.total_collected
      );

      return {

        ...record,

        collection_efficiency:
          billed.greaterThan(0)

            ? collected
                .dividedBy(billed)
                .times(100)
                .toFixed(2)

            : "0.00",
      };
    }),
  };
}

// ==========================================
// 5. CASH COLLECTION AND EXPENSE SUMMARY
// ==========================================

export async function getFinancialSummary(
  actor: FinanceActor,
  filters: CashReportQuery
) {

  requireFinanceAccess(actor);

  // Each part is included only if its module is enabled
  const features = await loadFeatureAccess(
    actor.schoolId,
    ["FEES", "EXPENSE", "PAYROLL", "TRANSPORT"] as const
  );
  const zeroTotal = [{ total: "0" }];

  return prisma.$transaction(
    async (tx) => {

      const collection =
        await whenEnabled(features.FEES, () => tx.$queryRaw<
          { total: string }[]
        >(
          Prisma.sql`

            SELECT
              COALESCE(
                SUM(amount), 0
              )::text AS total

            FROM school_erp.fee_payments

            WHERE

              school_id = ${actor.schoolId}::uuid

              AND status = 'success'

              AND payment_date BETWEEN
                ${filters.from_date}::date
                AND ${filters.to_date}::date

          `
        ), zeroTotal);

      const expenses =
        await whenEnabled(features.EXPENSE, () => tx.$queryRaw<
          { total: string }[]
        >(
          Prisma.sql`

            SELECT
              COALESCE(
                SUM(amount), 0
              )::text AS total

            FROM school_erp.expenses

            WHERE

              school_id = ${actor.schoolId}::uuid

              AND status = 'paid'

              AND COALESCE(payment_date, expense_date) BETWEEN
    ${filters.from_date}::date
    AND ${filters.to_date}::date

          `
        ), zeroTotal);

        const salaryPayments =
  await whenEnabled(features.PAYROLL, () => tx.$queryRaw<
    { total: string }[]
  >(
    Prisma.sql`

      SELECT

        COALESCE(
          SUM(amount), 0
        )::text AS total

      FROM school_erp.salary_payments

      WHERE school_id = ${actor.schoolId}::uuid

      AND payment_date BETWEEN

        ${filters.from_date}::date

        AND ${filters.to_date}::date

    `
  ), zeroTotal);

      const collected = new Prisma.Decimal(
        collection[0]?.total ?? 0
      );

      const spent = new Prisma.Decimal(
        expenses[0]?.total ?? 0
      );
const salariesPaid = new Prisma.Decimal(
  salaryPayments[0]?.total ?? 0
);

// Bus fuel (daily logs) + bus expenses (tyres, service, ...)
const transportSpent = new Prisma.Decimal(
  await whenEnabled(features.TRANSPORT, () => transportOutflow(tx, actor.schoolId, filters.from_date, filters.to_date), "0")
);

const totalOutflow =
  spent.plus(salariesPaid).plus(transportSpent);
  
      return {

  from_date: filters.from_date,

  to_date: filters.to_date,

  total_fee_collections:
    collected.toFixed(2),

  total_paid_expenses:
    spent.toFixed(2),

  total_salary_payments:
    salariesPaid.toFixed(2),

  total_transport_expenses:
    transportSpent.toFixed(2),

  total_outflow:
    totalOutflow.toFixed(2),

  collections_less_expenses:
    collected.minus(spent).toFixed(2),

  collections_less_total_outflow:
    collected.minus(totalOutflow).toFixed(2),

  // Disabled modules are reported as 0; the UI can hide them
  feature_access: features,
};
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// RECONCILIATION QUERY
// ==========================================

function buildReconciliationQuery(
  schoolId: string,
  filters: ReconciliationQuery
) {

  const studentFilter = filters.student_id

    ? Prisma.sql`
        AND student_id =
          ${filters.student_id}::uuid
      `

    : Prisma.empty;

  return Prisma.sql`

    WITH payment_totals AS (

      SELECT

        p.id,
        p.student_id,
        p.receipt_no,
        p.amount,
        p.status,

        COALESCE(
          SUM(a.amount), 0
        ) AS allocated_amount

      FROM school_erp.fee_payments p

      LEFT JOIN school_erp.payment_allocations a

        ON a.school_id = p.school_id
        AND a.student_id = p.student_id
        AND a.payment_id = p.id

      WHERE
        p.school_id = ${schoolId}::uuid

      GROUP BY
        p.id,
        p.student_id,
        p.receipt_no,
        p.amount,
        p.status
    ),

    successful_allocations AS (

      SELECT

        a.school_id,
        a.student_id,
        a.invoice_id,

        SUM(a.amount) AS paid_amount

      FROM school_erp.payment_allocations a

      INNER JOIN school_erp.fee_payments p

        ON p.school_id = a.school_id
        AND p.student_id = a.student_id
        AND p.id = a.payment_id

      WHERE
        a.school_id = ${schoolId}::uuid
        AND p.status = 'success'

      GROUP BY
        a.school_id,
        a.student_id,
        a.invoice_id
    ),

    item_totals AS (

      SELECT
        school_id,
        invoice_id,
        SUM(line_total) AS item_total

      FROM school_erp.invoice_items

      WHERE
        school_id = ${schoolId}::uuid

      GROUP BY
        school_id,
        invoice_id
    ),

    invoice_totals AS (

      SELECT

        i.id,
        i.student_id,
        i.invoice_no,
        i.assignment_id,
        i.total_amount,
        i.subtotal,
        i.status,

        COALESCE(
          p.paid_amount, 0
        ) AS paid_amount,

        COALESCE(
          items.item_total, 0
        ) AS item_total

      FROM school_erp.student_invoices i

      LEFT JOIN successful_allocations p

        ON p.school_id = i.school_id
        AND p.student_id = i.student_id
        AND p.invoice_id = i.id

      LEFT JOIN item_totals items

        ON items.school_id = i.school_id
        AND items.invoice_id = i.id

      WHERE
        i.school_id = ${schoolId}::uuid
    ),

    invoice_statuses AS (

      SELECT *,

        CASE

          WHEN status = 'cancelled'
            THEN 'cancelled'

          WHEN paid_amount > total_amount
            THEN 'inconsistent'

          WHEN paid_amount = total_amount
            THEN 'paid'

          WHEN paid_amount > 0
            THEN 'partially_paid'

          ELSE 'unpaid'

        END AS expected_status

      FROM invoice_totals
    ),

    issues AS (

      -- 1. Payment amount and allocation mismatch

      SELECT

        id AS record_id,
        receipt_no AS reference_no,
        student_id,

        'payment_allocation_mismatch'
          AS issue_type,

        amount::text AS expected_value,

        allocated_amount::text AS actual_value

      FROM payment_totals

      WHERE
        status = 'success'
        AND amount <> allocated_amount

      UNION ALL

      -- 2. Invoice overpayment

      SELECT

        id,
        invoice_no,
        student_id,

        'invoice_overpayment',

        total_amount::text,

        paid_amount::text

      FROM invoice_statuses

      WHERE
        paid_amount > total_amount

      UNION ALL

      -- 3. Incorrect stored invoice status

      SELECT

        id,
        invoice_no,
        student_id,

        'invoice_status_mismatch',

        expected_status,

        status

      FROM invoice_statuses

      WHERE
        status IN (
          'paid',
          'unpaid',
          'partially_paid'
        )

        AND expected_status <> status

        AND expected_status <> 'inconsistent'

      UNION ALL

      -- 4. Cancelled invoice with successful payments

      SELECT

        id,
        invoice_no,
        student_id,

        'cancelled_invoice_with_payment',

        '0.00',

        paid_amount::text

      FROM invoice_statuses

      WHERE
        status = 'cancelled'
        AND paid_amount > 0

      UNION ALL

      -- 5. Invoice item total mismatch

      SELECT

        id,
        invoice_no,
        student_id,

        'invoice_item_total_mismatch',

        COALESCE(
          subtotal::text,
          'missing'
        ),

        item_total::text

      FROM invoice_statuses

      WHERE
        assignment_id IS NOT NULL

        AND subtotal IS DISTINCT FROM item_total
    ),

    filtered_issues AS (

      SELECT *

      FROM issues

      WHERE TRUE

        ${studentFilter}
    )

  `;
}

// ==========================================
// 6. GET RECONCILIATION ISSUES
// ==========================================

export async function getReconciliationIssues(
  actor: FinanceActor,
  filters: ReconciliationQuery
) {

  requireFinanceAccess(actor);

  const baseQuery = buildReconciliationQuery(
    actor.schoolId,
    filters
  );

  const offset =
    (filters.page - 1) * filters.limit;

  return prisma.$transaction(
    async (tx) => {

      const records =
        await tx.$queryRaw<ReconciliationIssue[]>(
          Prisma.sql`

            ${baseQuery}

            SELECT *

            FROM filtered_issues

            ORDER BY
              issue_type,
              reference_no,
              record_id

            LIMIT ${filters.limit}

            OFFSET ${offset}

          `
        );

      const summary =
        await tx.$queryRaw<
          {
            issue_type: string;
            issue_count: number;
          }[]
        >(
          Prisma.sql`

            ${baseQuery}

            SELECT

              issue_type,

              COUNT(*)::integer
                AS issue_count

            FROM filtered_issues

            GROUP BY issue_type

            ORDER BY issue_type

          `
        );

      const total = summary.reduce(
        (sum, item) =>
          sum + item.issue_count,
        0
      );

      return {

        reconciliation_status:
          total === 0

            ? "no_issues_detected"

            : "review_required",

        total_issues: total,

        summary,

        issues: records,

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