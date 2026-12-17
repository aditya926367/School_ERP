import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";

import {
  getActorCampusId,
  eligibleFineSql,
  eligibleIssueSql,
  eligibleMemberSql,
  eligiblePaymentSql,
  lateFineSql,
  memberCampusSql,
  policyJoin,
} from "./library-policy";

import {
  StudentError,
} from "./student.service";

import {
  requireLibraryAccess,
} from "./library-catalog.service";

import type {
  LibraryActor,
} from "./library-catalog.service";

import type {
  LibraryDashboardQueryInput,
} from "../validations/library/library-dashboard.validation";

// ==========================================
// TYPES
// ==========================================

type DashboardRecord = Record<string, unknown>;

interface DashboardSummary {

  today: string;

  current_month: string;

  school: DashboardRecord | null;

  inventory: DashboardRecord | null;

  catalog: DashboardRecord | null;

  membership: DashboardRecord | null;

  circulation: DashboardRecord | null;

  overdue: DashboardRecord | null;

  fine_summary: DashboardRecord | null;

  collection_summary: DashboardRecord | null;

  order_summary: DashboardRecord | null;

  delivery_summary: DashboardRecord | null;

  stock_verification: DashboardRecord | null;

  inventory_reconciliation: DashboardRecord | null;

  fine_reconciliation: DashboardRecord | null;

  monthly_circulation: DashboardRecord[];

  monthly_fine_collections: DashboardRecord[];

  category_distribution: DashboardRecord[];

  most_borrowed_books: DashboardRecord[];
}

interface DashboardPeriod {

  today: string;

  current_month: string;
}

// ==========================================
// SCHOOL DATE
// ==========================================

const schoolToday = Prisma.sql`
  (
    CURRENT_TIMESTAMP
    AT TIME ZONE 'Asia/Kolkata'
  )::date
`;

// ==========================================
// GET LIBRARY DASHBOARD
// ==========================================

export async function getLibraryDashboard(
  actor: LibraryActor,
  filters: LibraryDashboardQueryInput
) {

  requireLibraryAccess(actor);

  return prisma.$transaction(

    async (tx) => {

      const schoolId = actor.schoolId;

      // Counts and totals are school-wide; lists that name members
      // (overdue list, recent issues/returns) follow the user's campus.
      const campusId = await getActorCampusId(tx, actor);
      const memberVisible = memberCampusSql("m", campusId);

      // ====================================
      // 1. REPORTING PERIOD
      // ====================================

      // Requested month, or the current school month. Evaluated inside
      // the same statement as the summary, so the period and every
      // figure come from one snapshot. Written as a scalar subquery so
      // PostgreSQL computes it once per statement, not once per row.
      const monthStart = Prisma.sql`
        (
          SELECT COALESCE(
            ${filters.month ?? null}::date,
            DATE_TRUNC(
              'month',
              ${schoolToday}
            )::date
          )
        )
      `;

      const monthEnd = Prisma.sql`
        (
          ${monthStart}
          + INTERVAL '1 month'
        )::date
      `;

      // ====================================
      // 2-14. SUMMARY, CHARTS AND RECONCILIATION
      // ====================================
      // One statement instead of one round trip per section. Each
      // section keeps its original SQL; single-row sections come back
      // as JSON objects and chart/list sections as JSON arrays in their
      // original order. Integer columns stay numbers and money columns
      // stay text, exactly as before.

      const summaryRows =
        await tx.$queryRaw<DashboardSummary[]>(
          Prisma.sql`
            SELECT
              per.today,
              per.current_month,
            (
              SELECT TO_JSON(x)
              FROM (
                SELECT
                s.id,
                s.name,
                s.school_code,
                s.logo_url,
                s.currency,
                COALESCE(
                ls.library_name,
                'Central Library'
                ) AS library_name,
                ls.open_time,
                ls.close_time,
                ls.working_days
                FROM school_erp.schools s
                LEFT JOIN school_erp.library_settings ls
                ON ls.school_id = s.id
                WHERE s.id = ${schoolId}::uuid

              ) x
            ) AS school,
            (
              SELECT TO_JSON(x)
              FROM (
                SELECT
                (
                SELECT COUNT(*)::integer
                FROM school_erp.library_books
                WHERE school_id =
                ${schoolId}::uuid
                ) AS total_books,
                (
                SELECT COUNT(*)::integer
                FROM school_erp.library_books
                WHERE school_id =
                ${schoolId}::uuid
                AND status = 'active'
                ) AS active_books,
                COUNT(c.id)::integer
                AS total_copies,
                COUNT(c.id) FILTER (
                WHERE c.copy_status = 'available'
                )::integer AS available_copies,
                COUNT(c.id) FILTER (
                WHERE c.copy_status = 'available'
                AND b.status = 'active'
                )::integer AS borrowable_copies,
                COUNT(c.id) FILTER (
                WHERE c.copy_status = 'issued'
                )::integer AS issued_copies,
                COUNT(c.id) FILTER (
                WHERE c.copy_status = 'damaged'
                )::integer AS damaged_copies,
                COUNT(c.id) FILTER (
                WHERE c.copy_status = 'lost'
                )::integer AS lost_copies,
                COUNT(c.id) FILTER (
                WHERE c.copy_status = 'withdrawn'
                )::integer AS withdrawn_copies,
                COALESCE(
                SUM(c.purchase_price) FILTER (
                WHERE c.copy_status <> 'withdrawn'
                ),
                0
                )::text AS inventory_purchase_cost,
                COUNT(c.id) FILTER (
                WHERE c.purchase_price IS NULL
                AND c.copy_status <> 'withdrawn'
                )::integer AS unknown_price_copies
                FROM school_erp.library_book_copies c
                JOIN school_erp.library_books b
                ON b.school_id = c.school_id
                AND b.id = c.book_id
                WHERE c.school_id = ${schoolId}::uuid

              ) x
            ) AS inventory,
            (
              SELECT TO_JSON(x)
              FROM (
                SELECT
                (
                SELECT COUNT(*)::integer
                FROM school_erp.library_categories
                WHERE school_id =
                ${schoolId}::uuid
                ) AS total_categories,
                (
                SELECT COUNT(*)::integer
                FROM school_erp.library_authors
                WHERE school_id =
                ${schoolId}::uuid
                ) AS total_authors,
                (
                SELECT COUNT(*)::integer
                FROM school_erp.library_publishers
                WHERE school_id =
                ${schoolId}::uuid
                ) AS total_publishers

              ) x
            ) AS catalog,
            (
              SELECT TO_JSON(x)
              FROM (
                SELECT
                COUNT(*)::integer AS total_members,
                COUNT(*) FILTER (
                WHERE m.status = 'active'
                )::integer AS active_members,
                COUNT(*) FILTER (
                WHERE m.status = 'inactive'
                )::integer AS inactive_members,
                COUNT(*) FILTER (
                WHERE m.status = 'suspended'
                )::integer AS suspended_members,
                COUNT(*) FILTER (
                WHERE m.member_type = 'student'
                )::integer AS student_members,
                COUNT(*) FILTER (
                WHERE m.member_type = 'staff'
                )::integer AS staff_members,
                COUNT(*) FILTER (
                WHERE sf.staff_type = 'teaching'
                )::integer AS teacher_members,
                COUNT(*) FILTER (
                WHERE sf.staff_type = 'non_teaching'
                )::integer AS non_teaching_members,
                COUNT(*) FILTER (
                WHERE m.status = 'active'
                AND (
                (
                m.member_type = 'student'
                AND st.status = 'active'
                )
                OR
                (
                m.member_type = 'staff'
                AND sf.status = 'active'
                )
                )
                )::integer AS eligible_members,
                COUNT(*) FILTER (
                WHERE m.joined_on >= ${monthStart}
                AND m.joined_on < ${monthEnd}
                )::integer AS new_members_this_month
                FROM school_erp.library_members m
                LEFT JOIN school_erp.students st
                ON st.school_id = m.school_id
                AND st.id = m.student_id
                LEFT JOIN school_erp.staff sf
                ON sf.school_id = m.school_id
                AND sf.id = m.staff_id
                WHERE m.school_id = ${schoolId}::uuid
                -- Students and teachers only.
                AND ${eligibleMemberSql("m")}

              ) x
            ) AS membership,
            (
              SELECT TO_JSON(x)
              FROM (
                SELECT
                COUNT(*)::integer
                AS lifetime_issues,
                COUNT(*) FILTER (
                WHERE returned_on IS NULL
                )::integer AS currently_issued,
                COUNT(*) FILTER (
                WHERE issued_on = ${schoolToday}
                )::integer AS today_issued,
                COUNT(*) FILTER (
                WHERE returned_on = ${schoolToday}
                )::integer AS today_returned,
                COUNT(*) FILTER (
                WHERE issued_on >= ${monthStart}
                AND issued_on < ${monthEnd}
                )::integer AS month_issued,
                COUNT(*) FILTER (
                WHERE returned_on >= ${monthStart}
                AND returned_on < ${monthEnd}
                )::integer AS month_returned,
                COUNT(*) FILTER (
                WHERE returned_on >= ${monthStart}
                AND returned_on < ${monthEnd}
                AND returned_on > due_date
                )::integer AS month_late_returns,
                COUNT(*) FILTER (
                WHERE returned_on IS NULL
                AND due_date = ${schoolToday}
                )::integer AS due_today,
                COUNT(*) FILTER (
                WHERE returned_on IS NULL
                AND due_date >= ${schoolToday}
                AND due_date <=
                ${schoolToday} + 7
                )::integer AS due_within_seven_days,
                COALESCE(
                SUM(renewal_count),
                0
                )::integer AS lifetime_renewals
                FROM school_erp.library_book_issues
                WHERE ${eligibleIssueSql("library_book_issues")}
                AND school_id = ${schoolId}::uuid

              ) x
            ) AS circulation,
            (
              SELECT TO_JSON(x)
              FROM (
                SELECT
                COUNT(*)::integer
                AS overdue_books,
                COUNT(DISTINCT i.member_id)::integer
                AS overdue_members,
                COALESCE(
                SUM(
                ${lateFineSql(
                Prisma.sql`${schoolToday}`,
                Prisma.sql`i.due_date`,
                Prisma.sql`i.fine_per_day`
                )}
                ),
                0
                )::text AS estimated_overdue_fine,
                COALESCE(
                MAX(
                ${schoolToday} - i.due_date
                ),
                0
                )::integer AS maximum_overdue_days
                FROM school_erp.library_book_issues i
                ${policyJoin(Prisma.sql`i.school_id`)}
                WHERE ${eligibleIssueSql("i")}
                AND i.school_id = ${schoolId}::uuid
                AND i.returned_on IS NULL
                AND i.due_date < ${schoolToday}

              ) x
            ) AS overdue,
            (
              SELECT TO_JSON(x)
              FROM (
                SELECT
                COUNT(*)::integer AS total_fines,
                COUNT(*) FILTER (
                WHERE status = 'unpaid'
                )::integer AS unpaid_fines,
                COUNT(*) FILTER (
                WHERE status = 'partially_paid'
                )::integer AS partially_paid_fines,
                COUNT(*) FILTER (
                WHERE status = 'paid'
                )::integer AS paid_fines,
                COUNT(*) FILTER (
                WHERE status = 'waived'
                )::integer AS waived_fines,
                COALESCE(
                SUM(amount),
                0
                )::text AS total_assessed,
                COALESCE(
                SUM(paid_amount),
                0
                )::text AS total_paid,
                COALESCE(
                SUM(waived_amount),
                0
                )::text AS total_waived,
                COALESCE(
                SUM(
                amount
                - paid_amount
                - waived_amount
                ),
                0
                )::text AS outstanding_amount
                FROM school_erp.library_book_fines
                WHERE ${eligibleFineSql("library_book_fines")}
                AND school_id = ${schoolId}::uuid

              ) x
            ) AS fine_summary,
            (
              SELECT TO_JSON(x)
              FROM (
                SELECT
                COALESCE(
                SUM(amount) FILTER (
                WHERE payment_date =
                ${schoolToday}
                ),
                0
                )::text AS today_collection,
                COALESCE(
                SUM(amount) FILTER (
                WHERE payment_date >=
                ${monthStart}
                AND payment_date <
                ${monthEnd}
                ),
                0
                )::text AS month_collection,
                COALESCE(
                SUM(amount),
                0
                )::text AS lifetime_collections
                FROM school_erp.library_fine_payments
                WHERE ${eligiblePaymentSql("library_fine_payments")}
                AND school_id = ${schoolId}::uuid

              ) x
            ) AS collection_summary,
            (
              SELECT TO_JSON(x)
              FROM (
                SELECT
                COUNT(*)::integer
                AS total_orders,
                COUNT(*) FILTER (
                WHERE status = 'ordered'
                )::integer AS ordered_count,
                COUNT(*) FILTER (
                WHERE status = 'partially_received'
                )::integer AS partially_received_count,
                COUNT(*) FILTER (
                WHERE status = 'received'
                )::integer AS completed_orders,
                COUNT(*) FILTER (
                WHERE status = 'cancelled'
                )::integer AS cancelled_orders,
                COUNT(*) FILTER (
                WHERE status IN (
                'ordered',
                'partially_received'
                )
                )::integer AS pending_orders,
                COALESCE(
                SUM(
                quantity - received_quantity
                ) FILTER (
                WHERE status IN (
                'ordered',
                'partially_received'
                )
                ),
                0
                )::integer AS pending_copies,
                COALESCE(
                SUM(
                (quantity - received_quantity)
                * unit_price
                ) FILTER (
                WHERE status IN (
                'ordered',
                'partially_received'
                )
                ),
                0
                )::text AS pending_order_value
                FROM school_erp.library_book_orders
                WHERE school_id = ${schoolId}::uuid

              ) x
            ) AS order_summary,
            (
              SELECT TO_JSON(x)
              FROM (
                SELECT
                COALESCE(
                SUM(received_quantity) FILTER (
                WHERE received_date >=
                ${monthStart}
                AND received_date <
                ${monthEnd}
                ),
                0
                )::integer AS month_received_copies,
                COALESCE(
                SUM(
                received_quantity * unit_price
                ) FILTER (
                WHERE received_date >=
                ${monthStart}
                AND received_date <
                ${monthEnd}
                ),
                0
                )::text AS month_received_value,
                COALESCE(
                SUM(
                received_quantity * unit_price
                ),
                0
                )::text AS lifetime_received_value
                FROM school_erp.library_order_receipts
                WHERE school_id = ${schoolId}::uuid

              ) x
            ) AS delivery_summary,
            (
              SELECT TO_JSON(x)
              FROM (
                SELECT
                COUNT(*)::integer
                AS total_verifications,
                COUNT(*) FILTER (
                WHERE status = 'draft'
                )::integer AS draft_verifications,
                COUNT(*) FILTER (
                WHERE status = 'submitted'
                )::integer AS pending_approvals,
                COUNT(*) FILTER (
                WHERE status = 'approved'
                )::integer AS approved_verifications,
                COUNT(*) FILTER (
                WHERE status = 'cancelled'
                )::integer AS cancelled_verifications,
                COUNT(*) FILTER (
                WHERE status = 'approved'
                AND difference <> 0
                )::integer AS discrepancy_verifications,
                MAX(approved_at)
                AS latest_approved_at
                FROM
                school_erp.library_stock_verifications
                WHERE school_id = ${schoolId}::uuid

              ) x
            ) AS stock_verification,
            -- Reconciliation checks, written as joins (same results as
            -- per-row EXISTS / LATERAL lookups, but planned as one pass
            -- over each table).
            (
              SELECT TO_JSON(x)
              FROM (
                SELECT
                  COUNT(*) FILTER (
                    WHERE c.copy_status = 'issued'
                    AND open_issue.copy_id IS NULL
                  )::integer AS issued_without_open_issue,
                  COUNT(*) FILTER (
                    WHERE c.copy_status <> 'issued'
                    AND open_issue.copy_id IS NOT NULL
                  )::integer AS open_issue_status_mismatch
                FROM school_erp.library_book_copies c
                LEFT JOIN (
                  SELECT DISTINCT i.copy_id
                  FROM school_erp.library_book_issues i
                  WHERE i.school_id = ${schoolId}::uuid
                  AND i.returned_on IS NULL
                ) open_issue
                  ON open_issue.copy_id = c.id
                WHERE c.school_id = ${schoolId}::uuid
              ) x
            ) AS inventory_reconciliation,
            (
              SELECT TO_JSON(x)
              FROM (
                SELECT
                  COUNT(*)::integer
                    AS fine_payment_mismatch_count
                FROM school_erp.library_book_fines f
                LEFT JOIN (
                  SELECT
                    p.fine_id,
                    SUM(p.amount) AS payment_total
                  FROM school_erp.library_fine_payments p
                  WHERE p.school_id = ${schoolId}::uuid
                  GROUP BY p.fine_id
                ) payments
                  ON payments.fine_id = f.id
                WHERE f.school_id = ${schoolId}::uuid
                AND f.paid_amount <>
                  COALESCE(payments.payment_total, 0)
              ) x
            ) AS fine_reconciliation,
            (
              SELECT COALESCE(
                JSON_AGG(TO_JSON(x) ORDER BY x.month),
                '[]'::json
              )
              FROM (
                WITH months AS (
                SELECT GENERATE_SERIES(
                ${monthStart}
                - INTERVAL '5 months',
                ${monthStart},
                INTERVAL '1 month'
                )::date AS month_date
                ),
                issue_counts AS (
                SELECT
                DATE_TRUNC(
                'month',
                issued_on
                )::date AS month_date,
                COUNT(*)::integer AS issued
                FROM school_erp.library_book_issues
                WHERE ${eligibleIssueSql("library_book_issues")}
                AND school_id = ${schoolId}::uuid
                AND issued_on >=
                ${monthStart}
                - INTERVAL '5 months'
                AND issued_on < ${monthEnd}
                GROUP BY 1
                ),
                return_counts AS (
                SELECT
                DATE_TRUNC(
                'month',
                returned_on
                )::date AS month_date,
                COUNT(*)::integer AS returned
                FROM school_erp.library_book_issues
                WHERE ${eligibleIssueSql("library_book_issues")}
                AND school_id = ${schoolId}::uuid
                AND returned_on >=
                ${monthStart}
                - INTERVAL '5 months'
                AND returned_on < ${monthEnd}
                GROUP BY 1
                )
                SELECT
                TO_CHAR(
                m.month_date,
                'YYYY-MM'
                ) AS month,
                COALESCE(i.issued, 0)
                AS issued,
                COALESCE(r.returned, 0)
                AS returned
                FROM months m
                LEFT JOIN issue_counts i
                ON i.month_date = m.month_date
                LEFT JOIN return_counts r
                ON r.month_date = m.month_date
                ORDER BY m.month_date

              ) x
            ) AS monthly_circulation,
            (
              SELECT COALESCE(
                JSON_AGG(TO_JSON(x) ORDER BY x.month),
                '[]'::json
              )
              FROM (
                WITH months AS (
                SELECT GENERATE_SERIES(
                ${monthStart}
                - INTERVAL '5 months',
                ${monthStart},
                INTERVAL '1 month'
                )::date AS month_date
                ),
                collections AS (
                SELECT
                DATE_TRUNC(
                'month',
                payment_date
                )::date AS month_date,
                SUM(amount) AS collected
                FROM school_erp.library_fine_payments
                WHERE ${eligiblePaymentSql("library_fine_payments")}
                AND school_id = ${schoolId}::uuid
                AND payment_date >=
                ${monthStart}
                - INTERVAL '5 months'
                AND payment_date < ${monthEnd}
                GROUP BY 1
                )
                SELECT
                TO_CHAR(
                m.month_date,
                'YYYY-MM'
                ) AS month,
                COALESCE(
                c.collected,
                0
                )::text AS collected
                FROM months m
                LEFT JOIN collections c
                ON c.month_date = m.month_date
                ORDER BY m.month_date

              ) x
            ) AS monthly_fine_collections,
            (
              SELECT COALESCE(
                JSON_AGG(TO_JSON(x) ORDER BY x.total_copies DESC, x.category_name),
                '[]'::json
              )
              FROM (
                SELECT
                cat.id AS category_id,
                COALESCE(
                cat.name,
                'Uncategorized'
                ) AS category_name,
                COUNT(DISTINCT b.id)::integer
                AS total_books,
                COUNT(c.id)::integer
                AS total_copies
                FROM school_erp.library_books b
                LEFT JOIN
                school_erp.library_categories cat
                ON cat.school_id = b.school_id
                AND cat.id = b.category_id
                LEFT JOIN
                school_erp.library_book_copies c
                ON c.school_id = b.school_id
                AND c.book_id = b.id
                WHERE b.school_id = ${schoolId}::uuid
                GROUP BY cat.id, cat.name
                ORDER BY total_copies DESC, category_name

              ) x
            ) AS category_distribution,
            (
              SELECT COALESCE(
                JSON_AGG(TO_JSON(x) ORDER BY x.issue_count DESC, x.book_id),
                '[]'::json
              )
              FROM (
                SELECT
                b.id AS book_id,
                b.title,
                b.accession_code,
                COUNT(i.id)::integer
                AS issue_count
                FROM school_erp.library_book_issues i
                JOIN school_erp.library_book_copies c
                ON c.school_id = i.school_id
                AND c.id = i.copy_id
                JOIN school_erp.library_books b
                ON b.school_id = c.school_id
                AND b.id = c.book_id
                WHERE ${eligibleIssueSql("i")}
                AND i.school_id = ${schoolId}::uuid
                AND i.issued_on >= ${monthStart}
                AND i.issued_on < ${monthEnd}
                GROUP BY b.id, b.title, b.accession_code
                ORDER BY issue_count DESC, b.id
                LIMIT 10

              ) x
            ) AS most_borrowed_books
            FROM (
              SELECT
              ${schoolToday}::text AS today,
              DATE_TRUNC(
              'month',
              ${schoolToday}
              )::date::text AS current_month

            ) per
          `
        );
      const summary = summaryRows[0]!;

      const period: DashboardPeriod = {
        today: summary.today,
        current_month: summary.current_month,
      };

      const month =
        filters.month ?? period.current_month;

      if (month > period.current_month) {

        throw new StudentError(
          400,
          "Dashboard month cannot be in the future"
        );
      }

      if (!summary.school) {

        throw new StudentError(
          404,
          "School not found"
        );
      }

      const schools = [summary.school];

      const inventory = summary.inventory!;

      const catalogRows = [summary.catalog];

      const membership = summary.membership!;

      const circulation = summary.circulation!;

      const overdue = summary.overdue!;

      const fines = {
        ...summary.fine_summary,
        ...summary.collection_summary,
      };

      const procurement = {
        ...summary.order_summary,
        ...summary.delivery_summary,
      };

      // JSON carries timestamps as text; restore the Date value the
      // separate query used to return so the response is unchanged.
      const stockVerification: DashboardRecord = {
        ...summary.stock_verification,
        latest_approved_at:
          summary.stock_verification?.latest_approved_at == null
            ? null
            : new Date(
                String(summary.stock_verification.latest_approved_at)
              ),
      };

      const circulationChart =
        summary.monthly_circulation;

      const fineCollectionChart =
        summary.monthly_fine_collections;

      const categoryDistribution =
        summary.category_distribution;

      const mostBorrowedBooks =
        summary.most_borrowed_books;

      // ====================================
      // 15. RECENT OVERDUE BOOKS
      // ====================================

      const overdueBooks =
        await tx.$queryRaw(
          Prisma.sql`

            SELECT

              i.id AS issue_id,

              i.member_id,

              m.member_code,

              m.member_type,

              CASE

                WHEN m.member_type = 'student'

                THEN CONCAT_WS(
                  ' ',
                  st.first_name,
                  st.last_name
                )

                ELSE CONCAT_WS(
                  ' ',
                  sf.first_name,
                  sf.last_name
                )

              END AS member_name,

              b.title AS book_title,

              c.barcode,

              i.due_date,

              ${schoolToday} - i.due_date
                AS overdue_days,

              ${lateFineSql(
                Prisma.sql`${schoolToday}`,
                Prisma.sql`i.due_date`,
                Prisma.sql`i.fine_per_day`
              )}::text AS estimated_fine
            FROM school_erp.library_book_issues i
            ${policyJoin(Prisma.sql`i.school_id`)}

            JOIN school_erp.library_members m

              ON m.school_id = i.school_id

              AND m.id = i.member_id

            JOIN school_erp.library_book_copies c

              ON c.school_id = i.school_id

              AND c.id = i.copy_id

            JOIN school_erp.library_books b

              ON b.school_id = c.school_id

              AND b.id = c.book_id

            LEFT JOIN school_erp.students st

              ON st.school_id = m.school_id

              AND st.id = m.student_id

            LEFT JOIN school_erp.staff sf

              ON sf.school_id = m.school_id

              AND sf.id = m.staff_id

            WHERE i.school_id = ${schoolId}::uuid

            AND ${memberVisible}

            AND i.returned_on IS NULL

            AND i.due_date < ${schoolToday}

            ORDER BY overdue_days DESC, i.id

            LIMIT ${filters.recent_limit}

          `
        );

      // ====================================
      // 16. RECENT LIBRARY ACTIVITIES
      // ====================================

      const recentActivities =
        await tx.$queryRaw(
          Prisma.sql`

            WITH activities AS (

              -- Book issued

              SELECT

                i.id AS reference_id,

                'book_issued'::text
                  AS activity_type,

                b.title::text AS title,

                CONCAT(
                  'Issued to ',
                  m.member_code
                ) AS description,

                i.issued_on AS activity_date,

                NULL::numeric AS amount,

                NULL::integer AS quantity

              FROM school_erp.library_book_issues i

              JOIN school_erp.library_members m

                ON m.school_id = i.school_id

                AND m.id = i.member_id

              JOIN school_erp.library_book_copies c

                ON c.school_id = i.school_id

                AND c.id = i.copy_id

              JOIN school_erp.library_books b

                ON b.school_id = c.school_id

                AND b.id = c.book_id

              WHERE i.school_id =
                ${schoolId}::uuid

              AND ${memberVisible}


              UNION ALL


              -- Book returned

              SELECT

                i.id AS reference_id,

                'book_returned'::text
                  AS activity_type,

                b.title::text AS title,

                CONCAT(

                  'Closed issue for ',

                  m.member_code,

                  ' - ',

                  COALESCE(
                    i.return_condition,
                    'returned'
                  )

                ) AS description,

                i.returned_on AS activity_date,

                NULL::numeric AS amount,

                NULL::integer AS quantity

              FROM school_erp.library_book_issues i

              JOIN school_erp.library_members m

                ON m.school_id = i.school_id

                AND m.id = i.member_id

              JOIN school_erp.library_book_copies c

                ON c.school_id = i.school_id

                AND c.id = i.copy_id

              JOIN school_erp.library_books b

                ON b.school_id = c.school_id

                AND b.id = c.book_id

              WHERE i.school_id =
                ${schoolId}::uuid

              AND ${memberVisible}

              AND i.returned_on IS NOT NULL


              UNION ALL


              -- Fine payment

              SELECT

                p.id AS reference_id,

                'fine_payment'::text
                  AS activity_type,

                'Library fine payment'::text
                  AS title,

                CONCAT(
                  p.receipt_no,
                  ' - ',
                  p.payment_mode
                ) AS description,

                p.payment_date AS activity_date,

                p.amount::numeric AS amount,

                NULL::integer AS quantity

              FROM
                school_erp.library_fine_payments p

              WHERE p.school_id =
                ${schoolId}::uuid


              UNION ALL


              -- Book delivery

              SELECT

                r.id AS reference_id,

                'book_delivery'::text
                  AS activity_type,

                o.title::text AS title,

                CONCAT(

                  r.received_quantity,

                  ' copies received from ',

                  o.supplier_name

                ) AS description,

                r.received_date AS activity_date,

                (
                  r.received_quantity
                  * r.unit_price
                )::numeric AS amount,

                r.received_quantity AS quantity

              FROM
                school_erp.library_order_receipts r

              JOIN school_erp.library_book_orders o

                ON o.school_id = r.school_id

                AND o.id = r.order_id

              WHERE r.school_id =
                ${schoolId}::uuid


              UNION ALL


              -- Stock verification approval

              SELECT

                v.id AS reference_id,

                'stock_verified'::text
                  AS activity_type,

                b.title::text AS title,

                'Stock verification approved'::text
                  AS description,

                (
                  v.approved_at
                  AT TIME ZONE 'Asia/Kolkata'
                )::date AS activity_date,

                NULL::numeric AS amount,

                v.system_copies AS quantity

              FROM
                school_erp.library_stock_verifications v

              JOIN school_erp.library_books b

                ON b.school_id = v.school_id

                AND b.id = v.book_id

              WHERE v.school_id =
                ${schoolId}::uuid

              AND v.status = 'approved'

              AND v.approved_at IS NOT NULL

            )

            SELECT

              reference_id,

              activity_type,

              title,

              description,

              activity_date,

              amount::text AS amount,

              quantity

            FROM activities

            ORDER BY

              activity_date DESC,

              activity_type,

              reference_id

            LIMIT ${filters.recent_limit}

          `
        );

      // ====================================
      // 17. INVENTORY RECONCILIATION
      // ====================================

      const reconciliation = {
        ...summary.inventory_reconciliation,
        ...summary.fine_reconciliation,
      };

      // ====================================
      // 18. DASHBOARD ALERTS
      // ====================================

      const alerts = {

        overdue_books:
          overdue.overdue_books,

        due_today:
          circulation.due_today,

        lost_copies:
          inventory.lost_copies,

        damaged_copies:
          inventory.damaged_copies,

        pending_purchase_orders:
          procurement.pending_orders,

        pending_stock_approvals:
          stockVerification.pending_approvals,

        outstanding_fines:
          fines.outstanding_amount,

        inventory_status_mismatches:

          Number(
            reconciliation.issued_without_open_issue
            ?? 0
          )

          +

          Number(
            reconciliation.open_issue_status_mismatch
            ?? 0
          ),

        fine_payment_mismatches:
          reconciliation.fine_payment_mismatch_count,
      };

      // ====================================
      // 19. FINAL DASHBOARD RESPONSE
      // ====================================

      return {

        school: schools[0],

        reporting_month: month,

        today: period.today,

        inventory,

        catalog: catalogRows[0],

        membership,

        circulation,

        overdue,

        fines,

        procurement,

        stock_verification:
          stockVerification,

        charts: {

          monthly_circulation:
            circulationChart,

          monthly_fine_collections:
            fineCollectionChart,

          category_distribution:
            categoryDistribution,

          inventory_distribution: [

            {
              status: "available",
              count: inventory.available_copies,
            },

            {
              status: "issued",
              count: inventory.issued_copies,
            },

            {
              status: "damaged",
              count: inventory.damaged_copies,
            },

            {
              status: "lost",
              count: inventory.lost_copies,
            },

            {
              status: "withdrawn",
              count: inventory.withdrawn_copies,
            },
          ],
        },

        most_borrowed_books:
          mostBorrowedBooks,

        overdue_books:
          overdueBooks,

        recent_activities:
          recentActivities,

        reconciliation,

        alerts,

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
