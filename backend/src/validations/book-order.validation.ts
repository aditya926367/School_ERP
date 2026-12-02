import { z } from "zod";

export const bookOrderIdSchema = z.uuid();

export const bookOrderStatusSchema = z.enum([
  "ordered",
  "partially_received",
  "received",
  "cancelled",
]);

const moneySchema = z.string()
  .regex(
    /^\d{1,8}(\.\d{1,2})?$/,
    "Invalid unit price"
  );

const remarksSchema = z.string()
  .trim()
  .max(2000)
  .nullable()
  .optional();

// ==========================================
// CREATE BOOK ORDER
// ==========================================

export const createBookOrderSchema = z.object({

  book_id: z.uuid(),

  supplier_name: z.string()
    .trim()
    .min(2)
    .max(180),

  supplier_phone: z.string()
    .trim()
    .min(3)
    .max(30)
    .nullable()
    .optional(),

  supplier_email: z.email()
    .max(254)
    .nullable()
    .optional(),

  quantity: z.number()
    .int()
    .min(1)
    .max(10000),

  unit_price: moneySchema,

  remarks: remarksSchema,

}).strict();

// ==========================================
// RECEIVE BOOKS
// ==========================================

export const receiveBookOrderSchema = z.object({

  idempotency_key: z.uuid(),

  received_quantity: z.number()
    .int()
    .min(1)
    .max(500),

  condition_notes: z.string()
    .trim()
    .max(2000)
    .nullable()
    .optional(),

  remarks: remarksSchema,

}).strict();

// ==========================================
// CANCEL ORDER
// ==========================================

export const cancelBookOrderSchema = z.object({

  reason: z.string()
    .trim()
    .min(5)
    .max(2000),

}).strict();

// ==========================================
// ORDER QUERY FILTERS
// ==========================================

export const bookOrderQuerySchema = z.object({

  book_id: z.uuid().optional(),

  status: bookOrderStatusSchema.optional(),

  supplier_name: z.string()
    .trim()
    .max(180)
    .optional(),

  search: z.string()
    .trim()
    .max(240)
    .optional(),

  from_date: z.iso.date().optional(),

  to_date: z.iso.date().optional(),

  page: z.coerce.number()
    .int()
    .min(1)
    .max(1000000)
    .default(1),

  limit: z.coerce.number()
    .int()
    .min(1)
    .max(100)
    .default(20),

}).strict().refine(

  (data) =>
    !data.from_date ||
    !data.to_date ||
    data.from_date <= data.to_date,

  "Invalid date range"
);

// ==========================================
// TYPES
// ==========================================

export type CreateBookOrderInput =
  z.infer<typeof createBookOrderSchema>;

export type ReceiveBookOrderInput =
  z.infer<typeof receiveBookOrderSchema>;

export type CancelBookOrderInput =
  z.infer<typeof cancelBookOrderSchema>;

export type BookOrderQueryInput =
  z.infer<typeof bookOrderQuerySchema>;