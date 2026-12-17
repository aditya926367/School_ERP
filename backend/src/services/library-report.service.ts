import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";

import {
  getActorCampusId,
  lateFineSql,
  eligibleFineSql,
  eligibleIssueSql,
  eligiblePaymentSql,
  memberCampusSql,
  policyJoin,
} from "./library-policy";

import {
  requireLibraryAccess,
} from "./library-catalog.service";

import type {
  LibraryActor,
} from "./library-catalog.service";

import type {
  InventoryReportQuery,
  OverdueReportQuery,
  MemberReportQuery,
  StockReportQuery,
  CirculationReportQuery,
  FineCollectionReportQuery,
  ProcurementReportQuery,
  LostDamagedReportQuery,
} from "../validations/library/library-report.validation";

// Date range used by the summary sections of a report.
type DateRange = {
  from_date?: string | undefined;
  to_date?: string | undefined;
};

// ==========================================
// COMMON HELPERS
// ==========================================

const today = Prisma.sql`
  (
    CURRENT_TIMESTAMP
    AT TIME ZONE 'Asia/Kolkata'
  )::date
`;

function dateConditions(
  column: Prisma.Sql,
  filters: DateRange
) {

  const conditions: Prisma.Sql[] = [];

  if (filters.from_date) {

    conditions.push(
      Prisma.sql`
        AND ${column} >=
          ${filters.from_date}::date
      `
    );
  }

  if (filters.to_date) {

    conditions.push(
      Prisma.sql`
        AND ${column} <=
          ${filters.to_date}::date
      `
    );
  }

  // Prisma.join throws on an empty list. Reports opened without a date
  // range (the default) used to fail here with HTTP 500.
  return conditions.length > 0
    ? Prisma.join(conditions, " ")
    : Prisma.empty;
}

// ILIKE pattern that matches the search text literally (% _ \ escaped).
function likePattern(value: string) {
  return `%${value.replace(/[\\%_]/g, "\\$&")}%`;
}

// Member name / code columns, shared by every report that lists members.
// Needs aliases m (library_members), st (students), sf (staff).
const memberNameSql = Prisma.sql`
  CASE
    WHEN m.member_type = 'student'
    THEN CONCAT_WS(' ', st.first_name, st.last_name)
    ELSE CONCAT_WS(' ', sf.first_name, sf.last_name)
  END
`;

const memberPersonJoins = Prisma.sql`
  LEFT JOIN school_erp.students st
    ON st.school_id = m.school_id
    AND st.id = m.student_id
  LEFT JOIN school_erp.staff sf
    ON sf.school_id = m.school_id
    AND sf.id = m.staff_id
`;

function pagination(
  page: number,
  limit: number,
  total: number
) {

  return {

    page,

    limit,

    total,

    totalPages: Math.ceil(total / limit),
  };
}

// ==========================================
// 1. INVENTORY REPORT
// ==========================================

export async function getInventoryReport(
  actor: LibraryActor,
  filters: InventoryReportQuery
) {

  requireLibraryAccess(actor);

  const conditions: Prisma.Sql[] = [

    Prisma.sql`
      b.school_id = ${actor.schoolId}::uuid
    `,
  ];

  if (filters.category_id) {

    conditions.push(
      Prisma.sql`
        b.category_id =
          ${filters.category_id}::uuid
      `
    );
  }

  if (filters.search) {

    const search = `%${filters.search}%`;

    conditions.push(
      Prisma.sql`

        (
          b.title ILIKE ${search}

          OR b.isbn ILIKE ${search}

          OR b.accession_code ILIKE ${search}
        )

      `
    );
  }

  const where = Prisma.join(
    conditions,
    " AND "
  );

  const baseQuery = Prisma.sql`

    WITH inventory AS (

      SELECT

        b.id AS book_id,

        b.title,

        b.accession_code,

        b.isbn,

        b.status AS book_status,

        b.shelf_location,

        cat.name AS category_name,

        COUNT(c.id)::integer
          AS total_copies,

        COUNT(c.id) FILTER (
          WHERE c.copy_status = 'available'
        )::integer AS available_copies,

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

        COUNT(c.id) FILTER (

          WHERE c.copy_status = 'available'

          AND b.status = 'active'

        )::integer AS borrowable_copies,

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

      FROM school_erp.library_books b

      LEFT JOIN school_erp.library_categories cat

        ON cat.school_id = b.school_id

        AND cat.id = b.category_id

      LEFT JOIN school_erp.library_book_copies c

        ON c.school_id = b.school_id

        AND c.book_id = b.id

      WHERE ${where}

      GROUP BY b.id, cat.name
    )

  `;

  return prisma.$transaction(

    async (tx) => {

      const records = await tx.$queryRaw(
        Prisma.sql`

          ${baseQuery}

          SELECT *

          FROM inventory

          ORDER BY title, book_id

          LIMIT ${filters.limit}

          OFFSET ${
            (filters.page - 1) * filters.limit
          }

        `
      );

      const summaries = await tx.$queryRaw<
        (Record<string, unknown> & {
          total_books: number;
        })[]
      >(
        Prisma.sql`

          ${baseQuery}

          SELECT

            COUNT(*)::integer AS total_books,

            COALESCE(
              SUM(total_copies), 0
            )::integer AS total_copies,

            COALESCE(
              SUM(available_copies), 0
            )::integer AS available_copies,

            COALESCE(
              SUM(issued_copies), 0
            )::integer AS issued_copies,

            COALESCE(
              SUM(damaged_copies), 0
            )::integer AS damaged_copies,

            COALESCE(
              SUM(lost_copies), 0
            )::integer AS lost_copies,

            COALESCE(
              SUM(withdrawn_copies), 0
            )::integer AS withdrawn_copies,

            COALESCE(
              SUM(borrowable_copies), 0
            )::integer AS borrowable_copies,

            COALESCE(
              SUM(inventory_purchase_cost::numeric),
              0
            )::text AS inventory_purchase_cost,

            COALESCE(
              SUM(unknown_price_copies), 0
            )::integer AS unknown_price_copies

          FROM inventory

        `
      );

      const summary = summaries[0]!;

      return {

        summary,

        records,

        pagination: pagination(

          filters.page,

          filters.limit,

          summary.total_books
        ),
      };
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// 2. CATEGORY-WISE REPORT
// ==========================================

export async function getCategoryReport(
  actor: LibraryActor
) {

  requireLibraryAccess(actor);

  return prisma.$queryRaw(
    Prisma.sql`

      SELECT

        cat.id AS category_id,

        COALESCE(
          cat.name,
          'Uncategorized'
        ) AS category_name,

        COUNT(DISTINCT b.id)::integer
          AS total_books,

        COUNT(c.id)::integer
          AS total_copies,

        COUNT(c.id) FILTER (

          WHERE c.copy_status = 'available'

        )::integer AS available_copies,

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

        )::integer AS withdrawn_copies

      FROM school_erp.library_books b

      LEFT JOIN school_erp.library_categories cat

        ON cat.school_id = b.school_id

        AND cat.id = b.category_id

      LEFT JOIN school_erp.library_book_copies c

        ON c.school_id = b.school_id

        AND c.book_id = b.id

      WHERE b.school_id = ${actor.schoolId}::uuid

      GROUP BY cat.id, cat.name

      ORDER BY total_books DESC, category_name

    `
  );
}

// ==========================================
// 3. CIRCULATION REPORT
// ==========================================

export async function getCirculationReport(
  actor: LibraryActor,
  filters: CirculationReportQuery
) {

  requireLibraryAccess(actor);

  // The record list shows members: limited to the user's campus.
  const campusId = await getActorCampusId(prisma, actor);

  const listConditions: Prisma.Sql[] = [
    Prisma.sql`i.school_id = ${actor.schoolId}::uuid`,
    memberCampusSql("m", campusId),
  ];

  if (filters.from_date) {
    listConditions.push(Prisma.sql`i.issued_on >= ${filters.from_date}::date`);
  }

  if (filters.to_date) {
    listConditions.push(Prisma.sql`i.issued_on <= ${filters.to_date}::date`);
  }

  if (filters.status === "issued") {
    listConditions.push(Prisma.sql`i.returned_on IS NULL`);
  } else if (filters.status === "returned") {
    listConditions.push(Prisma.sql`i.returned_on IS NOT NULL`);
  } else if (filters.status === "overdue") {
    listConditions.push(Prisma.sql`i.returned_on IS NULL AND i.due_date < ${today}`);
  }

  if (filters.member_type) {
    listConditions.push(Prisma.sql`m.member_type = ${filters.member_type}`);
  }

  if (filters.search) {
    const search = likePattern(filters.search);
    listConditions.push(Prisma.sql`(
      b.title ILIKE ${search}
      OR c.barcode ILIKE ${search}
      OR m.member_code ILIKE ${search}
      OR ${memberNameSql} ILIKE ${search}
    )`);
  }

  const listWhere = Prisma.join(listConditions, " AND ");

  const listFrom = Prisma.sql`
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
    ${memberPersonJoins}
    WHERE ${listWhere}
  `;

  const issuedDates = dateConditions(
    Prisma.sql`i.issued_on`,
    filters
  );

  const returnedDates = dateConditions(
    Prisma.sql`i.returned_on`,
    filters
  );

  const renewedDates = dateConditions(

    Prisma.sql`
      (
        i.last_renewed_at
        AT TIME ZONE 'Asia/Kolkata'
      )::date
    `,

    filters
  );

  return prisma.$transaction(

    async (tx) => {

      // Independent summary queries run as one statement (one round
      // trip) inside the same transaction. Each original query is kept
      // unchanged as a subquery and returned in its original shape.
      const summaryRows = await tx.$queryRaw<{
        issued: unknown[];
        returned: unknown[];
        renewals: unknown[];
        current: unknown[];
        mostBorrowed: unknown[];
        list_total: number;
      }[]>(
        Prisma.sql`
          SELECT
            (
              SELECT COALESCE(
                JSON_AGG(TO_JSON(x)),
                '[]'::json
              )
              FROM (
                SELECT

                COUNT(*)::integer AS total_issued

                FROM school_erp.library_book_issues i

                WHERE ${eligibleIssueSql("i")}
                AND i.school_id = ${actor.schoolId}::uuid

                ${issuedDates}


              ) x
            ) AS "issued",
            (
              SELECT COALESCE(
                JSON_AGG(TO_JSON(x)),
                '[]'::json
              )
              FROM (
                SELECT

                COUNT(*)::integer AS total_returned,

                COUNT(*) FILTER (
                WHERE returned_on <= due_date
                )::integer AS returned_on_time,

                COUNT(*) FILTER (
                WHERE returned_on > due_date
                )::integer AS returned_late,

                COUNT(*) FILTER (
                WHERE return_condition = 'damaged'
                )::integer AS damaged_returns,

                COUNT(*) FILTER (
                WHERE return_condition = 'lost'
                )::integer AS lost_closures

                FROM school_erp.library_book_issues i

                WHERE ${eligibleIssueSql("i")}
                AND i.school_id = ${actor.schoolId}::uuid

                AND i.returned_on IS NOT NULL

                ${returnedDates}


              ) x
            ) AS "returned",
            (
              SELECT COALESCE(
                JSON_AGG(TO_JSON(x)),
                '[]'::json
              )
              FROM (
                SELECT

                COUNT(*)::integer
                AS issues_last_renewed_in_period

                FROM school_erp.library_book_issues i

                WHERE ${eligibleIssueSql("i")}
                AND i.school_id = ${actor.schoolId}::uuid

                AND i.last_renewed_at IS NOT NULL

                ${renewedDates}


              ) x
            ) AS "renewals",
            (
              SELECT COALESCE(
                JSON_AGG(TO_JSON(x)),
                '[]'::json
              )
              FROM (
                SELECT

                COUNT(*) FILTER (

                WHERE returned_on IS NULL

                )::integer AS currently_issued,

                COUNT(*) FILTER (

                WHERE returned_on IS NULL

                AND due_date < ${today}

                )::integer AS currently_overdue,

                COALESCE(
                SUM(renewal_count),
                0
                )::integer AS lifetime_renewal_count

                FROM school_erp.library_book_issues

                WHERE ${eligibleIssueSql("library_book_issues")}
                AND school_id = ${actor.schoolId}::uuid


              ) x
            ) AS "current",
            (
              SELECT COALESCE(
                JSON_AGG(TO_JSON(x) ORDER BY x.issue_count DESC, x.book_id),
                '[]'::json
              )
              FROM (
                SELECT

                b.id AS book_id,

                b.title,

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
                AND i.school_id = ${actor.schoolId}::uuid

                ${issuedDates}

                GROUP BY b.id, b.title

                ORDER BY issue_count DESC, b.id

                LIMIT 10


              ) x
            ) AS "mostBorrowed",
            (
              SELECT COUNT(*)::integer AS total
              ${listFrom}
            ) AS list_total
        `
      );
      const summary = summaryRows[0]!;
      const issued = summary.issued;
      const returned = summary.returned;
      const renewals = summary.renewals;
      const current = summary.current;
      const mostBorrowed = summary.mostBorrowed;
      const listCount = [{ total: summary.list_total }];





      const dailyActivity = await tx.$queryRaw(
        Prisma.sql`

          WITH activity AS (

            SELECT

              i.issued_on AS activity_date,

              1 AS issued,

              0 AS returned

            FROM school_erp.library_book_issues i

            WHERE ${eligibleIssueSql("i")}
            AND i.school_id = ${actor.schoolId}::uuid

            ${issuedDates}

            UNION ALL

            SELECT

              i.returned_on AS activity_date,

              0 AS issued,

              1 AS returned

            FROM school_erp.library_book_issues i

            WHERE ${eligibleIssueSql("i")}
            AND i.school_id = ${actor.schoolId}::uuid

            AND i.returned_on IS NOT NULL

            ${returnedDates}
          )

          SELECT

            activity_date,

            SUM(issued)::integer AS issued,

            SUM(returned)::integer AS returned

          FROM activity

          GROUP BY activity_date

          ORDER BY activity_date

        `
      );

      // One page of issue records for the period
      const records = await tx.$queryRaw(
        Prisma.sql`
          SELECT
            i.id AS issue_id,
            m.member_code,
            m.member_type,
            sf.staff_type,
            ${memberNameSql} AS member_name,
            b.title AS book_title,
            c.barcode,
            i.issued_on,
            i.due_date,
            i.returned_on,
            i.renewal_count,
            i.return_condition,
            CASE
              WHEN i.returned_on IS NOT NULL THEN 'returned'
              WHEN i.due_date < ${today} THEN 'overdue'
              ELSE 'issued'
            END AS issue_status
          ${listFrom}
          ORDER BY i.issued_on DESC, i.created_at DESC, i.id
          LIMIT ${filters.limit}
          OFFSET ${(filters.page - 1) * filters.limit}
        `
      );


      return {

        period: {

          from_date: filters.from_date ?? null,

          to_date: filters.to_date ?? null,
        },

        issued,

        returned,

        renewals,

        current,

        most_borrowed_books: mostBorrowed,

        daily_activity: dailyActivity,

        records,

        pagination: pagination(
          filters.page,
          filters.limit,
          listCount[0]?.total ?? 0
        ),
      };
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// 4. OVERDUE REPORT
// ==========================================

export async function getOverdueReport(
  actor: LibraryActor,
  filters: OverdueReportQuery
) {

  requireLibraryAccess(actor);

  // Lists members: limited to the user's campus (see library-policy.ts).
  const campusId = await getActorCampusId(prisma, actor);

  const conditions: Prisma.Sql[] = [

    Prisma.sql`
      i.school_id = ${actor.schoolId}::uuid
    `,

    memberCampusSql("m", campusId),


    Prisma.sql`
      i.returned_on IS NULL
    `,

    Prisma.sql`
      i.due_date < ${today}
    `,
  ];

  if (filters.member_type) {

    conditions.push(
      Prisma.sql`
        m.member_type = ${filters.member_type}
      `
    );
  }

  if (filters.member_id) {

    conditions.push(
      Prisma.sql`
        m.id = ${filters.member_id}::uuid
      `
    );
  }

  if (filters.search) {
    const search = likePattern(filters.search);
    conditions.push(Prisma.sql`(
      b.title ILIKE ${search}
      OR c.barcode ILIKE ${search}
      OR m.member_code ILIKE ${search}
      OR ${memberNameSql} ILIKE ${search}
    )`);
  }

  const where = Prisma.join(
    conditions,
    " AND "
  );

  const baseQuery = Prisma.sql`

    WITH overdue AS (

      SELECT

        i.id AS issue_id,

        i.member_id,

        m.member_code,

        m.member_type,
            sf.staff_type,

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

        i.issued_on,

        i.due_date,

        ${today} - i.due_date
          AS overdue_days,

        ${lateFineSql(
          Prisma.sql`${today}`,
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

      WHERE ${where}
    )

  `;

  return prisma.$transaction(

    async (tx) => {

      const records = await tx.$queryRaw(
        Prisma.sql`

          ${baseQuery}

          SELECT *

          FROM overdue

          ORDER BY overdue_days DESC, issue_id

          LIMIT ${filters.limit}

          OFFSET ${
            (filters.page - 1) * filters.limit
          }

        `
      );

      const summaries = await tx.$queryRaw<
        {
          total: number;
          affected_members: number;
          total_estimated_fine: string;
        }[]
      >(
        Prisma.sql`

          ${baseQuery}

          SELECT

            COUNT(*)::integer AS total,

            COUNT(DISTINCT member_id)::integer
              AS affected_members,

            COALESCE(

              SUM(estimated_fine::numeric),

              0

            )::text AS total_estimated_fine

          FROM overdue

        `
      );

      const summary = summaries[0]!;

      return {

        records,

        summary,

        pagination: pagination(

          filters.page,

          filters.limit,

          summary.total
        ),
      };
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// 5. LIBRARY MEMBER REPORT
// ==========================================

export async function getMemberReport(
  actor: LibraryActor,
  filters: MemberReportQuery
) {

  requireLibraryAccess(actor);

  // Lists members: limited to the user's campus (see library-policy.ts).
  const campusId = await getActorCampusId(prisma, actor);

  const conditions: Prisma.Sql[] = [

    Prisma.sql`
      m.school_id = ${actor.schoolId}::uuid
    `,

    memberCampusSql("m", campusId),

  ];

  if (filters.member_type) {

    conditions.push(
      Prisma.sql`
        m.member_type = ${filters.member_type}
      `
    );
  }

  if (filters.status) {

    conditions.push(
      Prisma.sql`
        m.status = ${filters.status}
      `
    );
  }

  if (filters.search) {
    const search = likePattern(filters.search);
    conditions.push(Prisma.sql`(
      m.member_code ILIKE ${search}
      OR st.admission_no ILIKE ${search}
      OR sf.staff_code ILIKE ${search}
      OR ${memberNameSql} ILIKE ${search}
    )`);
  }

  const where = Prisma.join(
    conditions,
    " AND "
  );

  const baseQuery = Prisma.sql`

    WITH members AS (

      SELECT

        m.id,

        m.member_code,

        m.member_type,
            sf.staff_type,

        m.status,

        m.joined_on,

        m.borrowing_limit,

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

        sf.staff_type,

        CASE
          WHEN m.member_type = 'student' THEN st.admission_no
          ELSE sf.staff_code
        END AS person_code,

        (
          SELECT COUNT(*)::integer

          FROM school_erp.library_book_issues i

          WHERE i.school_id = m.school_id

          AND i.member_id = m.id

        ) AS lifetime_issues,

        (
          SELECT COUNT(*)::integer

          FROM school_erp.library_book_issues i

          WHERE i.school_id = m.school_id

          AND i.member_id = m.id

          AND i.returned_on IS NULL

        ) AS currently_borrowed,

        (
          SELECT COUNT(*)::integer

          FROM school_erp.library_book_issues i

          WHERE i.school_id = m.school_id

          AND i.member_id = m.id

          AND i.returned_on IS NULL

          AND i.due_date < ${today}

        ) AS overdue_books

      FROM school_erp.library_members m

      LEFT JOIN school_erp.students st

        ON st.school_id = m.school_id

        AND st.id = m.student_id

      LEFT JOIN school_erp.staff sf

        ON sf.school_id = m.school_id

        AND sf.id = m.staff_id

      WHERE ${where}
    )

  `;

  return prisma.$transaction(

    async (tx) => {

      const records = await tx.$queryRaw(
        Prisma.sql`

          ${baseQuery}

          SELECT *

          FROM members

          ORDER BY member_name, id

          LIMIT ${filters.limit}

          OFFSET ${
            (filters.page - 1) * filters.limit
          }

        `
      );

      const summaries = await tx.$queryRaw<
        (Record<string, unknown> & {
          total: number;
        })[]
      >(
        Prisma.sql`

          ${baseQuery}

          SELECT

            COUNT(*)::integer AS total,

            COUNT(*) FILTER (
              WHERE member_type = 'student'
            )::integer AS student_members,

            COUNT(*) FILTER (
              WHERE member_type = 'staff'
            )::integer AS staff_members,

            COUNT(*) FILTER (
              WHERE status = 'active'
            )::integer AS active_members,

            COUNT(*) FILTER (
              WHERE status = 'inactive'
            )::integer AS inactive_members,

            COUNT(*) FILTER (
              WHERE status = 'suspended'
            )::integer AS suspended_members,

            COUNT(*) FILTER (
              WHERE currently_borrowed > 0
            )::integer AS borrowing_members,

            COUNT(*) FILTER (
              WHERE overdue_books > 0
            )::integer AS overdue_members

          FROM members

        `
      );

      const summary = summaries[0]!;

      return {

        records,

        summary,

        pagination: pagination(

          filters.page,

          filters.limit,

          summary.total
        ),
      };
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// 6. FINE COLLECTION REPORT
// ==========================================

export async function getFineCollectionReport(
  actor: LibraryActor,
  filters: FineCollectionReportQuery
) {

  requireLibraryAccess(actor);

  // The payment list shows members: limited to the user's campus.
  const campusId = await getActorCampusId(prisma, actor);

  const listConditions: Prisma.Sql[] = [
    Prisma.sql`p.school_id = ${actor.schoolId}::uuid`,
    memberCampusSql("m", campusId),
  ];

  if (filters.from_date) {
    listConditions.push(Prisma.sql`p.payment_date >= ${filters.from_date}::date`);
  }

  if (filters.to_date) {
    listConditions.push(Prisma.sql`p.payment_date <= ${filters.to_date}::date`);
  }

  if (filters.payment_mode) {
    listConditions.push(Prisma.sql`p.payment_mode = ${filters.payment_mode}`);
  }

  if (filters.search) {
    const search = likePattern(filters.search);
    listConditions.push(Prisma.sql`(
      p.receipt_no ILIKE ${search}
      OR b.title ILIKE ${search}
      OR m.member_code ILIKE ${search}
      OR ${memberNameSql} ILIKE ${search}
    )`);
  }

  const listFrom = Prisma.sql`
    FROM school_erp.library_fine_payments p
    JOIN school_erp.library_book_fines f
      ON f.school_id = p.school_id
      AND f.id = p.fine_id
    JOIN school_erp.library_book_issues i
      ON i.school_id = f.school_id
      AND i.id = f.issue_id
    JOIN school_erp.library_members m
      ON m.school_id = i.school_id
      AND m.id = i.member_id
    JOIN school_erp.library_book_copies c
      ON c.school_id = i.school_id
      AND c.id = i.copy_id
    JOIN school_erp.library_books b
      ON b.school_id = c.school_id
      AND b.id = c.book_id
    ${memberPersonJoins}
    LEFT JOIN school_erp.users u
      ON u.school_id = p.school_id
      AND u.id = p.collected_by_user_id
    WHERE ${Prisma.join(listConditions, " AND ")}
  `;

  const assessedDates = dateConditions(

    Prisma.sql`
      (
        f.created_at
        AT TIME ZONE 'Asia/Kolkata'
      )::date
    `,

    filters
  );

  const waivedDates = dateConditions(

    Prisma.sql`
      (
        f.waived_at
        AT TIME ZONE 'Asia/Kolkata'
      )::date
    `,

    filters
  );

  const paymentDates = dateConditions(
    Prisma.sql`p.payment_date`,
    filters
  );

  return prisma.$transaction(

    async (tx) => {

      // Independent summary queries run as one statement (one round
      // trip) inside the same transaction. Each original query is kept
      // unchanged as a subquery and returned in its original shape.
      const summaryRows = await tx.$queryRaw<{
        assessed: unknown[];
        collected: unknown[];
        waived: unknown[];
        outstanding: unknown[];
        paymentModes: unknown[];
        list_total: number;
      }[]>(
        Prisma.sql`
          SELECT
            (
              SELECT COALESCE(
                JSON_AGG(TO_JSON(x)),
                '[]'::json
              )
              FROM (
                SELECT

                COUNT(*)::integer AS fine_count,

                COALESCE(
                SUM(amount), 0
                )::text AS assessed_amount

                FROM school_erp.library_book_fines f

                WHERE ${eligibleFineSql("f")}
                AND f.school_id = ${actor.schoolId}::uuid

                ${assessedDates}


              ) x
            ) AS "assessed",
            (
              SELECT COALESCE(
                JSON_AGG(TO_JSON(x)),
                '[]'::json
              )
              FROM (
                SELECT

                COUNT(*)::integer AS payment_count,

                COALESCE(
                SUM(amount), 0
                )::text AS collected_amount

                FROM school_erp.library_fine_payments p

                WHERE ${eligiblePaymentSql("p")}
                AND p.school_id = ${actor.schoolId}::uuid

                ${paymentDates}


              ) x
            ) AS "collected",
            (
              SELECT COALESCE(
                JSON_AGG(TO_JSON(x)),
                '[]'::json
              )
              FROM (
                SELECT

                COUNT(*)::integer AS waived_count,

                COALESCE(
                SUM(waived_amount), 0
                )::text AS waived_amount

                FROM school_erp.library_book_fines f

                WHERE ${eligibleFineSql("f")}
                AND f.school_id = ${actor.schoolId}::uuid

                AND f.waived_at IS NOT NULL

                ${waivedDates}


              ) x
            ) AS "waived",
            (
              SELECT COALESCE(
                JSON_AGG(TO_JSON(x)),
                '[]'::json
              )
              FROM (
                SELECT

                COUNT(*) FILTER (

                WHERE amount
                - paid_amount
                - waived_amount > 0

                )::integer AS outstanding_count,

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
                AND school_id = ${actor.schoolId}::uuid


              ) x
            ) AS "outstanding",
            (
              SELECT COALESCE(
                JSON_AGG(TO_JSON(x) ORDER BY x.amount::numeric DESC),
                '[]'::json
              )
              FROM (
                SELECT

                payment_mode,

                COUNT(*)::integer AS payment_count,

                COALESCE(
                SUM(amount), 0
                )::text AS amount

                FROM school_erp.library_fine_payments p

                WHERE ${eligiblePaymentSql("p")}
                AND p.school_id = ${actor.schoolId}::uuid

                ${paymentDates}

                GROUP BY payment_mode

                ORDER BY SUM(amount) DESC


              ) x
            ) AS "paymentModes",
            (
              SELECT COUNT(*)::integer AS total
              ${listFrom}
            ) AS list_total
        `
      );
      const summary = summaryRows[0]!;
      const assessed = summary.assessed;
      const collected = summary.collected;
      const waived = summary.waived;
      const outstanding = summary.outstanding;
      const paymentModes = summary.paymentModes;
      const listCount = [{ total: summary.list_total }];





      // One page of fine payments for the period
      const records = await tx.$queryRaw(
        Prisma.sql`
          SELECT
            p.id AS payment_id,
            p.receipt_no,
            p.payment_date,
            p.amount::text AS amount,
            p.payment_mode,
            p.transaction_reference,
            m.member_code,
            m.member_type,
            sf.staff_type,
            ${memberNameSql} AS member_name,
            b.title AS book_title,
            c.barcode,
            u.full_name AS collected_by
          ${listFrom}
          ORDER BY p.payment_date DESC, p.created_at DESC, p.id
          LIMIT ${filters.limit}
          OFFSET ${(filters.page - 1) * filters.limit}
        `
      );


      const dailyCollections = await tx.$queryRaw(
        Prisma.sql`

          SELECT

            payment_date,

            COUNT(*)::integer AS payment_count,

            SUM(amount)::text AS amount

          FROM school_erp.library_fine_payments p

          WHERE ${eligiblePaymentSql("p")}
            AND p.school_id = ${actor.schoolId}::uuid

          ${paymentDates}

          GROUP BY payment_date

          ORDER BY payment_date

        `
      );

      return {

        period: {

          from_date: filters.from_date ?? null,

          to_date: filters.to_date ?? null,
        },

        records,

        pagination: pagination(
          filters.page,
          filters.limit,
          listCount[0]?.total ?? 0
        ),

        assessed,

        collected,

        waived,

        current_outstanding: outstanding,

        payment_modes: paymentModes,

        daily_collections: dailyCollections,
      };
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// 7. PROCUREMENT REPORT
// ==========================================

export async function getProcurementReport(
  actor: LibraryActor,
  filters: ProcurementReportQuery
) {

  requireLibraryAccess(actor);

  // Book orders are school-wide (no member data), like inventory.
  const listConditions: Prisma.Sql[] = [
    Prisma.sql`o.school_id = ${actor.schoolId}::uuid`,
  ];

  if (filters.from_date) {
    listConditions.push(Prisma.sql`o.order_date >= ${filters.from_date}::date`);
  }

  if (filters.to_date) {
    listConditions.push(Prisma.sql`o.order_date <= ${filters.to_date}::date`);
  }

  if (filters.status) {
    listConditions.push(Prisma.sql`o.status = ${filters.status}`);
  }

  if (filters.search) {
    const search = likePattern(filters.search);
    listConditions.push(Prisma.sql`(
      o.order_code ILIKE ${search}
      OR o.title ILIKE ${search}
      OR o.supplier_name ILIKE ${search}
      OR o.author_name ILIKE ${search}
    )`);
  }

  const listFrom = Prisma.sql`
    FROM school_erp.library_book_orders o
    LEFT JOIN school_erp.library_books b
      ON b.school_id = o.school_id
      AND b.id = o.book_id
    WHERE ${Prisma.join(listConditions, " AND ")}
  `;

  const orderDates = dateConditions(
    Prisma.sql`o.order_date`,
    filters
  );

  const receiptDates = dateConditions(
    Prisma.sql`r.received_date`,
    filters
  );

  return prisma.$transaction(

    async (tx) => {

      // Independent summary queries run as one statement (one round
      // trip) inside the same transaction. Each original query is kept
      // unchanged as a subquery and returned in its original shape.
      const summaryRows = await tx.$queryRaw<{
        orders: unknown[];
        receipts: unknown[];
        pending: unknown[];
        suppliers: unknown[];
        list_total: number;
      }[]>(
        Prisma.sql`
          SELECT
            (
              SELECT COALESCE(
                JSON_AGG(TO_JSON(x)),
                '[]'::json
              )
              FROM (
                SELECT

                COUNT(*)::integer AS total_orders,

                COUNT(*) FILTER (
                WHERE status = 'ordered'
                )::integer AS ordered_count,

                COUNT(*) FILTER (
                WHERE status = 'partially_received'
                )::integer AS partial_count,

                COUNT(*) FILTER (
                WHERE status = 'received'
                )::integer AS received_count,

                COUNT(*) FILTER (
                WHERE status = 'cancelled'
                )::integer AS cancelled_count,

                COALESCE(

                SUM(quantity) FILTER (
                WHERE status <> 'cancelled'
                ),

                0

                )::integer AS ordered_quantity,

                COALESCE(

                SUM(quantity * unit_price) FILTER (
                WHERE status <> 'cancelled'
                ),

                0

                )::text AS total_order_value

                FROM school_erp.library_book_orders o

                WHERE o.school_id = ${actor.schoolId}::uuid

                ${orderDates}


              ) x
            ) AS "orders",
            (
              SELECT COALESCE(
                JSON_AGG(TO_JSON(x)),
                '[]'::json
              )
              FROM (
                SELECT

                COUNT(*)::integer AS delivery_count,

                COALESCE(
                SUM(received_quantity), 0
                )::integer AS received_quantity,

                COALESCE(

                SUM(
                received_quantity * unit_price
                ),

                0

                )::text AS received_value

                FROM school_erp.library_order_receipts r

                WHERE r.school_id = ${actor.schoolId}::uuid

                ${receiptDates}


              ) x
            ) AS "receipts",
            (
              SELECT COALESCE(
                JSON_AGG(TO_JSON(x)),
                '[]'::json
              )
              FROM (
                SELECT

                COUNT(*)::integer AS pending_orders,

                COALESCE(

                SUM(
                quantity - received_quantity
                ),

                0

                )::integer AS pending_quantity,

                COALESCE(

                SUM(
                (quantity - received_quantity)
                * unit_price
                ),

                0

                )::text AS pending_value

                FROM school_erp.library_book_orders

                WHERE school_id = ${actor.schoolId}::uuid

                AND status IN (
                'ordered',
                'partially_received'
                )


              ) x
            ) AS "pending",
            (
              SELECT COALESCE(
                JSON_AGG(TO_JSON(x) ORDER BY x.received_value::numeric DESC),
                '[]'::json
              )
              FROM (
                SELECT

                o.supplier_name,

                COUNT(r.id)::integer AS deliveries,

                SUM(r.received_quantity)::integer
                AS received_quantity,

                SUM(
                r.received_quantity * r.unit_price
                )::text AS received_value

                FROM school_erp.library_order_receipts r

                JOIN school_erp.library_book_orders o

                ON o.school_id = r.school_id

                AND o.id = r.order_id

                WHERE r.school_id = ${actor.schoolId}::uuid

                ${receiptDates}

                GROUP BY o.supplier_name

                ORDER BY SUM(
                r.received_quantity * r.unit_price
                ) DESC


              ) x
            ) AS "suppliers",
            (
              SELECT COUNT(*)::integer AS total
              ${listFrom}
            ) AS list_total
        `
      );
      const summary = summaryRows[0]!;
      const orders = summary.orders;
      const receipts = summary.receipts;
      const pending = summary.pending;
      const suppliers = summary.suppliers;
      const listCount = [{ total: summary.list_total }];




      // One page of orders for the period
      const records = await tx.$queryRaw(
        Prisma.sql`
          SELECT
            o.id AS order_id,
            o.order_code,
            o.title,
            o.author_name,
            o.supplier_name,
            o.quantity,
            o.received_quantity,
            GREATEST(o.quantity - o.received_quantity, 0)::integer
              AS pending_quantity,
            o.unit_price::text AS unit_price,
            (o.quantity * o.unit_price)::text AS order_value,
            o.order_date,
            o.received_date,
            o.status,
            b.accession_code AS book_code
          ${listFrom}
          ORDER BY o.order_date DESC, o.created_at DESC, o.id
          LIMIT ${filters.limit}
          OFFSET ${(filters.page - 1) * filters.limit}
        `
      );


      return {

        records,

        pagination: pagination(
          filters.page,
          filters.limit,
          listCount[0]?.total ?? 0
        ),

        period: {

          from_date: filters.from_date ?? null,

          to_date: filters.to_date ?? null,
        },

        orders,

        receipts,

        current_pending: pending,

        supplier_wise: suppliers,
      };
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// 8. STOCK VERIFICATION REPORT
// ==========================================

export async function getStockVerificationReport(
  actor: LibraryActor,
  filters: StockReportQuery
) {

  requireLibraryAccess(actor);

  const conditions: Prisma.Sql[] = [

    Prisma.sql`
      v.school_id = ${actor.schoolId}::uuid
    `,

    Prisma.sql`
      v.status = 'approved'
    `,

    Prisma.sql`
      v.approved_at IS NOT NULL
    `,
  ];

  if (filters.book_id) {

    conditions.push(
      Prisma.sql`
        v.book_id = ${filters.book_id}::uuid
      `
    );
  }

  const where = Prisma.join(
    conditions,
    " AND "
  );

  const approvalDates = dateConditions(

    Prisma.sql`
      (
        v.approved_at
        AT TIME ZONE 'Asia/Kolkata'
      )::date
    `,

    filters
  );

  const baseQuery = Prisma.sql`

    WITH verifications AS (

      SELECT

        v.id,

        v.verification_code,

        v.book_id,

        b.title AS book_title,

        v.system_copies,

        v.physical_count,

        v.difference,

        v.approved_at,

        v.approved_by_user_id,

        u.full_name AS approved_by_name,

        COUNT(i.id) FILTER (
          WHERE i.observed_status = 'missing'
        )::integer AS missing_copies,

        COUNT(i.id) FILTER (
          WHERE i.observed_status = 'damaged'
        )::integer AS damaged_copies,

        COUNT(i.id) FILTER (

          WHERE i.observed_status =
            'confirmed_lost'

        )::integer AS previously_lost_copies,

        COUNT(i.id) FILTER (

          WHERE i.observed_status =
            'accounted_issued'

        )::integer AS accounted_issued,

        COUNT(i.id) FILTER (

          WHERE i.expected_status = 'lost'

          AND i.observed_status IN (
            'found',
            'damaged'
          )

        )::integer AS recovered_copies

      FROM school_erp.library_stock_verifications v

      JOIN school_erp.library_books b

        ON b.school_id = v.school_id

        AND b.id = v.book_id

      LEFT JOIN
        school_erp.library_stock_verification_items i

        ON i.school_id = v.school_id

        AND i.verification_id = v.id

      LEFT JOIN school_erp.users u

        ON u.school_id = v.school_id

        AND u.id = v.approved_by_user_id

      WHERE ${where}

      ${approvalDates}

      GROUP BY
        v.id,
        b.title,
        u.full_name
    )

  `;

  return prisma.$transaction(

    async (tx) => {

      const records = await tx.$queryRaw(
        Prisma.sql`

          ${baseQuery}

          SELECT *

          FROM verifications

          ORDER BY approved_at DESC, id

          LIMIT ${filters.limit}

          OFFSET ${
            (filters.page - 1) * filters.limit
          }

        `
      );

      const summaries = await tx.$queryRaw<
        (Record<string, unknown> & {
          total: number;
        })[]
      >(
        Prisma.sql`

          ${baseQuery}

          SELECT

            COUNT(*)::integer AS total,

            COALESCE(
              SUM(system_copies), 0
            )::integer AS inspected_copy_events,

            COALESCE(
              SUM(missing_copies), 0
            )::integer AS missing_copy_events,

            COALESCE(
              SUM(damaged_copies), 0
            )::integer AS damaged_copy_events,

            COALESCE(
              SUM(previously_lost_copies), 0
            )::integer AS previously_lost_events,

            COALESCE(
              SUM(recovered_copies), 0
            )::integer AS recovered_copy_events

          FROM verifications

        `
      );

      const summary = summaries[0]!;

      return {

        records,

        summary,

        pagination: pagination(

          filters.page,

          filters.limit,

          summary.total
        ),
      };
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// 9. LOST AND DAMAGED BOOKS REPORT
// ==========================================
// Copies that are not in circulation because they are damaged, lost or
// withdrawn. Inventory is school-wide, so no campus filter applies.
// The latest issue of each copy is shown when the copy was returned
// damaged / closed as lost, so the library can follow up.

export async function getLostDamagedReport(
  actor: LibraryActor,
  filters: LostDamagedReportQuery
) {

  requireLibraryAccess(actor);

  const conditions: Prisma.Sql[] = [
    Prisma.sql`c.school_id = ${actor.schoolId}::uuid`,
    filters.copy_status
      ? Prisma.sql`c.copy_status = ${filters.copy_status}`
      : Prisma.sql`c.copy_status IN ('damaged', 'lost', 'withdrawn')`,
  ];

  if (filters.category_id) {
    conditions.push(Prisma.sql`b.category_id = ${filters.category_id}::uuid`);
  }

  if (filters.search) {
    const search = likePattern(filters.search);
    conditions.push(Prisma.sql`(
      b.title ILIKE ${search}
      OR b.accession_code ILIKE ${search}
      OR c.barcode ILIKE ${search}
    )`);
  }

  const joins = Prisma.sql`
    FROM school_erp.library_book_copies c
    JOIN school_erp.library_books b
      ON b.school_id = c.school_id
      AND b.id = c.book_id
    LEFT JOIN school_erp.library_categories cat
      ON cat.school_id = b.school_id
      AND cat.id = b.category_id
  `;
  const where = Prisma.sql`WHERE ${Prisma.join(conditions, " AND ")}`;

  return prisma.$transaction(

    async (tx) => {

      const records = await tx.$queryRaw(
        Prisma.sql`
          SELECT
            c.id AS copy_id,
            c.barcode,
            c.copy_status,
            c.condition_notes,
            c.purchase_price::text AS purchase_price,
            c.updated_at AS status_changed_at,
            b.id AS book_id,
            b.title AS book_title,
            b.accession_code AS book_code,
            cat.name AS category_name,
            last_issue.returned_on AS last_returned_on,
            last_issue.return_condition AS last_return_condition
          ${joins}
          LEFT JOIN LATERAL (
            SELECT i.returned_on, i.return_condition
            FROM school_erp.library_book_issues i
            WHERE i.school_id = c.school_id
            AND i.copy_id = c.id
            ORDER BY i.issued_on DESC, i.created_at DESC, i.id
            LIMIT 1
          ) last_issue ON TRUE
          ${where}
          ORDER BY c.updated_at DESC, c.id
          LIMIT ${filters.limit}
          OFFSET ${(filters.page - 1) * filters.limit}
        `
      );

      const summaries = await tx.$queryRaw<{
        total: number;
        damaged_copies: number;
        lost_copies: number;
        withdrawn_copies: number;
        affected_value: string;
        unknown_price_copies: number;
      }[]>(
        Prisma.sql`
          SELECT
            COUNT(*)::integer AS total,
            COUNT(*) FILTER (WHERE c.copy_status = 'damaged')::integer
              AS damaged_copies,
            COUNT(*) FILTER (WHERE c.copy_status = 'lost')::integer
              AS lost_copies,
            COUNT(*) FILTER (WHERE c.copy_status = 'withdrawn')::integer
              AS withdrawn_copies,
            COALESCE(SUM(c.purchase_price), 0)::text AS affected_value,
            COUNT(*) FILTER (WHERE c.purchase_price IS NULL)::integer
              AS unknown_price_copies
          ${joins}
          ${where}
        `
      );

      const summary = summaries[0]!;

      return {
        records,
        summary,
        pagination: pagination(filters.page, filters.limit, summary.total),
      };
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}
