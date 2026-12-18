import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";
import { transportOutflow } from "./transport.service";

import {
  StudentError,
} from "./student.service";

import type {
  FinanceActor,
} from "./fee-assignment.service";

import {
  loadFeatureAccess,
  whenEnabled,
} from "../utils/feature-access";

import type {
  AccountantDashboardQuery,
} from "../validations/accountant/accountant-dashboard.validation";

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
// SCHOOL DATE
// ==========================================

const schoolToday = Prisma.sql`
  (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date
`;

// ==========================================
// GET ACCOUNTANT DASHBOARD
// ==========================================

export async function getAccountantDashboard(
  actor: FinanceActor,
  filters: AccountantDashboardQuery
) {

  requireFinanceAccess(actor);

  // Module access; disabled sections return zero / empty data
  const features = await loadFeatureAccess(
    actor.schoolId,
    ["FEES", "EXPENSE", "PAYROLL", "TRANSPORT"] as const
  );
  const enabledSql = (enabled: boolean) =>
    enabled ? Prisma.sql`TRUE` : Prisma.sql`FALSE`;

  return prisma.$transaction(

    async (tx) => {

      const schoolId = actor.schoolId;

      // ======================================
      // 1. SCHOOL INFORMATION
      // ======================================

      const school = await tx.schools.findFirst({

        where: {
          id: schoolId,
        },

        select: {
          id: true,
          name: true,
          school_code: true,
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

      // ======================================
      // 2. ACADEMIC YEAR
      // ======================================

      const academicYear =
        await tx.academic_years.findFirst({

          where: {

            school_id: schoolId,

            ...(filters.academic_year_id

              ? {
                  id: filters.academic_year_id,
                }

              : {
                  is_current: true,
                }),
          },

          select: {
            id: true,
            name: true,
            start_date: true,
            end_date: true,
          },
        });

      if (
        filters.academic_year_id &&
        !academicYear
      ) {

        throw new StudentError(
          404,
          "Academic year not found"
        );
      }

      const academicYearFilter = academicYear

        ? Prisma.sql`
            AND i.academic_year_id =
              ${academicYear.id}::uuid
          `

        : Prisma.empty;

      // ======================================
      // 3. REPORTING MONTH
      // ======================================

      const dates = await tx.$queryRaw<
        {
          today: string;
          month_start: string;
        }[]
      >(
        Prisma.sql`

          SELECT

            ${schoolToday}::text
              AS today,

            DATE_TRUNC(
              'month',
              ${schoolToday}::timestamp
            )::date::text AS month_start

        `
      );

      const today = dates[0]!.today;

      const selectedMonth =
        filters.month ??
        dates[0]!.month_start;

      if (
        selectedMonth >
        dates[0]!.month_start
      ) {

        throw new StudentError(
          400,
          "Dashboard month cannot be in the future"
        );
      }

      // ======================================
      // 4. FEE OVERVIEW
      // ======================================

      const feeOverview =
        await whenEnabled(features.FEES, () => tx.$queryRaw<
          {
            total_billed: string;
            total_collected: string;
            total_outstanding: string;
            total_overdue: string;
            invoice_count: number;
            students_with_dues: number;
            overdue_student_count: number;
            inconsistent_count: number;
          }[]
        >(
          Prisma.sql`

            WITH paid_amounts AS (

              SELECT

                a.school_id,

                a.student_id,

                a.invoice_id,

                SUM(a.amount)
                  AS paid_amount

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

                i.total_amount,

                i.due_date,

                COALESCE(
                  p.paid_amount, 0
                ) AS paid_amount,

                i.total_amount -

                  COALESCE(
                    p.paid_amount, 0
                  ) AS outstanding_amount

              FROM school_erp.student_invoices i

              LEFT JOIN paid_amounts p

                ON p.school_id = i.school_id

                AND p.student_id = i.student_id

                AND p.invoice_id = i.id

              WHERE
                i.school_id = ${schoolId}::uuid

                AND i.status IN (
                  'unpaid',
                  'partially_paid',
                  'paid'
                )

                ${academicYearFilter}
            )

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

              COUNT(*)::integer
                AS invoice_count,

              COUNT(DISTINCT student_id) FILTER (
                WHERE outstanding_amount > 0
              )::integer AS students_with_dues,

              COUNT(DISTINCT student_id) FILTER (
                WHERE outstanding_amount > 0

                AND due_date < ${schoolToday}
              )::integer AS overdue_student_count,

              COUNT(*) FILTER (
                WHERE outstanding_amount < 0
              )::integer AS inconsistent_count

            FROM balances

          `
        ), [{ total_billed: "0", total_collected: "0", total_outstanding: "0", total_overdue: "0", invoice_count: 0, students_with_dues: 0, overdue_student_count: 0, inconsistent_count: 0 }]);

      // ======================================
      // 5. TODAY AND MONTHLY COLLECTION
      // ======================================

      const collections =
        await whenEnabled(features.FEES, () => tx.$queryRaw<
          {
            today_collection: string;
            today_payment_count: number;
            monthly_collection: string;
            monthly_payment_count: number;
          }[]
        >(
          Prisma.sql`

            SELECT

              COALESCE(
                SUM(amount) FILTER (
                  WHERE payment_date =
                    ${schoolToday}
                ), 0
              )::text AS today_collection,

              COUNT(*) FILTER (
                WHERE payment_date =
                  ${schoolToday}
              )::integer AS today_payment_count,

              COALESCE(
                SUM(amount) FILTER (
                  WHERE payment_date >=
                    ${selectedMonth}::date

                  AND payment_date <
                    ${selectedMonth}::date
                    + INTERVAL '1 month'
                ), 0
              )::text AS monthly_collection,

              COUNT(*) FILTER (
                WHERE payment_date >=
                  ${selectedMonth}::date

                AND payment_date <
                  ${selectedMonth}::date
                  + INTERVAL '1 month'
              )::integer AS monthly_payment_count

            FROM school_erp.fee_payments

            WHERE school_id = ${schoolId}::uuid

            AND status = 'success'

            AND (

              payment_date = ${schoolToday}

              OR (

                payment_date >=
                  ${selectedMonth}::date

                AND payment_date <
                  ${selectedMonth}::date
                  + INTERVAL '1 month'
              )
            )

          `
        ), [{ today_collection: "0", today_payment_count: 0, monthly_collection: "0", monthly_payment_count: 0 }]);

      // ======================================
      // 6. MONTHLY EXPENSE OVERVIEW
      // ======================================

      const expenses =
        await whenEnabled(features.EXPENSE, () => tx.$queryRaw<
          {
            monthly_paid_expenses: string;
            approved_unpaid_amount: string;
            submitted_amount: string;
            pending_approval_count: number;
          }[]
        >(
          Prisma.sql`

            SELECT

              COALESCE(
                SUM(amount) FILTER (

                  WHERE status = 'paid'

                  AND COALESCE(
                    payment_date,
                    expense_date
                  ) >= ${selectedMonth}::date

                  AND COALESCE(
                    payment_date,
                    expense_date
                  ) < ${selectedMonth}::date
                    + INTERVAL '1 month'

                ), 0
              )::text AS monthly_paid_expenses,

              COALESCE(
                SUM(amount) FILTER (
                  WHERE status = 'approved'
                ), 0
              )::text AS approved_unpaid_amount,

              COALESCE(
                SUM(amount) FILTER (
                  WHERE status = 'submitted'
                ), 0
              )::text AS submitted_amount,

              COUNT(*) FILTER (
                WHERE status = 'submitted'
              )::integer AS pending_approval_count

            FROM school_erp.expenses

            WHERE school_id = ${schoolId}::uuid

          `
        ), [{ monthly_paid_expenses: "0", approved_unpaid_amount: "0", submitted_amount: "0", pending_approval_count: 0 }]);

      // ======================================
      // 7. PAYROLL AND SALARY OVERVIEW
      // ======================================

      const salary =
        await whenEnabled(features.PAYROLL, () => tx.$queryRaw<
          {
            monthly_payable: string;
            monthly_payroll_paid: string;
            monthly_payroll_outstanding: string;
            total_salary_outstanding: string;
            approved_staff_count: number;
            inconsistent_count: number;
          }[]
        >(
          Prisma.sql`

            WITH paid_amounts AS (

              SELECT

                school_id,

                payroll_item_id,

                SUM(amount) AS paid_amount

              FROM school_erp.salary_payments

              WHERE school_id = ${schoolId}::uuid

              GROUP BY

                school_id,

                payroll_item_id
            ),

            balances AS (

              SELECT

                i.staff_id,

                i.net_pay,

                r.payroll_month,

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

              LEFT JOIN paid_amounts p

                ON p.school_id = i.school_id

                AND p.payroll_item_id = i.id

              WHERE i.school_id = ${schoolId}::uuid

              AND r.status = 'approved'
            )

            SELECT

              COALESCE(
                SUM(net_pay) FILTER (
                  WHERE payroll_month =
                    ${selectedMonth}::date
                ), 0
              )::text AS monthly_payable,

              COALESCE(
                SUM(paid_amount) FILTER (
                  WHERE payroll_month =
                    ${selectedMonth}::date
                ), 0
              )::text AS monthly_payroll_paid,

              COALESCE(
                SUM(
                  GREATEST(outstanding_amount, 0)
                ) FILTER (
                  WHERE payroll_month =
                    ${selectedMonth}::date
                ), 0
              )::text AS monthly_payroll_outstanding,

              COALESCE(
                SUM(
                  GREATEST(outstanding_amount, 0)
                ), 0
              )::text AS total_salary_outstanding,

              COUNT(DISTINCT staff_id) FILTER (
                WHERE payroll_month =
                  ${selectedMonth}::date
              )::integer AS approved_staff_count,

              COUNT(*) FILTER (
                WHERE outstanding_amount < 0
              )::integer AS inconsistent_count

            FROM balances

          `
        ), [{ monthly_payable: "0", monthly_payroll_paid: "0", monthly_payroll_outstanding: "0", total_salary_outstanding: "0", approved_staff_count: 0, inconsistent_count: 0 }]);

      // ======================================
      // 8. MONTHLY SALARY CASH OUTFLOW
      // ======================================

      const salaryPayments =
        await whenEnabled(features.PAYROLL, () => tx.$queryRaw<
          {
            monthly_salary_payments: string;
          }[]
        >(
          Prisma.sql`

            SELECT

              COALESCE(
                SUM(amount), 0
              )::text AS monthly_salary_payments

            FROM school_erp.salary_payments

            WHERE school_id = ${schoolId}::uuid

            AND payment_date >=
              ${selectedMonth}::date

            AND payment_date <
              ${selectedMonth}::date
              + INTERVAL '1 month'

          `
        ), [{ monthly_salary_payments: "0" }]);

      // ======================================
      // 9. SIX-MONTH COLLECTION TREND
      // ======================================

      const collectionTrend =
        await whenEnabled(features.FEES, () => tx.$queryRaw<
          {
            month: string;
            collection: string;
          }[]
        >(
          Prisma.sql`

            WITH months AS (

              SELECT GENERATE_SERIES(

                ${selectedMonth}::date
                  - INTERVAL '5 months',

                ${selectedMonth}::date,

                INTERVAL '1 month'

              )::date AS month_start
            ),

            totals AS (

              SELECT

                DATE_TRUNC(
                  'month',
                  payment_date::timestamp
                )::date AS month_start,

                SUM(amount) AS collection

              FROM school_erp.fee_payments

              WHERE school_id = ${schoolId}::uuid

              AND status = 'success'

              AND payment_date >=
                ${selectedMonth}::date
                - INTERVAL '5 months'

              AND payment_date <
                ${selectedMonth}::date
                + INTERVAL '1 month'

              GROUP BY 1
            )

            SELECT

              TO_CHAR(
                m.month_start,
                'YYYY-MM'
              ) AS month,

              COALESCE(
                t.collection, 0
              )::text AS collection

            FROM months m

            LEFT JOIN totals t

              ON t.month_start = m.month_start

            ORDER BY m.month_start

          `
        ), []);

      // ======================================
      // 10. PAYMENT MODE BREAKDOWN
      // ======================================

      const paymentModes =
        await whenEnabled(features.FEES, () => tx.$queryRaw<
          {
            payment_mode: string;
            amount: string;
            payment_count: number;
          }[]
        >(
          Prisma.sql`

            SELECT

              payment_mode,

              SUM(amount)::text
                AS amount,

              COUNT(*)::integer
                AS payment_count

            FROM school_erp.fee_payments

            WHERE school_id = ${schoolId}::uuid

            AND status = 'success'

            AND payment_date >=
              ${selectedMonth}::date

            AND payment_date <
              ${selectedMonth}::date
              + INTERVAL '1 month'

            GROUP BY payment_mode

            ORDER BY SUM(amount) DESC

          `
        ), []);

      // ======================================
      // 11. RECENT FINANCIAL TRANSACTIONS
      // ======================================

      const recentTransactions =
        await tx.$queryRaw<
          {
            id: string;
            reference_no: string | null;
            transaction_type: string;
            direction: string;
            name: string;
            amount: string;
            transaction_date: Date;
          }[]
        >(
          Prisma.sql`

            WITH transactions AS (

              -- Student fee collections

              SELECT

                p.id,

                p.receipt_no
                  AS reference_no,

                'fee_collection'
                  AS transaction_type,

                'credit' AS direction,

                CONCAT_WS(
                  ' ',
                  s.first_name,
                  s.last_name
                ) AS name,

                p.amount,

                p.payment_date
                  AS transaction_date,

                p.created_at
                  AS recorded_at

              FROM school_erp.fee_payments p

              INNER JOIN school_erp.students s

                ON s.school_id = p.school_id

                AND s.id = p.student_id

              WHERE p.school_id = ${schoolId}::uuid

              AND p.status = 'success'

              AND ${enabledSql(features.FEES)}

              UNION ALL

              -- Paid expenses

              SELECT

                e.id,

                e.expense_no,

                'expense',

                'debit',

                COALESCE(
                  e.payee,
                  e.category
                ),

                e.amount,

                COALESCE(
                  e.payment_date,
                  e.expense_date
                ),

                -- Older expenses have neither timestamp; fall back to the expense date
                COALESCE(
                  e.paid_at,
                  e.created_at,
                  e.expense_date::timestamptz
                )

              FROM school_erp.expenses e

              WHERE e.school_id = ${schoolId}::uuid

              AND e.status = 'paid'

              AND ${enabledSql(features.EXPENSE)}

              UNION ALL

              -- Staff salary payments

              SELECT

                p.id,

                p.payment_no,

                'salary_payment',

                'debit',

                CONCAT_WS(
                  ' ',
                  s.first_name,
                  s.last_name
                ),

                p.amount,

                p.payment_date,

                p.created_at

              FROM school_erp.salary_payments p

              INNER JOIN school_erp.payroll_items i

                ON i.school_id = p.school_id

                AND i.id = p.payroll_item_id

              INNER JOIN school_erp.staff s

                ON s.school_id = i.school_id

                AND s.id = i.staff_id

              WHERE p.school_id = ${schoolId}::uuid

              AND ${enabledSql(features.PAYROLL)}
            )

            SELECT

              id,

              reference_no,

              transaction_type,

              direction,

              name,

              amount::text,

              transaction_date

            FROM transactions

            ORDER BY

              transaction_date DESC,

              recorded_at DESC NULLS LAST,

              transaction_type,

              id

            LIMIT ${filters.recent_limit}

          `
        );

      // ======================================
      // 11A. DASHBOARD PANELS (FEES)
      // ======================================

      // Invoice balances, same rules as the fee overview above
      const invoiceBalances = Prisma.sql`

        WITH paid_amounts AS (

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

          WHERE a.school_id = ${schoolId}::uuid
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
            i.total_amount,
            i.due_date,

            COALESCE(p.paid_amount, 0)
              AS paid_amount,

            i.total_amount -
              COALESCE(p.paid_amount, 0)
              AS outstanding_amount

          FROM school_erp.student_invoices i

          LEFT JOIN paid_amounts p
            ON p.school_id = i.school_id
            AND p.student_id = i.student_id
            AND p.invoice_id = i.id

          WHERE i.school_id = ${schoolId}::uuid
            AND i.status IN (
              'unpaid',
              'partially_paid',
              'paid'
            )
            ${academicYearFilter}
        )
      `;

      // Collection for each of the last seven days (school date)
      const dailyCollection =
        await whenEnabled(features.FEES, () => tx.$queryRaw<
          {
            date: string;
            collection: string;
            payment_count: number;
          }[]
        >(
          Prisma.sql`

            WITH days AS (
              SELECT GENERATE_SERIES(
                ${schoolToday} - 6,
                ${schoolToday},
                INTERVAL '1 day'
              )::date AS day
            )

            SELECT
              d.day::text AS date,
              COALESCE(SUM(p.amount), 0)::text
                AS collection,
              COUNT(p.id)::integer
                AS payment_count

            FROM days d

            LEFT JOIN school_erp.fee_payments p
              ON p.school_id = ${schoolId}::uuid
              AND p.status = 'success'
              AND p.payment_date = d.day

            GROUP BY d.day

            ORDER BY d.day

          `
        ), []);

      // Students with the highest outstanding fees
      const topPendingStudents =
        await whenEnabled(features.FEES, () => tx.$queryRaw<
          {
            student_id: string;
            student_name: string;
            admission_no: string | null;
            class_name: string | null;
            outstanding_amount: string;
            earliest_due_date: string | null;
            is_overdue: boolean;
          }[]
        >(
          Prisma.sql`

            ${invoiceBalances}

            SELECT
              b.student_id,

              CONCAT_WS(
                ' ',
                s.first_name,
                s.last_name
              ) AS student_name,

              s.admission_no,

              (ARRAY_AGG(
                c.name
                ORDER BY b.due_date DESC NULLS LAST
              ))[1] AS class_name,

              SUM(
                GREATEST(b.outstanding_amount, 0)
              )::text AS outstanding_amount,

              (MIN(b.due_date) FILTER (
                WHERE b.outstanding_amount > 0
              ))::text AS earliest_due_date,

              COALESCE(
                BOOL_OR(
                  b.outstanding_amount > 0
                  AND b.due_date < ${schoolToday}
                ),
                false
              ) AS is_overdue

            FROM balances b

            INNER JOIN school_erp.students s
              ON s.school_id = ${schoolId}::uuid
              AND s.id = b.student_id

            -- At most one enrollment per invoice (active first, then lowest id)
            -- so invoice amounts are never counted twice
            LEFT JOIN LATERAL (
              SELECT en.class_id
              FROM school_erp.student_enrollments en
              WHERE en.school_id = ${schoolId}::uuid
                AND en.student_id = b.student_id
                AND en.academic_year_id = b.academic_year_id
              ORDER BY
                (en.status = 'active') DESC NULLS LAST,
                en.id
              LIMIT 1
            ) e ON true

            LEFT JOIN school_erp.classes c
              ON c.school_id = ${schoolId}::uuid
              AND c.id = e.class_id

            GROUP BY
              b.student_id,
              s.first_name,
              s.last_name,
              s.admission_no

            HAVING SUM(
              GREATEST(b.outstanding_amount, 0)
            ) > 0

            ORDER BY
              SUM(GREATEST(b.outstanding_amount, 0)) DESC,
              b.student_id

            LIMIT ${filters.recent_limit}

          `
        ), []);

      // Billed vs collected per class
      const classCollection =
        await whenEnabled(features.FEES, () => tx.$queryRaw<
          {
            class_id: string | null;
            class_name: string | null;
            total_billed: string;
            total_collected: string;
            student_count: number;
          }[]
        >(
          Prisma.sql`

            ${invoiceBalances}

            SELECT
              c.id AS class_id,
              c.name AS class_name,

              SUM(b.total_amount)::text
                AS total_billed,

              SUM(b.paid_amount)::text
                AS total_collected,

              COUNT(DISTINCT b.student_id)::integer
                AS student_count

            FROM balances b

            -- At most one enrollment per invoice (active first, then lowest id)
            -- so invoice amounts are never counted twice
            LEFT JOIN LATERAL (
              SELECT en.class_id
              FROM school_erp.student_enrollments en
              WHERE en.school_id = ${schoolId}::uuid
                AND en.student_id = b.student_id
                AND en.academic_year_id = b.academic_year_id
              ORDER BY
                (en.status = 'active') DESC NULLS LAST,
                en.id
              LIMIT 1
            ) e ON true

            LEFT JOIN school_erp.classes c
              ON c.school_id = ${schoolId}::uuid
              AND c.id = e.class_id

            GROUP BY
              c.id,
              c.name,
              c.sort_order

            ORDER BY
              c.sort_order NULLS LAST,
              c.name NULLS LAST

          `
        ), []);

      // Latest fee payments with payment mode
      const recentFeePayments =
        await whenEnabled(features.FEES, () => tx.$queryRaw<
          {
            id: string;
            receipt_no: string | null;
            student_name: string;
            amount: string;
            payment_date: string;
            payment_mode: string | null;
          }[]
        >(
          Prisma.sql`

            SELECT
              p.id,
              p.receipt_no,

              CONCAT_WS(
                ' ',
                s.first_name,
                s.last_name
              ) AS student_name,

              p.amount::text AS amount,
              p.payment_date::text AS payment_date,
              p.payment_mode

            FROM school_erp.fee_payments p

            INNER JOIN school_erp.students s
              ON s.school_id = p.school_id
              AND s.id = p.student_id

            WHERE p.school_id = ${schoolId}::uuid
              AND p.status = 'success'

            ORDER BY
              p.payment_date DESC,
              p.created_at DESC,
              p.id

            LIMIT ${filters.recent_limit}

          `
        ), []);

      // ======================================
      // 12. ACTION REQUIRED ALERTS
      // ======================================

      const alerts = await tx.$queryRaw<
        {
          pending_payroll_approvals: number;
          draft_payroll_count: number;
          queued_fee_reminders: number;
          missing_salary_structure_count: number;
        }[]
      >(
        Prisma.sql`

          SELECT

            ${features.PAYROLL ? Prisma.sql`(
              SELECT COUNT(*)::integer

              FROM school_erp.payroll_runs

              WHERE school_id = ${schoolId}::uuid

              AND status = 'submitted'

            )` : Prisma.sql`0`} AS pending_payroll_approvals,

            ${features.PAYROLL ? Prisma.sql`(
              SELECT COUNT(*)::integer

              FROM school_erp.payroll_runs

              WHERE school_id = ${schoolId}::uuid

              AND status = 'draft'

            )` : Prisma.sql`0`} AS draft_payroll_count,

            ${features.FEES ? Prisma.sql`(
              SELECT COUNT(*)::integer

              FROM school_erp.fee_reminders

              WHERE school_id = ${schoolId}::uuid

              AND status = 'queued'

            )` : Prisma.sql`0`} AS queued_fee_reminders,

            ${features.PAYROLL ? Prisma.sql`(
              SELECT COUNT(*)::integer

              FROM school_erp.staff s

              WHERE s.school_id = ${schoolId}::uuid

              AND s.status = 'active'

              AND NOT EXISTS (

                SELECT 1

                FROM school_erp.salary_structures ss

                WHERE ss.school_id = s.school_id

                AND ss.staff_id = s.id

                AND ss.effective_from <= ${schoolToday}
              )

            )` : Prisma.sql`0`} AS missing_salary_structure_count

        `
      );

      // ======================================
      // 13. SELECTED MONTH PAYROLL STATUS
      // ======================================

      const payrollRuns =
        await whenEnabled(features.PAYROLL, () => tx.$queryRaw<
          {
            id: string;
            status: string;
            payroll_month: Date;
            working_days: number;
          }[]
        >(
          Prisma.sql`

            SELECT

              id,

              status,

              payroll_month,

              working_days

            FROM school_erp.payroll_runs

            WHERE school_id = ${schoolId}::uuid

            AND payroll_month =
              ${selectedMonth}::date

            LIMIT 1

          `
        ), []);

      // ======================================
      // 14. CALCULATE FINANCIAL SUMMARY
      // ======================================

      const fee = feeOverview[0]!;

      const collection = collections[0]!;

      const expense = expenses[0]!;

      const salaryOverview = salary[0]!;

      const salaryPaid = salaryPayments[0]!;

      const totalBilled =
        new Prisma.Decimal(
          fee.total_billed
        );

      const totalCollected =
        new Prisma.Decimal(
          fee.total_collected
        );

      const collectionEfficiency =
        totalBilled.greaterThan(0)

          ? totalCollected
              .dividedBy(totalBilled)
              .times(100)
              .toFixed(2)

          : "0.00";

      const monthlyInflow =
        new Prisma.Decimal(
          collection.monthly_collection
        );

      // Finance Reports uses an inclusive end date for fuel and bus expenses.
      const transportPaid = await whenEnabled(
        features.TRANSPORT,
        () => transportOutflow(
          tx, schoolId, selectedMonth,
          Prisma.sql`(${selectedMonth}::date + INTERVAL '1 month' - INTERVAL '1 day')`
        ),
        "0"
      );

      const monthlyOutflow =
        new Prisma.Decimal(
          expense.monthly_paid_expenses
        ).plus(
          salaryPaid.monthly_salary_payments
        ).plus(transportPaid);

      // ======================================
      // FINAL DASHBOARD RESPONSE
      // ======================================

      return {

        school,

        academic_year:
          academicYear ?? null,

        academic_year_scope:

          academicYear

            ? "selected_year"

            : "all_years",

        reporting_month:
          selectedMonth,

        today,

        fee_overview: {

          ...fee,

          collection_efficiency:
            collectionEfficiency,
        },

        collections:
          collection,

        expenses:
          expense,

        payroll: {

          ...salaryOverview,

          selected_month_run:
            payrollRuns[0] ?? null,

          monthly_salary_payments:
            salaryPaid.monthly_salary_payments,
        },

        financial_summary: {

          monthly_inflow:
            monthlyInflow.toFixed(2),

          monthly_transport_outflow: new Prisma.Decimal(transportPaid).toFixed(2),
          monthly_outflow:
            monthlyOutflow.toFixed(2),

          collections_less_outflow:

            monthlyInflow
              .minus(monthlyOutflow)
              .toFixed(2),
        },

        charts: {

          collection_trend:
            collectionTrend,

          payment_modes:
            paymentModes,
        },

        recent_transactions:
          recentTransactions,

        // Dashboard panels (empty when FEES is disabled)
        daily_collection:
          dailyCollection,

        top_pending_students:
          topPendingStudents,

        class_collection:
          classCollection,

        recent_fee_payments:
          recentFeePayments,

        alerts: {

          ...alerts[0],

          pending_expense_approvals:

            expense.pending_approval_count,

          overdue_students:

            fee.overdue_student_count,

          reconciliation_required:

            fee.inconsistent_count > 0 ||

            salaryOverview.inconsistent_count > 0,
        },

        // Which modules are enabled; disabled sections above are zero / empty
        feature_access: features,

        generated_at:
          new Date().toISOString(),
      };
    },

    {
      isolationLevel: "RepeatableRead",
      timeout: 60000,
    }
  );
}