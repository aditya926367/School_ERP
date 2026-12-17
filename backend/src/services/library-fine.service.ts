import { Prisma } from "@prisma/client";

import {
  randomUUID,
  createHash,
} from "node:crypto";

import prisma from "../lib/prisma";

import {
  StudentError,
} from "./student.service";

import {
  requireLibraryAccess,
} from "./library-catalog.service";

import type {
  LibraryActor,
} from "./library-catalog.service";

import {
  requireLibraryMember,
} from "./library-member.service";

import {
  getActorCampusId,
  memberCampusSql,
  requireMemberInCampus,
} from "./library-policy";

import type {
  AssessLibraryPenaltyInput,
  CollectLibraryFineInput,
  WaiveLibraryFineInput,
  LibraryFineQueryInput,
  LibraryFinePaymentQueryInput,
} from "../validations/library/library-fine.validation";

// ==========================================
// TYPES
// ==========================================

interface FineRecord {
  id: string;
  school_id: string;
  issue_id: string;
  amount: Prisma.Decimal;
  paid_amount: Prisma.Decimal;
  waived_amount: Prisma.Decimal;
  status: string;
}

interface PaymentRecord {
  id: string;
  fine_id: string;
  receipt_no: string;
  request_hash: string;
}

const today = Prisma.sql`
  (
    CURRENT_TIMESTAMP
    AT TIME ZONE 'Asia/Kolkata'
  )::date
`;

// ==========================================
// CAMPUS SCOPE (rules in library-policy.ts)
// ==========================================

// SQL condition: the fine row `fineAlias` belongs to a student or teacher
// member visible to a user of `campusId`.
function fineCampusSql(
  fineAlias: string,
  campusId: string | null
): Prisma.Sql {
  // Always applied: hides fines of members who are not students or
  // teachers, and (with a campus) fines of other campuses.

  const f = Prisma.raw(fineAlias);

  return Prisma.sql`EXISTS (
    SELECT 1
    FROM school_erp.library_book_issues ci
    JOIN school_erp.library_members cm
      ON cm.school_id = ci.school_id
      AND cm.id = ci.member_id
    WHERE ci.school_id = ${f}.school_id
    AND ci.id = ${f}.issue_id
    AND ${memberCampusSql("cm", campusId)}
  )`;
}

// Refuses (403) a fine whose member belongs to another campus.
async function requireFineInCampus(
  tx: Prisma.TransactionClient,
  actor: LibraryActor,
  fineId: string
) {

  const rows = await tx.$queryRaw<{ member_id: string }[]>(
    Prisma.sql`
      SELECT i.member_id
      FROM school_erp.library_book_fines f
      JOIN school_erp.library_book_issues i
        ON i.school_id = f.school_id
        AND i.id = f.issue_id
      WHERE f.school_id = ${actor.schoolId}::uuid
      AND f.id = ${fineId}::uuid
    `
  );

  await requireMemberInCampus(tx, actor, rows[0]?.member_id);
}

// ==========================================
// REQUIRE FINE RECORD
// ==========================================

export async function requireLibraryFine(
  tx: Prisma.TransactionClient,
  schoolId: string,
  fineId: string,
  lock = false
) {

  const rows = await tx.$queryRaw<
    FineRecord[]
  >(
    Prisma.sql`

      SELECT *

      FROM school_erp.library_book_fines

      WHERE school_id = ${schoolId}::uuid

      AND id = ${fineId}::uuid

      ${
        lock
          ? Prisma.sql`FOR UPDATE`
          : Prisma.empty
      }

    `
  );

  if (!rows[0]) {

    throw new StudentError(
      404,
      "Library fine not found"
    );
  }

  return rows[0];
}

// ==========================================
// LOCK MEMBER BEFORE FINE
// ==========================================

async function lockFineMember(
  tx: Prisma.TransactionClient,
  schoolId: string,
  fineId: string
) {

  const rows = await tx.$queryRaw<
    {
      member_id: string;
      returned_on: Date | null;
    }[]
  >(
    Prisma.sql`

      SELECT

        i.member_id,

        i.returned_on

      FROM school_erp.library_book_fines f

      JOIN school_erp.library_book_issues i

        ON i.school_id = f.school_id

        AND i.id = f.issue_id

      WHERE f.school_id = ${schoolId}::uuid

      AND f.id = ${fineId}::uuid

    `
  );

  if (!rows[0]) {

    throw new StudentError(
      404,
      "Library fine not found"
    );
  }

  if (!rows[0].returned_on) {

    throw new StudentError(
      409,
      "Close the book issue before settling its fine"
    );
  }

  await requireLibraryMember(
    tx,
    schoolId,
    rows[0].member_id,
    true
  );
}

// ==========================================
// CALCULATE OUTSTANDING BALANCE
// ==========================================

function getBalance(fine: FineRecord) {

  return new Prisma.Decimal(fine.amount)

    .minus(fine.paid_amount)

    .minus(fine.waived_amount);
}

// ==========================================
// GENERATE RECEIPT NUMBER
// ==========================================

function generateReceiptNumber() {

  return `LF-${
    randomUUID()
      .replace(/-/g, "")
      .toUpperCase()
  }`;
}

// ==========================================
// PAYMENT REQUEST HASH
// ==========================================

function createPaymentHash(
  fineId: string,
  data: CollectLibraryFineInput
) {

  const normalized = {

    fine_id: fineId,

    amount: new Prisma.Decimal(
      data.amount
    ).toFixed(2),

    payment_mode: data.payment_mode,

    transaction_reference:
      data.transaction_reference ?? null,

    remarks: data.remarks ?? null,
  };

  return createHash("sha256")

    .update(JSON.stringify(normalized))

    .digest("hex");
}

// ==========================================
// SHARED FINE DETAILS QUERY
// ==========================================

const fineDetailsQuery = Prisma.sql`

  SELECT

    f.id,

    f.school_id,

    f.issue_id,

    f.amount::text AS amount,

    f.paid_amount::text AS paid_amount,

    f.waived_amount::text AS waived_amount,

    (
      f.amount
        - f.paid_amount
        - f.waived_amount
    )::text AS outstanding_amount,

    f.status,
    f.fine_type,
    f.remarks AS fine_remarks,
    f.assessed_by_user_id,
    f.waiver_reason,

    f.waived_at,

    f.waived_by_user_id,

    f.created_at,

    f.updated_at,

    i.member_id,

    i.issued_on,

    i.due_date,

    i.returned_on,

    GREATEST(
      COALESCE(
        i.returned_on,
        ${today}
      ) - i.due_date,
      0
    ) AS overdue_days,

    i.fine_per_day::text AS fine_per_day,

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

    b.id AS book_id,

    b.title AS book_title,

    c.barcode

  FROM school_erp.library_book_fines f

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

  LEFT JOIN school_erp.students st

    ON st.school_id = m.school_id

    AND st.id = m.student_id

  LEFT JOIN school_erp.staff sf

    ON sf.school_id = m.school_id

    AND sf.id = m.staff_id

`;

// ==========================================
// READ FINE DETAILS
// ==========================================

async function readFineDetails(
  tx: Prisma.TransactionClient,
  schoolId: string,
  fineId: string
) {

  const rows = await tx.$queryRaw<
    Record<string, unknown>[]
  >(
    Prisma.sql`

      ${fineDetailsQuery}

      WHERE f.school_id = ${schoolId}::uuid

      AND f.id = ${fineId}::uuid

    `
  );

  if (!rows[0]) {

    throw new StudentError(
      404,
      "Library fine not found"
    );
  }

  return rows[0];
}

// ==========================================
// COMMON PAYMENT QUERY
// ==========================================

const paymentDetailsQuery = Prisma.sql`

  SELECT

    p.id,

    p.school_id,

    p.fine_id,

    p.receipt_no,

    p.payment_date,

    p.amount::text AS amount,

    p.payment_mode,

    p.transaction_reference,

    p.remarks,

    p.created_at,

    p.collected_by_user_id,

    u.full_name AS collected_by_name,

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

    c.barcode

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

  LEFT JOIN school_erp.students st

    ON st.school_id = m.school_id

    AND st.id = m.student_id

  LEFT JOIN school_erp.staff sf

    ON sf.school_id = m.school_id

    AND sf.id = m.staff_id

  LEFT JOIN school_erp.users u

    ON u.school_id = p.school_id

    AND u.id = p.collected_by_user_id

`;

// ==========================================
// READ PAYMENT DETAILS
// ==========================================

async function readPayment(
  tx: Prisma.TransactionClient,
  schoolId: string,
  paymentId: string
) {

  const rows = await tx.$queryRaw<
    Record<string, unknown>[]
  >(
    Prisma.sql`

      ${paymentDetailsQuery}

      WHERE p.school_id = ${schoolId}::uuid

      AND p.id = ${paymentId}::uuid

    `
  );

  if (!rows[0]) {

    throw new StudentError(
      404,
      "Library fine payment not found"
    );
  }

  return rows[0];
}

// ==========================================
// 1. GET ALL LIBRARY FINES
// ==========================================

export async function getLibraryFines(
  actor: LibraryActor,
  filters: LibraryFineQueryInput
) {

  requireLibraryAccess(actor);

  const campusId = await getActorCampusId(prisma, actor);

  const conditions: Prisma.Sql[] = [

    Prisma.sql`
      f.school_id = ${actor.schoolId}::uuid
    `,

    memberCampusSql("m", campusId),
  ];

  if (filters.member_id) {

    conditions.push(
      Prisma.sql`
        i.member_id =
          ${filters.member_id}::uuid
      `
    );
  }

  if (filters.issue_id) {

    conditions.push(
      Prisma.sql`
        f.issue_id =
          ${filters.issue_id}::uuid
      `
    );
  }

  if (filters.fine_type) {
    conditions.push(
      Prisma.sql`f.fine_type = ${filters.fine_type}`
    );
  }

  if (filters.status) {

    conditions.push(
      Prisma.sql`
        f.status = ${filters.status}
      `
    );
  }

  if (filters.outstanding_only) {

    conditions.push(
      Prisma.sql`

        (
          f.amount
            - f.paid_amount
            - f.waived_amount
        ) > 0

      `
    );
  }

  if (filters.search) {

    const search = `%${filters.search}%`;

    conditions.push(
      Prisma.sql`

        (

          m.member_code ILIKE ${search}

          OR b.title ILIKE ${search}

          OR c.barcode ILIKE ${search}

          OR CONCAT_WS(
            ' ',
            st.first_name,
            st.last_name
          ) ILIKE ${search}

          OR CONCAT_WS(
            ' ',
            sf.first_name,
            sf.last_name
          ) ILIKE ${search}

        )

      `
    );
  }

  const where = Prisma.join(
    conditions,
    " AND "
  );

  const baseQuery = Prisma.sql`

    WITH fines AS (

      ${fineDetailsQuery}

      WHERE ${where}
    )

  `;

  const offset =
    (filters.page - 1) * filters.limit;

  return prisma.$transaction(

    async (tx) => {

      const records = await tx.$queryRaw(
        Prisma.sql`

          ${baseQuery}

          SELECT *

          FROM fines

          ORDER BY created_at DESC, id

          LIMIT ${filters.limit}

          OFFSET ${offset}

        `
      );

      const summaries = await tx.$queryRaw<
        {
          total: number;
          total_assessed: string;
          total_paid: string;
          total_waived: string;
          total_outstanding: string;
          outstanding_count: number;
        }[]
      >(
        Prisma.sql`

          ${baseQuery}

          SELECT

            COUNT(*)::integer AS total,

            COALESCE(
              SUM(amount::numeric),
              0
            )::text AS total_assessed,

            COALESCE(
              SUM(paid_amount::numeric),
              0
            )::text AS total_paid,

            COALESCE(
              SUM(waived_amount::numeric),
              0
            )::text AS total_waived,

            COALESCE(
              SUM(outstanding_amount::numeric),
              0
            )::text AS total_outstanding,

            COUNT(*) FILTER (

              WHERE outstanding_amount::numeric > 0

            )::integer AS outstanding_count

          FROM fines

        `
      );

      const summary = summaries[0]!;

      return {

        records,

        summary,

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
// 2. GET FINE DETAILS
// ==========================================

export async function getLibraryFineById(
  actor: LibraryActor,
  fineId: string
) {

  requireLibraryAccess(actor);

  return prisma.$transaction(

    async (tx) => {

      await requireFineInCampus(tx, actor, fineId);


      const fine = await readFineDetails(
        tx,
        actor.schoolId,
        fineId
      );

      const payments = await tx.$queryRaw(
        Prisma.sql`

          ${paymentDetailsQuery}

          WHERE p.school_id = ${actor.schoolId}::uuid

          AND p.fine_id = ${fineId}::uuid

          ORDER BY p.created_at DESC, p.id

        `
      );

      return {

        ...fine,

        payments,
      };
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// 3. COLLECT FINE PAYMENT
// ==========================================

export async function collectLibraryFine(
  actor: LibraryActor,
  fineId: string,
  data: CollectLibraryFineInput
) {

  requireLibraryAccess(actor);

  const requestHash = createPaymentHash(
    fineId,
    data
  );

  return prisma.$transaction(

    async (tx) => {

      await lockFineMember(
        tx,
        actor.schoolId,
        fineId
      );

      await requireFineInCampus(tx, actor, fineId);

      const fine = await requireLibraryFine(
        tx,
        actor.schoolId,
        fineId,
        true
      );

      // Check for a repeated payment request.

      const existing = await tx.$queryRaw<
        PaymentRecord[]
      >(
        Prisma.sql`

          SELECT

            id,

            fine_id,

            receipt_no,

            request_hash

          FROM school_erp.library_fine_payments

          WHERE school_id = ${actor.schoolId}::uuid

          AND idempotency_key =
            ${data.idempotency_key}::uuid

        `
      );

      if (existing[0]) {

        if (
          existing[0].request_hash !== requestHash
        ) {

          throw new StudentError(
            409,
            "Idempotency key already used for another payment"
          );
        }

        return {

          replayed: true,

          payment: await readPayment(
            tx,
            actor.schoolId,
            existing[0].id
          ),

          fine: await readFineDetails(
            tx,
            actor.schoolId,
            fineId
          ),
        };
      }

      if (
        fine.status !== "unpaid" &&
        fine.status !== "partially_paid"
      ) {

        throw new StudentError(
          409,
          "Fine is already settled"
        );
      }

      const outstanding = getBalance(fine);

      const amount = new Prisma.Decimal(
        data.amount
      );

      if (outstanding.lte(0)) {

        throw new StudentError(
          409,
          "No outstanding fine balance"
        );
      }

      if (amount.gt(outstanding)) {

        throw new StudentError(
          400,
          `Payment exceeds outstanding amount: ${outstanding.toFixed(2)}`
        );
      }

      const receiptNo =
        generateReceiptNumber();

      // Store individual payment.

      const payments = await tx.$queryRaw<
        { id: string }[]
      >(
        Prisma.sql`

          INSERT INTO
            school_erp.library_fine_payments (

              school_id,

              fine_id,

              receipt_no,

              payment_date,

              amount,

              payment_mode,

              transaction_reference,

              collected_by_user_id,

              idempotency_key,

              request_hash,

              remarks
            )

          VALUES (

            ${actor.schoolId}::uuid,

            ${fineId}::uuid,

            ${receiptNo},

            ${today},

            ${amount.toFixed(2)}::numeric,

            ${data.payment_mode},

            ${data.transaction_reference ?? null},

            ${actor.userId}::uuid,

            ${data.idempotency_key}::uuid,

            ${requestHash},

            ${data.remarks ?? null}
          )

          ON CONFLICT DO NOTHING

          RETURNING id

        `
      );

      if (!payments[0]) {

        throw new StudentError(
          409,
          "Payment reference or idempotency key already exists. Refresh and retry with the original request."
        );
      }

      const newPaidAmount =
        new Prisma.Decimal(
          fine.paid_amount
        ).plus(amount);

      const newBalance =
        outstanding.minus(amount);

      const status =
        newBalance.eq(0)

          ? "paid"

          : "partially_paid";

      // Update the parent fine record.

      await tx.$executeRaw(
        Prisma.sql`

          UPDATE school_erp.library_book_fines

          SET

            paid_amount =
              ${newPaidAmount.toFixed(2)}::numeric,

            status = ${status},

            updated_at =
              CURRENT_TIMESTAMP

          WHERE school_id = ${actor.schoolId}::uuid

          AND id = ${fineId}::uuid

        `
      );

      return {

        replayed: false,

        payment: await readPayment(
          tx,
          actor.schoolId,
          payments[0].id
        ),

        fine: await readFineDetails(
          tx,
          actor.schoolId,
          fineId
        ),
      };
    },

    {
      isolationLevel: "Serializable",
      timeout: 30000,
    }
  );
}

// ==========================================
// 4. WAIVE OUTSTANDING FINE
// ==========================================

export async function waiveLibraryFine(
  actor: LibraryActor,
  fineId: string,
  data: WaiveLibraryFineInput
) {

  requireLibraryAccess(actor);

  // Only admin can approve waivers.

  if (!actor.roles.includes("admin")) {

    throw new StudentError(
      403,
      "Only admin can approve library fine waivers"
    );
  }

  return prisma.$transaction(

    async (tx) => {

      await lockFineMember(
        tx,
        actor.schoolId,
        fineId
      );

      await requireFineInCampus(tx, actor, fineId);

      const fine = await requireLibraryFine(
        tx,
        actor.schoolId,
        fineId,
        true
      );

      if (
        fine.status !== "unpaid" &&
        fine.status !== "partially_paid"
      ) {

        throw new StudentError(
          409,
          "Fine is already settled"
        );
      }

      const outstanding = getBalance(fine);

      if (outstanding.lte(0)) {

        throw new StudentError(
          409,
          "No outstanding amount to waive"
        );
      }

      await tx.$executeRaw(
        Prisma.sql`

          UPDATE school_erp.library_book_fines

          SET

            waived_amount =
              waived_amount
              + ${outstanding.toFixed(2)}::numeric,

            waived_by_user_id =
              ${actor.userId}::uuid,

            waived_at =
              CURRENT_TIMESTAMP,

            waiver_reason =
              ${data.reason},

            status = 'waived',

            updated_at =
              CURRENT_TIMESTAMP

          WHERE school_id = ${actor.schoolId}::uuid

          AND id = ${fineId}::uuid

        `
      );

      return readFineDetails(
        tx,
        actor.schoolId,
        fineId
      );
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 5. PAYMENT HISTORY
// ==========================================

export async function getLibraryFinePayments(
  actor: LibraryActor,
  filters: LibraryFinePaymentQueryInput
) {

  requireLibraryAccess(actor);

  const campusId = await getActorCampusId(prisma, actor);

  const conditions: Prisma.Sql[] = [

    Prisma.sql`
      p.school_id = ${actor.schoolId}::uuid
    `,

    memberCampusSql("m", campusId),
  ];

  if (filters.fine_id) {

    conditions.push(
      Prisma.sql`
        p.fine_id =
          ${filters.fine_id}::uuid
      `
    );
  }

  if (filters.member_id) {

    conditions.push(
      Prisma.sql`
        i.member_id =
          ${filters.member_id}::uuid
      `
    );
  }

  if (filters.payment_mode) {

    conditions.push(
      Prisma.sql`
        p.payment_mode =
          ${filters.payment_mode}
      `
    );
  }

  if (filters.from_date) {

    conditions.push(
      Prisma.sql`
        p.payment_date >=
          ${filters.from_date}::date
      `
    );
  }

  if (filters.to_date) {

    conditions.push(
      Prisma.sql`
        p.payment_date <=
          ${filters.to_date}::date
      `
    );
  }

  if (filters.search) {

    const search = `%${filters.search}%`;

    conditions.push(
      Prisma.sql`

        (

          p.receipt_no ILIKE ${search}

          OR p.transaction_reference
            ILIKE ${search}

          OR m.member_code ILIKE ${search}

          OR CONCAT_WS(
            ' ',
            st.first_name,
            st.last_name
          ) ILIKE ${search}

          OR CONCAT_WS(
            ' ',
            sf.first_name,
            sf.last_name
          ) ILIKE ${search}

        )

      `
    );
  }

  const where = Prisma.join(
    conditions,
    " AND "
  );

  const baseQuery = Prisma.sql`

    WITH payments AS (

      ${paymentDetailsQuery}

      WHERE ${where}
    )

  `;

  const offset =
    (filters.page - 1) * filters.limit;

  return prisma.$transaction(

    async (tx) => {

      const records = await tx.$queryRaw(
        Prisma.sql`

          ${baseQuery}

          SELECT *

          FROM payments

          ORDER BY

            payment_date DESC,

            created_at DESC,

            id

          LIMIT ${filters.limit}

          OFFSET ${offset}

        `
      );

      const summaries = await tx.$queryRaw<
        {
          total: number;
          total_collected: string;
        }[]
      >(
        Prisma.sql`

          ${baseQuery}

          SELECT

            COUNT(*)::integer AS total,

            COALESCE(
              SUM(amount::numeric),
              0
            )::text AS total_collected

          FROM payments

        `
      );

      const summary = summaries[0]!;

      return {

        records,

        summary,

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
// 6. GET FINE PAYMENT RECEIPT
// ==========================================

export async function getLibraryFineReceipt(
  actor: LibraryActor,
  paymentId: string
) {

  requireLibraryAccess(actor);

  return prisma.$transaction(

    async (tx) => {

      const payment = await readPayment(
        tx,
        actor.schoolId,
        paymentId
      );

      await requireFineInCampus(tx, actor, String(payment.fine_id));

      const schools = await tx.$queryRaw<
        Record<string, unknown>[]
      >(
        Prisma.sql`

          SELECT

            id,

            name,

            school_code,

            logo_url,

            currency

          FROM school_erp.schools

          WHERE id = ${actor.schoolId}::uuid

        `
      );

      const fineId = String(
        payment.fine_id
      );

      const fine = await readFineDetails(
        tx,
        actor.schoolId,
        fineId
      );

      return {

        receipt_type: "library_fine",

        school: schools[0] ?? null,

        payment,

        current_fine_balance: {

          amount: fine.amount,

          paid_amount: fine.paid_amount,

          waived_amount: fine.waived_amount,

          outstanding_amount:
            fine.outstanding_amount,

          status: fine.status,
        },
      };
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// 7. GET FINE SUMMARY
// ==========================================

export async function getLibraryFineSummary(
  actor: LibraryActor
) {

  requireLibraryAccess(actor);

  const campusId = await getActorCampusId(prisma, actor);

  return prisma.$transaction(

    async (tx) => {

      const summaries = await tx.$queryRaw<
        Record<string, unknown>[]
      >(
        Prisma.sql`

          SELECT

            COUNT(*)::integer
              AS total_fines,

            COUNT(*) FILTER (
              WHERE status = 'unpaid'
            )::integer AS unpaid_count,

            COUNT(*) FILTER (
              WHERE status = 'partially_paid'
            )::integer AS partially_paid_count,

            COUNT(*) FILTER (
              WHERE status = 'paid'
            )::integer AS paid_count,

            COUNT(*) FILTER (
              WHERE status = 'waived'
            )::integer AS waived_count,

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

            )::text AS total_outstanding

          FROM school_erp.library_book_fines sf

          WHERE school_id = ${actor.schoolId}::uuid

          AND ${fineCampusSql("sf", campusId)}
        `
      );

      const collections = await tx.$queryRaw<
        Record<string, unknown>[]
      >(
        Prisma.sql`

          SELECT

            COALESCE(

              SUM(amount) FILTER (

                WHERE payment_date = ${today}
              ),

              0

            )::text AS today_collection,

            COALESCE(

              SUM(amount) FILTER (

                WHERE DATE_TRUNC(
                  'month',
                  payment_date
                ) = DATE_TRUNC(
                  'month',
                  ${today}
                )
              ),

              0

            )::text AS month_collection,

            COALESCE(
              SUM(amount),
              0
            )::text AS recorded_collections

          FROM school_erp.library_fine_payments sp

          WHERE school_id = ${actor.schoolId}::uuid

          AND EXISTS (
            SELECT 1
            FROM school_erp.library_book_fines pf
            WHERE pf.school_id = sp.school_id
            AND pf.id = sp.fine_id
            AND ${fineCampusSql("pf", campusId)}
          )
        `
      );

      return {

        ...summaries[0],

        collections: collections[0],
      };
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}


// ==========================================
// ASSESS DAMAGE / LOSS CHARGE
// ==========================================
// For a book returned "damaged" (damage charge) or "lost" (loss /
// replacement charge). Kept separate from the automatic overdue fine on
// the same issue; it is paid or waived like any other fine. One charge of
// each type per issue (unique index), so a repeated request is refused.
// Library staff (admin, librarian) only; same campus rules as fines.

export async function assessLibraryPenalty(
  actor: LibraryActor,
  data: AssessLibraryPenaltyInput
) {

  requireLibraryAccess(actor);

  return prisma.$transaction(

    async (tx) => {

      const issues = await tx.$queryRaw<
        {
          id: string;
          member_id: string;
          returned_on: Date | null;
          return_condition: string | null;
        }[]
      >(
        Prisma.sql`
          SELECT id, member_id, returned_on, return_condition
          FROM school_erp.library_book_issues
          WHERE school_id = ${actor.schoolId}::uuid
          AND id = ${data.issue_id}::uuid
          FOR UPDATE
        `
      );

      const issue = issues[0];

      if (!issue) {
        throw new StudentError(
          404,
          "Book issue not found"
        );
      }

      // Students and teachers only; the member's campus.
      await requireMemberInCampus(
        tx,
        actor,
        issue.member_id
      );

      if (!issue.returned_on) {
        throw new StudentError(
          409,
          "Return the book as Damaged or Lost before adding a charge"
        );
      }

      const fineType =
        issue.return_condition === "damaged"
          ? "damage"
          : issue.return_condition === "lost"
            ? "loss"
            : null;

      if (!fineType) {
        throw new StudentError(
          409,
          "A damage or loss charge needs a book returned as Damaged or Lost"
        );
      }

      const inserted = await tx.$queryRaw<{ id: string }[]>(
        Prisma.sql`
          INSERT INTO school_erp.library_book_fines (
            school_id,
            issue_id,
            amount,
            paid_amount,
            status,
            fine_type,
            remarks,
            assessed_by_user_id
          )
          VALUES (
            ${actor.schoolId}::uuid,
            ${issue.id}::uuid,
            ${data.amount}::numeric,
            0,
            'unpaid',
            ${fineType},
            ${data.remarks},
            ${actor.userId}::uuid
          )
          ON CONFLICT (
            school_id,
            issue_id,
            fine_type
          )
          DO NOTHING
          RETURNING id
        `
      );

      if (!inserted[0]) {
        throw new StudentError(
          409,
          fineType === "damage"
            ? "A damage charge already exists for this issue"
            : "A loss charge already exists for this issue"
        );
      }

      return readFineDetails(
        tx,
        actor.schoolId,
        inserted[0].id
      );
    },

    {
      isolationLevel: "Serializable",
    }
  );
}
