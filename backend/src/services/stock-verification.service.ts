import { Prisma } from "@prisma/client";

import { randomUUID } from "node:crypto";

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
  requireBook,
} from "./book.service";

import type {
  CreateStockVerificationInput,
  VerifyStockItemInput,
  StockVerificationDecisionInput,
  StockVerificationQueryInput,
} from "../validations/library/stock-verification.validation";

// ==========================================
// TYPES
// ==========================================

interface VerificationRecord {

  id: string;
  school_id: string;
  book_id: string;
  status: string;
  system_copies: number;
  verification_code: string | null;
}

interface VerificationItem {

  id: string;
  copy_id: string;
  barcode: string;
  expected_status: string;
  observed_status: string;
  expected_updated_at: Date;
  remarks: string | null;
}

interface VerificationSummary {

  total: number;
  pending: number;
  found: number;
  damaged: number;
  missing: number;
  accounted_issued: number;
  confirmed_lost: number;
}

// ==========================================
// ADMIN PERMISSION
// ==========================================

function requireAdmin(actor: LibraryActor) {

  requireLibraryAccess(actor);

  if (!actor.roles.includes("admin")) {

    throw new StudentError(
      403,
      "Only admin can approve or reject stock verification"
    );
  }
}

// ==========================================
// REQUIRE VERIFICATION
// ==========================================

async function requireVerification(
  tx: Prisma.TransactionClient,
  schoolId: string,
  verificationId: string,
  lock = false
) {

  const rows = await tx.$queryRaw<
    VerificationRecord[]
  >(
    Prisma.sql`

      SELECT *

      FROM school_erp.library_stock_verifications

      WHERE school_id = ${schoolId}::uuid

      AND id = ${verificationId}::uuid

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
      "Stock verification not found"
    );
  }

  return rows[0];
}

// ==========================================
// REQUIRE MANAGED VERIFICATION
// ==========================================

function requireManagedVerification(
  verification: VerificationRecord
) {

  if (!verification.verification_code) {

    throw new StudentError(
      409,
      "Historical verification is read-only"
    );
  }
}

// ==========================================
// REQUIRE DRAFT
// ==========================================

function requireDraft(
  verification: VerificationRecord
) {

  requireManagedVerification(verification);

  if (verification.status !== "draft") {

    throw new StudentError(
      409,
      "Only draft verifications can be edited"
    );
  }
}

// ==========================================
// GENERATE VERIFICATION CODE
// ==========================================

function generateVerificationCode() {

  return `SV-${
    randomUUID()
      .replace(/-/g, "")
      .toUpperCase()
  }`;
}

// ==========================================
// GET VERIFICATION SUMMARY
// ==========================================

async function getSummary(
  tx: Prisma.TransactionClient,
  schoolId: string,
  verificationId: string
) {

  const rows = await tx.$queryRaw<
    VerificationSummary[]
  >(
    Prisma.sql`

      SELECT

        COUNT(*)::integer AS total,

        COUNT(*) FILTER (
          WHERE observed_status = 'pending'
        )::integer AS pending,

        COUNT(*) FILTER (
          WHERE observed_status = 'found'
        )::integer AS found,

        COUNT(*) FILTER (
          WHERE observed_status = 'damaged'
        )::integer AS damaged,

        COUNT(*) FILTER (
          WHERE observed_status = 'missing'
        )::integer AS missing,

        COUNT(*) FILTER (
          WHERE observed_status = 'accounted_issued'
        )::integer AS accounted_issued,

        COUNT(*) FILTER (
          WHERE observed_status = 'confirmed_lost'
        )::integer AS confirmed_lost

      FROM
        school_erp.library_stock_verification_items

      WHERE school_id = ${schoolId}::uuid

      AND verification_id =
        ${verificationId}::uuid

    `
  );

  const summary = rows[0]!;

  const physicalCount =
    summary.found + summary.damaged;

  const accountedCount =
    physicalCount + summary.accounted_issued;

  return {

    ...summary,

    physical_count: physicalCount,

    accounted_count: accountedCount,

    discrepancy_count:
      summary.missing +
      summary.confirmed_lost,

    difference:
      accountedCount - summary.total,
  };
}

// ==========================================
// READ VERIFICATION DETAILS
// ==========================================

async function readVerificationDetails(
  tx: Prisma.TransactionClient,
  schoolId: string,
  verificationId: string
) {

  const rows = await tx.$queryRaw<
    Record<string, unknown>[]
  >(
    Prisma.sql`

      SELECT

        v.*,

        b.title AS book_title,

        b.accession_code,

        b.isbn,

        b.shelf_location,

        u.full_name AS created_by_name,

        a.full_name AS approved_by_name

      FROM
        school_erp.library_stock_verifications v

      JOIN school_erp.library_books b

        ON b.school_id = v.school_id

        AND b.id = v.book_id

      LEFT JOIN school_erp.users u

        ON u.school_id = v.school_id

        AND u.id = v.created_by_user_id

      LEFT JOIN school_erp.users a

        ON a.school_id = v.school_id

        AND a.id = v.approved_by_user_id

      WHERE v.school_id = ${schoolId}::uuid

      AND v.id = ${verificationId}::uuid

    `
  );

  if (!rows[0]) {

    throw new StudentError(
      404,
      "Stock verification not found"
    );
  }

  return {

    ...rows[0],

    summary: rows[0].verification_code

      ? await getSummary(
          tx,
          schoolId,
          verificationId
        )

      : null,
  };
}

// ==========================================
// CHECK INVENTORY SNAPSHOT
// ==========================================

async function ensureSnapshotUnchanged(
  tx: Prisma.TransactionClient,
  schoolId: string,
  verification: VerificationRecord
) {

  const changes = await tx.$queryRaw<
    { changed: number }[]
  >(
    Prisma.sql`

      WITH current_copies AS (

        SELECT

          c.id,

          c.copy_status,

          c.updated_at,

          EXISTS (

            SELECT 1

            FROM school_erp.library_book_issues i

            WHERE i.school_id = c.school_id

            AND i.copy_id = c.id

            AND i.returned_on IS NULL

          ) AS has_open_issue

        FROM school_erp.library_book_copies c

        WHERE c.school_id = ${schoolId}::uuid

        AND c.book_id =
          ${verification.book_id}::uuid

        AND c.copy_status <> 'withdrawn'
      ),

      snapshot AS (

        SELECT

          copy_id,

          expected_status,

          expected_updated_at

        FROM
          school_erp.library_stock_verification_items

        WHERE school_id = ${schoolId}::uuid

        AND verification_id =
          ${verification.id}::uuid
      )

      SELECT COUNT(*)::integer AS changed

      FROM snapshot s

      FULL OUTER JOIN current_copies c

        ON c.id = s.copy_id

      WHERE

        s.copy_id IS NULL

        OR c.id IS NULL

        OR c.copy_status
          IS DISTINCT FROM s.expected_status

        OR c.updated_at
          IS DISTINCT FROM s.expected_updated_at

        OR (
          c.copy_status = 'issued'
        ) IS DISTINCT FROM c.has_open_issue

    `
  );

  if ((changes[0]?.changed ?? 0) > 0) {

    throw new StudentError(

      409,

      "Inventory changed or contains inconsistent issues. Cancel this verification and start a new one."
    );
  }
}

// ==========================================
// 1. START STOCK VERIFICATION
// ==========================================

export async function createStockVerification(
  actor: LibraryActor,
  data: CreateStockVerificationInput
) {

  requireLibraryAccess(actor);

  return prisma.$transaction(

    async (tx) => {

      await requireBook(
        tx,
        actor.schoolId,
        data.book_id,
        true
      );

      const counts = await tx.$queryRaw<
        { total: number }[]
      >(
        Prisma.sql`

          SELECT COUNT(*)::integer AS total

          FROM school_erp.library_book_copies

          WHERE school_id = ${actor.schoolId}::uuid

          AND book_id = ${data.book_id}::uuid

          AND copy_status <> 'withdrawn'

        `
      );

      const total = counts[0]?.total ?? 0;

      if (!total) {

        throw new StudentError(
          400,
          "No physical copies available for verification"
        );
      }

      const rows = await tx.$queryRaw<
        { id: string }[]
      >(
        Prisma.sql`

          INSERT INTO
            school_erp.library_stock_verifications (

              school_id,

              book_id,

              verification_code,

              system_copies,

              physical_count,

              difference,

              status,

              remarks,

              created_by_user_id
            )

          VALUES (

            ${actor.schoolId}::uuid,

            ${data.book_id}::uuid,

            ${generateVerificationCode()},

            ${total},

            NULL,

            0,

            'draft',

            ${data.remarks ?? null},

            ${actor.userId}::uuid
          )

          ON CONFLICT DO NOTHING

          RETURNING id

        `
      );

      if (!rows[0]) {

        throw new StudentError(
          409,
          "An open verification already exists for this book"
        );
      }

      const verificationId = rows[0].id;

      // Snapshot current physical inventory.

      const inserted = await tx.$executeRaw(
        Prisma.sql`

          INSERT INTO
            school_erp.library_stock_verification_items (

              school_id,

              verification_id,

              copy_id,

              barcode,

              expected_status,

              expected_updated_at,

              observed_status
            )

          SELECT

            c.school_id,

            ${verificationId}::uuid,

            c.id,

            c.barcode,

            c.copy_status,

            c.updated_at,

            'pending'

          FROM school_erp.library_book_copies c

          WHERE c.school_id = ${actor.schoolId}::uuid

          AND c.book_id = ${data.book_id}::uuid

          AND c.copy_status <> 'withdrawn'

        `
      );

      if (inserted !== total) {

        throw new StudentError(
          409,
          "Inventory snapshot changed"
        );
      }

      const verification =
        await requireVerification(
          tx,
          actor.schoolId,
          verificationId
        );

      await ensureSnapshotUnchanged(
        tx,
        actor.schoolId,
        verification
      );

      return readVerificationDetails(
        tx,
        actor.schoolId,
        verificationId
      );
    },

    {
      isolationLevel: "Serializable",
      timeout: 60000,
    }
  );
}

// ==========================================
// 2. VERIFY COPY BY BARCODE
// ==========================================

export async function verifyStockItem(
  actor: LibraryActor,
  verificationId: string,
  data: VerifyStockItemInput
) {

  requireLibraryAccess(actor);

  return prisma.$transaction(

    async (tx) => {

      const verification =
        await requireVerification(
          tx,
          actor.schoolId,
          verificationId,
          true
        );

      requireDraft(verification);

      const rows = await tx.$queryRaw<
        VerificationItem[]
      >(
        Prisma.sql`

          SELECT *

          FROM
            school_erp.library_stock_verification_items

          WHERE school_id = ${actor.schoolId}::uuid

          AND verification_id =
            ${verificationId}::uuid

          AND LOWER(barcode) =
            LOWER(${data.barcode})

          ORDER BY barcode, id

          FOR UPDATE

        `
      );

      // Exact match first; a case-insensitive match only when it is the
      // only one (same rule as the copy-code lookup in book-issue.service.ts).
      const exact = rows.filter((r) => r.barcode === data.barcode);

      const item = exact.length === 1
        ? exact[0]
        : rows.length === 1
          ? rows[0]
          : undefined;

      if (!item && rows.length > 1) {

        throw new StudentError(
          409,
          "More than one copy matches this copy code with different letter case. Type the copy code exactly."
        );
      }

      if (!item) {

        throw new StudentError(
          404,
          "Copy code does not belong to this verification"
        );
      }

      // Issued copies must use the return workflow.

      if (
        item.expected_status === "issued" &&

        ![
          "pending",
          "accounted_issued",
        ].includes(data.observed_status)
      ) {

        throw new StudentError(
          409,
          "Issued copies must be accounted for or returned through circulation"
        );
      }

      if (
        item.expected_status !== "issued" &&

        data.observed_status === "accounted_issued"
      ) {

        throw new StudentError(
          400,
          "This copy was not issued in the inventory snapshot"
        );
      }

      if (
        data.observed_status === "confirmed_lost" &&

        item.expected_status !== "lost"
      ) {

        throw new StudentError(
          400,
          "Use missing status for newly missing copies"
        );
      }

      const updated = await tx.$queryRaw(
        Prisma.sql`

          UPDATE
            school_erp.library_stock_verification_items

          SET

            observed_status =
              ${data.observed_status},

            remarks =
              ${data.remarks ?? null},

            checked_by_user_id =

              CASE

                WHEN ${data.observed_status} = 'pending'

                THEN NULL

                ELSE ${actor.userId}::uuid

              END,

            checked_at =

              CASE

                WHEN ${data.observed_status} = 'pending'

                THEN NULL

                ELSE CURRENT_TIMESTAMP

              END,

            updated_at = CURRENT_TIMESTAMP

          WHERE school_id = ${actor.schoolId}::uuid

          AND id = ${item.id}::uuid

          RETURNING *

        `
      );

      const summary = await getSummary(
        tx,
        actor.schoolId,
        verificationId
      );

      await tx.$executeRaw(
        Prisma.sql`

          UPDATE
            school_erp.library_stock_verifications

          SET

            physical_count =
              ${summary.physical_count},

            difference =
              ${summary.difference},

            updated_at = CURRENT_TIMESTAMP

          WHERE school_id = ${actor.schoolId}::uuid

          AND id = ${verificationId}::uuid

        `
      );

      // One row per copy: scanning a copy again only replaces its status,
      // so it is never counted twice. Tell the user it was done before.
      return {

        item: updated,

        summary,

        already_verified: item.observed_status !== "pending",

        previous_status: item.observed_status,
      };
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 3. GET VERIFICATION LIST
// ==========================================

export async function getStockVerifications(
  actor: LibraryActor,
  filters: StockVerificationQueryInput
) {

  requireLibraryAccess(actor);

  const conditions: Prisma.Sql[] = [

    Prisma.sql`
      v.school_id = ${actor.schoolId}::uuid
    `,
  ];

  if (filters.book_id) {

    conditions.push(
      Prisma.sql`
        v.book_id = ${filters.book_id}::uuid
      `
    );
  }

  if (filters.status) {

    conditions.push(
      Prisma.sql`
        v.status = ${filters.status}
      `
    );
  }

  if (filters.search) {

    const search = `%${filters.search}%`;

    conditions.push(
      Prisma.sql`

        (

          v.verification_code ILIKE ${search}

          OR b.title ILIKE ${search}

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

    FROM
      school_erp.library_stock_verifications v

    JOIN school_erp.library_books b

      ON b.school_id = v.school_id

      AND b.id = v.book_id

    WHERE ${where}

  `;

  const offset =
    (filters.page - 1) * filters.limit;

  return prisma.$transaction(

    async (tx) => {

      const records = await tx.$queryRaw(
        Prisma.sql`

          SELECT

            v.*,

            b.title AS book_title,

            b.accession_code,

            b.shelf_location

          ${baseQuery}

          ORDER BY v.created_at DESC, v.id

          LIMIT ${filters.limit}

          OFFSET ${offset}

        `
      );

      const summaries = await tx.$queryRaw<
        {
          total: number;
          draft_count: number;
          submitted_count: number;
          approved_count: number;
          cancelled_count: number;
        }[]
      >(
        Prisma.sql`

          SELECT

            COUNT(*)::integer AS total,

            COUNT(*) FILTER (
              WHERE v.status = 'draft'
            )::integer AS draft_count,

            COUNT(*) FILTER (
              WHERE v.status = 'submitted'
            )::integer AS submitted_count,

            COUNT(*) FILTER (
              WHERE v.status = 'approved'
            )::integer AS approved_count,

            COUNT(*) FILTER (
              WHERE v.status = 'cancelled'
            )::integer AS cancelled_count

          ${baseQuery}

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
// 4. GET VERIFICATION DETAILS
// ==========================================

export async function getStockVerificationById(
  actor: LibraryActor,
  verificationId: string
) {

  requireLibraryAccess(actor);

  return prisma.$transaction(

    async (tx) => {

      return readVerificationDetails(
        tx,
        actor.schoolId,
        verificationId
      );
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// 5. GET VERIFICATION ITEMS
// ==========================================

export async function getStockVerificationItems(
  actor: LibraryActor,
  verificationId: string
) {

  requireLibraryAccess(actor);

  return prisma.$transaction(

    async (tx) => {

      await requireVerification(
        tx,
        actor.schoolId,
        verificationId
      );

      const items = await tx.$queryRaw(
        Prisma.sql`

          SELECT

            i.*,

            u.full_name AS checked_by_name

          FROM
            school_erp.library_stock_verification_items i

          LEFT JOIN school_erp.users u

            ON u.school_id = i.school_id

            AND u.id = i.checked_by_user_id

          WHERE i.school_id = ${actor.schoolId}::uuid

          AND i.verification_id =
            ${verificationId}::uuid

          ORDER BY i.barcode

        `
      );

      return {

        items,

        summary: await getSummary(
          tx,
          actor.schoolId,
          verificationId
        ),
      };
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// 6. SUBMIT FOR APPROVAL
// ==========================================

export async function submitStockVerification(
  actor: LibraryActor,
  verificationId: string
) {

  requireLibraryAccess(actor);

  return prisma.$transaction(

    async (tx) => {

      const existing =
        await requireVerification(
          tx,
          actor.schoolId,
          verificationId
        );

      await requireBook(
        tx,
        actor.schoolId,
        existing.book_id,
        true
      );

      const verification =
        await requireVerification(
          tx,
          actor.schoolId,
          verificationId,
          true
        );

      requireDraft(verification);

      await ensureSnapshotUnchanged(
        tx,
        actor.schoolId,
        verification
      );

      const summary = await getSummary(
        tx,
        actor.schoolId,
        verificationId
      );

      if (
        summary.pending > 0 ||
        summary.total !== verification.system_copies
      ) {

        throw new StudentError(
          409,
          "Complete verification of every book copy before submitting"
        );
      }

      await tx.$executeRaw(
        Prisma.sql`

          UPDATE
            school_erp.library_stock_verifications

          SET

            status = 'submitted',

            physical_count =
              ${summary.physical_count},

            difference =
              ${summary.difference},

            verified_by_user_id =
              ${actor.userId}::uuid,

            verified_at =
              CURRENT_TIMESTAMP,

            submitted_at =
              CURRENT_TIMESTAMP,

            rejection_reason = NULL,

            updated_at =
              CURRENT_TIMESTAMP

          WHERE school_id = ${actor.schoolId}::uuid

          AND id = ${verificationId}::uuid

        `
      );

      return readVerificationDetails(
        tx,
        actor.schoolId,
        verificationId
      );
    },

    {
      isolationLevel: "Serializable",
      timeout: 60000,
    }
  );
}

// ==========================================
// 7. APPROVE STOCK VERIFICATION
// ==========================================

export async function approveStockVerification(
  actor: LibraryActor,
  verificationId: string
) {

  requireAdmin(actor);

  return prisma.$transaction(

    async (tx) => {

      const existing =
        await requireVerification(
          tx,
          actor.schoolId,
          verificationId
        );

      await requireBook(
        tx,
        actor.schoolId,
        existing.book_id,
        true
      );

      const verification =
        await requireVerification(
          tx,
          actor.schoolId,
          verificationId,
          true
        );

      requireManagedVerification(verification);

      if (verification.status !== "submitted") {

        throw new StudentError(
          409,
          "Only submitted verifications can be approved"
        );
      }

      await ensureSnapshotUnchanged(
        tx,
        actor.schoolId,
        verification
      );

      const summary = await getSummary(
        tx,
        actor.schoolId,
        verificationId
      );

      if (
        summary.pending > 0 ||
        summary.total !== verification.system_copies
      ) {

        throw new StudentError(
          409,
          "Stock verification is incomplete"
        );
      }

      // Apply approved inventory adjustments.

      await tx.$executeRaw(
        Prisma.sql`

          UPDATE school_erp.library_book_copies c

          SET

            copy_status =

              CASE

                WHEN i.observed_status = 'found'

                THEN 'available'

                WHEN i.observed_status = 'damaged'

                THEN 'damaged'

                WHEN i.observed_status = 'missing'

                THEN 'lost'

                WHEN i.observed_status = 'confirmed_lost'

                THEN 'lost'

                ELSE c.copy_status

              END,

            condition_notes =

              COALESCE(
                i.remarks,
                c.condition_notes
              ),

            updated_at = CURRENT_TIMESTAMP

          FROM
            school_erp.library_stock_verification_items i

          WHERE i.school_id = ${actor.schoolId}::uuid

          AND i.verification_id =
            ${verificationId}::uuid

          AND c.school_id = i.school_id

          AND c.id = i.copy_id

          AND c.book_id =
            ${verification.book_id}::uuid

          AND c.copy_status <> 'issued'

          AND i.observed_status IN (

            'found',

            'damaged',

            'missing',

            'confirmed_lost'
          )

          AND NOT EXISTS (

            SELECT 1

            FROM school_erp.library_book_issues bi

            WHERE bi.school_id = c.school_id

            AND bi.copy_id = c.id

            AND bi.returned_on IS NULL
          )

        `
      );

      // Finalize the verification.

      await tx.$executeRaw(
        Prisma.sql`

          UPDATE
            school_erp.library_stock_verifications

          SET

            status = 'approved',

            approved_by_user_id =
              ${actor.userId}::uuid,

            approved_at =
              CURRENT_TIMESTAMP,

            updated_at =
              CURRENT_TIMESTAMP

          WHERE school_id = ${actor.schoolId}::uuid

          AND id = ${verificationId}::uuid

        `
      );

      return readVerificationDetails(
        tx,
        actor.schoolId,
        verificationId
      );
    },

    {
      isolationLevel: "Serializable",
      timeout: 60000,
    }
  );
}

// ==========================================
// 8. REJECT AND REOPEN VERIFICATION
// ==========================================

export async function rejectStockVerification(
  actor: LibraryActor,
  verificationId: string,
  data: StockVerificationDecisionInput
) {

  requireAdmin(actor);

  return prisma.$transaction(

    async (tx) => {

      const verification =
        await requireVerification(
          tx,
          actor.schoolId,
          verificationId,
          true
        );

      requireManagedVerification(verification);

      if (verification.status !== "submitted") {

        throw new StudentError(
          409,
          "Only submitted verifications can be rejected"
        );
      }

      await tx.$executeRaw(
        Prisma.sql`

          UPDATE
            school_erp.library_stock_verifications

          SET

            status = 'draft',

            submitted_at = NULL,

            rejection_reason =
              ${data.reason},

            updated_at =
              CURRENT_TIMESTAMP

          WHERE school_id = ${actor.schoolId}::uuid

          AND id = ${verificationId}::uuid

        `
      );

      return readVerificationDetails(
        tx,
        actor.schoolId,
        verificationId
      );
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 9. CANCEL VERIFICATION
// ==========================================

export async function cancelStockVerification(
  actor: LibraryActor,
  verificationId: string,
  data: StockVerificationDecisionInput
) {

  requireAdmin(actor);

  return prisma.$transaction(

    async (tx) => {

      const verification =
        await requireVerification(
          tx,
          actor.schoolId,
          verificationId,
          true
        );

      requireManagedVerification(verification);

      if (
        verification.status !== "draft" &&
        verification.status !== "submitted"
      ) {

        throw new StudentError(
          409,
          "This verification cannot be cancelled"
        );
      }

      await tx.$executeRaw(
        Prisma.sql`

          UPDATE
            school_erp.library_stock_verifications

          SET

            status = 'cancelled',

            rejection_reason =
              ${data.reason},

            updated_at =
              CURRENT_TIMESTAMP

          WHERE school_id = ${actor.schoolId}::uuid

          AND id = ${verificationId}::uuid

        `
      );

      return readVerificationDetails(
        tx,
        actor.schoolId,
        verificationId
      );
    },

    {
      isolationLevel: "Serializable",
    }
  );
}