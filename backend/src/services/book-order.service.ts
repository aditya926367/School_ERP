import { Prisma } from "@prisma/client";

import {
  randomUUID,
  createHash,
} from "node:crypto";

import prisma from "../lib/prisma";

import { lockLibraryCodes, nextCopyCodes } from "./library-codes";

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
  CreateBookOrderInput,
  ReceiveBookOrderInput,
  CancelBookOrderInput,
  BookOrderQueryInput,
} from "../validations/library/book-order.validation";

// ==========================================
// TYPES
// ==========================================

interface BookOrderRecord {

  id: string;

  school_id: string;

  book_id: string | null;

  order_code: string;

  title: string;

  supplier_name: string;

  quantity: number;

  received_quantity: number;

  unit_price: Prisma.Decimal;

  status: string;
}

interface OrderReceiptRecord {

  id: string;

  order_id: string;

  request_hash: string;
}

// ==========================================
// SCHOOL DATE
// ==========================================

const today = Prisma.sql`
  (
    CURRENT_TIMESTAMP
    AT TIME ZONE 'Asia/Kolkata'
  )::date
`;

// ==========================================
// GENERATE UNIQUE CODE
// ==========================================

function generateCode(prefix: string) {

  return `${prefix}-${
    randomUUID()
      .replace(/-/g, "")
      .toUpperCase()
  }`;
}

// ==========================================
// REQUIRE ORDER
// ==========================================

export async function requireBookOrder(
  tx: Prisma.TransactionClient,
  schoolId: string,
  orderId: string,
  lock = false
) {

  const rows = await tx.$queryRaw<
    BookOrderRecord[]
  >(
    Prisma.sql`

      SELECT *

      FROM school_erp.library_book_orders

      WHERE school_id = ${schoolId}::uuid

      AND id = ${orderId}::uuid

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
      "Book order not found"
    );
  }

  return rows[0];
}

// ==========================================
// ORDER DETAILS QUERY
// ==========================================

const orderDetailsQuery = Prisma.sql`

  SELECT

    o.*,

    b.accession_code,

    b.isbn,

    b.status AS book_status,

    u.full_name AS created_by_name,

    o.quantity
      - o.received_quantity
      AS unreceived_quantity,

    CASE

      WHEN o.status = 'cancelled'

      THEN 0

      ELSE o.quantity
        - o.received_quantity

    END AS pending_quantity,

    (
      o.quantity * o.unit_price
    )::text AS total_order_amount,

    (
      o.received_quantity * o.unit_price
    )::text AS received_amount,

    (
      CASE

        WHEN o.status = 'cancelled'

        THEN 0

        ELSE (
          o.quantity - o.received_quantity
        ) * o.unit_price

      END
    )::text AS pending_amount

  FROM school_erp.library_book_orders o

  LEFT JOIN school_erp.library_books b

    ON b.school_id = o.school_id

    AND b.id = o.book_id

  LEFT JOIN school_erp.users u

    ON u.school_id = o.school_id

    AND u.id = o.created_by_user_id

`;

// ==========================================
// READ ORDER DETAILS
// ==========================================

async function readOrderDetails(
  tx: Prisma.TransactionClient,
  schoolId: string,
  orderId: string
) {

  const rows = await tx.$queryRaw<
    Record<string, unknown>[]
  >(
    Prisma.sql`

      ${orderDetailsQuery}

      WHERE o.school_id = ${schoolId}::uuid

      AND o.id = ${orderId}::uuid

    `
  );

  if (!rows[0]) {

    throw new StudentError(
      404,
      "Book order not found"
    );
  }

  return rows[0];
}

// ==========================================
// READ DELIVERY RECEIPT
// ==========================================

async function readReceipt(
  tx: Prisma.TransactionClient,
  schoolId: string,
  receiptId: string
) {

  const rows = await tx.$queryRaw<
    Record<string, unknown>[]
  >(
    Prisma.sql`

      SELECT

        r.id,

        r.order_id,

        r.receipt_code,

        r.received_quantity,

        r.received_date,

        r.unit_price::text AS unit_price,

        (
          r.received_quantity * r.unit_price
        )::text AS received_value,

        r.received_by_user_id,

        u.full_name AS received_by_name,

        r.remarks,

        r.created_at

      FROM school_erp.library_order_receipts r

      LEFT JOIN school_erp.users u

        ON u.school_id = r.school_id

        AND u.id = r.received_by_user_id

      WHERE r.school_id = ${schoolId}::uuid

      AND r.id = ${receiptId}::uuid

    `
  );

  if (!rows[0]) {

    throw new StudentError(
      404,
      "Order receipt not found"
    );
  }

  const copies = await tx.$queryRaw(
    Prisma.sql`

      SELECT

        id,

        book_id,

        barcode,

        copy_status,

        acquired_on,

        purchase_price::text
          AS purchase_price

      FROM school_erp.library_book_copies

      WHERE school_id = ${schoolId}::uuid

      AND order_receipt_id =
        ${receiptId}::uuid

      ORDER BY barcode

    `
  );

  return {

    ...rows[0],

    copies,
  };
}

// ==========================================
// CREATE DELIVERY REQUEST HASH
// ==========================================

function createReceiptHash(
  orderId: string,
  data: ReceiveBookOrderInput
) {

  return createHash("sha256")

    .update(
      JSON.stringify({

        order_id: orderId,

        received_quantity:
          data.received_quantity,

        condition_notes:
          data.condition_notes ?? null,

        remarks:
          data.remarks ?? null,
      })
    )

    .digest("hex");
}

// ==========================================
// 1. CREATE BOOK ORDER
// ==========================================

export async function createBookOrder(
  actor: LibraryActor,
  data: CreateBookOrderInput
) {

  requireLibraryAccess(actor);

  return prisma.$transaction(

    async (tx) => {

      const book = await requireBook(
        tx,
        actor.schoolId,
        data.book_id,
        true
      );

      if (book.status !== "active") {

        throw new StudentError(
          409,
          "Cannot order copies of an inactive book"
        );
      }

      const orderCode =
        generateCode("PO");

      const price = new Prisma.Decimal(
        data.unit_price
      );

      const rows = await tx.$queryRaw<
        { id: string }[]
      >(
        Prisma.sql`

          INSERT INTO
            school_erp.library_book_orders (

              school_id,

              book_id,

              order_code,

              title,

              supplier_name,

              supplier_phone,

              supplier_email,

              quantity,

              received_quantity,

              unit_price,

              order_date,

              status,

              created_by_user_id,

              remarks
            )

          VALUES (

            ${actor.schoolId}::uuid,

            ${data.book_id}::uuid,

            ${orderCode},

            ${book.title},

            ${data.supplier_name},

            ${data.supplier_phone ?? null},

            ${data.supplier_email?.toLowerCase() ?? null},

            ${data.quantity},

            0,

            ${price.toFixed(2)}::numeric,

            ${today},

            'ordered',

            ${actor.userId}::uuid,

            ${data.remarks ?? null}
          )

          RETURNING id

        `
      );

      return readOrderDetails(
        tx,
        actor.schoolId,
        rows[0]!.id
      );
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 2. GET ALL BOOK ORDERS
// ==========================================

export async function getBookOrders(
  actor: LibraryActor,
  filters: BookOrderQueryInput
) {

  requireLibraryAccess(actor);

  const conditions: Prisma.Sql[] = [

    Prisma.sql`
      o.school_id = ${actor.schoolId}::uuid
    `,
  ];

  if (filters.book_id) {

    conditions.push(
      Prisma.sql`
        o.book_id = ${filters.book_id}::uuid
      `
    );
  }

  if (filters.status) {

    conditions.push(
      Prisma.sql`
        o.status = ${filters.status}
      `
    );
  }

  if (filters.supplier_name) {

    const search =
      `%${filters.supplier_name}%`;

    conditions.push(
      Prisma.sql`
        o.supplier_name ILIKE ${search}
      `
    );
  }

  if (filters.from_date) {

    conditions.push(
      Prisma.sql`
        o.order_date >=
          ${filters.from_date}::date
      `
    );
  }

  if (filters.to_date) {

    conditions.push(
      Prisma.sql`
        o.order_date <=
          ${filters.to_date}::date
      `
    );
  }

  if (filters.search) {

    const search = `%${filters.search}%`;

    conditions.push(
      Prisma.sql`

        (

          o.title ILIKE ${search}

          OR o.order_code ILIKE ${search}

          OR o.supplier_name ILIKE ${search}

          OR b.isbn ILIKE ${search}

        )

      `
    );
  }

  const where = Prisma.join(
    conditions,
    " AND "
  );

  const baseQuery = Prisma.sql`

    WITH orders AS (

      ${orderDetailsQuery}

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

          FROM orders

          ORDER BY

            order_date DESC,

            created_at DESC,

            id

          LIMIT ${filters.limit}

          OFFSET ${offset}

        `
      );

      const summaries = await tx.$queryRaw<
        {
          total: number;
          ordered_count: number;
          partially_received_count: number;
          received_count: number;
          cancelled_count: number;
          total_order_value: string;
          total_received_value: string;
          total_pending_value: string;
          total_pending_quantity: number;
        }[]
      >(
        Prisma.sql`

          ${baseQuery}

          SELECT

            COUNT(*)::integer AS total,

            COUNT(*) FILTER (
              WHERE status = 'ordered'
            )::integer AS ordered_count,

            COUNT(*) FILTER (
              WHERE status = 'partially_received'
            )::integer AS partially_received_count,

            COUNT(*) FILTER (
              WHERE status = 'received'
            )::integer AS received_count,

            COUNT(*) FILTER (
              WHERE status = 'cancelled'
            )::integer AS cancelled_count,

            COALESCE(

              SUM(
                total_order_amount::numeric
              ) FILTER (
                WHERE status <> 'cancelled'
              ),

              0

            )::text AS total_order_value,

            COALESCE(
              SUM(received_amount::numeric),
              0
            )::text AS total_received_value,

            COALESCE(
              SUM(pending_amount::numeric),
              0
            )::text AS total_pending_value,

            COALESCE(
              SUM(pending_quantity),
              0
            )::integer AS total_pending_quantity

          FROM orders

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
// 3. GET ORDER DETAILS
// ==========================================

export async function getBookOrderById(
  actor: LibraryActor,
  orderId: string
) {

  requireLibraryAccess(actor);

  return readOrderDetails(
    prisma,
    actor.schoolId,
    orderId
  );
}

// ==========================================
// 4. RECEIVE ORDER BOOKS
// ==========================================

export async function receiveBookOrder(
  actor: LibraryActor,
  orderId: string,
  data: ReceiveBookOrderInput
) {

  requireLibraryAccess(actor);

  const requestHash = createReceiptHash(
    orderId,
    data
  );

  return prisma.$transaction(

    async (tx) => {

      // Lock order (see library-codes.ts): 1. library code lock, as the
      // first statement, like every other book/copy code writer;
      // 2. book row; 3. order row.
      await lockLibraryCodes(tx, actor.schoolId);

      const existingOrder =
        await requireBookOrder(
          tx,
          actor.schoolId,
          orderId
        );

      // Lock the book before the order.

      const book = existingOrder.book_id

        ? await requireBook(
            tx,
            actor.schoolId,
            existingOrder.book_id,
            true
          )

        : null;

      const order = await requireBookOrder(
        tx,
        actor.schoolId,
        orderId,
        true
      );

      // Check repeated delivery submission.

      const existingReceipts =
        await tx.$queryRaw<
          OrderReceiptRecord[]
        >(
          Prisma.sql`

            SELECT

              id,

              order_id,

              request_hash

            FROM school_erp.library_order_receipts

            WHERE school_id = ${actor.schoolId}::uuid

            AND idempotency_key =
              ${data.idempotency_key}::uuid

          `
        );

      if (existingReceipts[0]) {

        if (
          existingReceipts[0].request_hash !==
          requestHash
        ) {

          throw new StudentError(
            409,
            "Idempotency key already used"
          );
        }

        return {

          replayed: true,

          receipt: await readReceipt(
            tx,
            actor.schoolId,
            existingReceipts[0].id
          ),

          order: await readOrderDetails(
            tx,
            actor.schoolId,
            orderId
          ),
        };
      }

      if (
        order.status !== "ordered" &&
        order.status !== "partially_received"
      ) {

        throw new StudentError(
          409,
          "Order cannot receive additional books"
        );
      }

      if (
        !book ||
        book.id !== order.book_id ||
        book.status !== "active"
      ) {

        throw new StudentError(
          409,
          "Order must be linked to an active book"
        );
      }

      const pendingQuantity =
        order.quantity -
        order.received_quantity;

      if (
        data.received_quantity >
        pendingQuantity
      ) {

        throw new StudentError(
          400,
          `Only ${pendingQuantity} copies are pending`
        );
      }

      const receiptCode =
        generateCode("GRN");

      // Create goods receipt record.

      const receipts = await tx.$queryRaw<
        { id: string }[]
      >(
        Prisma.sql`

          INSERT INTO
            school_erp.library_order_receipts (

              school_id,

              order_id,

              receipt_code,

              received_quantity,

              received_date,

              received_by_user_id,

              unit_price,

              idempotency_key,

              request_hash,

              remarks
            )

          VALUES (

            ${actor.schoolId}::uuid,

            ${orderId}::uuid,

            ${receiptCode},

            ${data.received_quantity},

            ${today},

            ${actor.userId}::uuid,

            ${order.unit_price.toFixed(2)}::numeric,

            ${data.idempotency_key}::uuid,

            ${requestHash},

            ${data.remarks ?? null}
          )

          ON CONFLICT DO NOTHING

          RETURNING id

        `
      );

      if (!receipts[0]) {

        throw new StudentError(
          409,
          "Delivery already submitted. Retry with the original request."
        );
      }

      const receiptId = receipts[0].id;

      // Automatically create physical copies with the next copy codes
      // (BK0001-001, ...), stored as each copy's barcode.
      const copyCodes = await nextCopyCodes(
        tx,
        actor.schoolId,
        book.accession_code,
        data.received_quantity
      );

      const inserted = await tx.$executeRaw(
        Prisma.sql`

          INSERT INTO
            school_erp.library_book_copies (

              school_id,

              book_id,

              barcode,

              copy_status,

              acquired_on,

              purchase_price,

              condition_notes,

              order_receipt_id
            )

          SELECT

            ${actor.schoolId}::uuid,

            ${book.id}::uuid,

            code,
            'available',

            ${today},

            ${order.unit_price.toFixed(2)}::numeric,

            ${data.condition_notes ?? null},

            ${receiptId}::uuid

          FROM UNNEST(${copyCodes}::text[]) AS code

        `
      );

      if (
        inserted !== data.received_quantity
      ) {

        throw new StudentError(
          409,
          "Inventory creation failed"
        );
      }

      const newReceivedQuantity =

        order.received_quantity +

        data.received_quantity;

      const newStatus =

        newReceivedQuantity === order.quantity

          ? "received"

          : "partially_received";

      // Update purchase order.

      await tx.$executeRaw(
        Prisma.sql`

          UPDATE school_erp.library_book_orders

          SET

            received_quantity =
              ${newReceivedQuantity},

            status = ${newStatus},

            received_date =

              CASE

                WHEN ${newStatus} = 'received'

                THEN ${today}

                ELSE NULL

              END,

            updated_at = CURRENT_TIMESTAMP

          WHERE school_id = ${actor.schoolId}::uuid

          AND id = ${orderId}::uuid

        `
      );

      return {

        replayed: false,

        receipt: await readReceipt(
          tx,
          actor.schoolId,
          receiptId
        ),

        order: await readOrderDetails(
          tx,
          actor.schoolId,
          orderId
        ),
      };
    },

    {
      // READ COMMITTED + the library code lock + row locks (book, order):
      // see library-codes.ts. The idempotency check runs after the locks,
      // so a repeated receipt sees the first one and replays it.
      isolationLevel: "ReadCommitted",

      timeout: 60000,
    }
  );
}

// ==========================================
// 5. CANCEL BOOK ORDER
// ==========================================

export async function cancelBookOrder(
  actor: LibraryActor,
  orderId: string,
  data: CancelBookOrderInput
) {

  requireLibraryAccess(actor);

  // Cancellation requires admin permission.

  if (!actor.roles.includes("admin")) {

    throw new StudentError(
      403,
      "Only admin can cancel purchase orders"
    );
  }

  return prisma.$transaction(

    async (tx) => {

      const order = await requireBookOrder(
        tx,
        actor.schoolId,
        orderId,
        true
      );

      if (order.status === "cancelled") {

        throw new StudentError(
          409,
          "Order is already cancelled"
        );
      }

      // Only orders with nothing received can be cancelled, so received
      // copies and their receipts are never touched.
      if (
        order.status !== "ordered" ||
        order.received_quantity > 0
      ) {

        throw new StudentError(
          409,
          "Orders with received books cannot be cancelled"
        );
      }

      await tx.$executeRaw(
        Prisma.sql`

          UPDATE school_erp.library_book_orders

          SET

            status = 'cancelled',

            cancelled_at =
              CURRENT_TIMESTAMP,

            cancelled_by_user_id =
              ${actor.userId}::uuid,

            cancellation_reason =
              ${data.reason},

            updated_at =
              CURRENT_TIMESTAMP

          WHERE school_id = ${actor.schoolId}::uuid

          AND id = ${orderId}::uuid

        `
      );

      return readOrderDetails(
        tx,
        actor.schoolId,
        orderId
      );
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// 6. GET ORDER DELIVERY HISTORY
// ==========================================

export async function getBookOrderReceipts(
  actor: LibraryActor,
  orderId: string
) {

  requireLibraryAccess(actor);

  return prisma.$transaction(

    async (tx) => {

      await requireBookOrder(
        tx,
        actor.schoolId,
        orderId
      );

      return tx.$queryRaw(
        Prisma.sql`

          SELECT

            r.id,

            r.receipt_code,

            r.received_quantity,

            r.received_date,

            r.unit_price::text
              AS unit_price,

            (
              r.received_quantity * r.unit_price
            )::text AS received_value,

            r.received_by_user_id,

            u.full_name AS received_by_name,

            r.remarks,

            r.created_at

          FROM school_erp.library_order_receipts r

          LEFT JOIN school_erp.users u

            ON u.school_id = r.school_id

            AND u.id = r.received_by_user_id

          WHERE r.school_id = ${actor.schoolId}::uuid

          AND r.order_id = ${orderId}::uuid

          ORDER BY r.created_at DESC, r.id

        `
      );
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// 7. GET DELIVERY RECEIPT DETAILS
// ==========================================

export async function getBookOrderReceiptById(
  actor: LibraryActor,
  receiptId: string
) {

  requireLibraryAccess(actor);

  return prisma.$transaction(

    async (tx) => {

      return readReceipt(
        tx,
        actor.schoolId,
        receiptId
      );
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}