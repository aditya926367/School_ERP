import { z } from "zod";

// ==========================================
// PAGINATION
// ==========================================

const paginationFields = {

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
};

// ==========================================
// INVENTORY REPORT
// ==========================================

export const inventoryReportQuerySchema =
  z.object({

    category_id: z.uuid().optional(),

    search: z.string()
      .trim()
      .max(240)
      .optional(),

    ...paginationFields,

  }).strict();

// ==========================================
// COMMON DATE RANGE REPORT
// ==========================================

export const dateReportQuerySchema =
  z.object({

    from_date: z.iso.date().optional(),

    to_date: z.iso.date().optional(),

  }).strict().refine(

    (data) =>
      !data.from_date ||
      !data.to_date ||
      data.from_date <= data.to_date,

    "Invalid date range"
  );

// ==========================================
// OVERDUE REPORT
// ==========================================

export const overdueReportQuerySchema =
  z.object({

    member_type: z.enum([
      "student",
      "staff",
    ]).optional(),

    member_id: z.uuid().optional(),

    ...paginationFields,

  }).strict();

// ==========================================
// MEMBER REPORT
// ==========================================

export const memberReportQuerySchema =
  z.object({

    member_type: z.enum([
      "student",
      "staff",
    ]).optional(),

    status: z.enum([
      "active",
      "inactive",
      "suspended",
    ]).optional(),

    ...paginationFields,

  }).strict();

// ==========================================
// STOCK VERIFICATION REPORT
// ==========================================

export const stockReportQuerySchema =
  z.object({

    from_date: z.iso.date().optional(),

    to_date: z.iso.date().optional(),

    book_id: z.uuid().optional(),

    ...paginationFields,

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

export type InventoryReportQuery =
  z.infer<typeof inventoryReportQuerySchema>;

export type DateReportQuery =
  z.infer<typeof dateReportQuerySchema>;

export type OverdueReportQuery =
  z.infer<typeof overdueReportQuerySchema>;

export type MemberReportQuery =
  z.infer<typeof memberReportQuerySchema>;

export type StockReportQuery =
  z.infer<typeof stockReportQuerySchema>;