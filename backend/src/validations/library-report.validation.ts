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
// DATE RANGE REPORTS WITH A RECORD LIST
// ==========================================
// Circulation, fine collection and book order reports return their
// summary plus one page of records for the same date range.

const dateRangeFields = {

  from_date: z.iso.date().optional(),

  to_date: z.iso.date().optional(),
};

const searchField = z.string()
  .trim()
  .max(120)
  .optional();

function validDateRange(data: {
  from_date?: string | undefined;
  to_date?: string | undefined;
}) {
  return (
    !data.from_date ||
    !data.to_date ||
    data.from_date <= data.to_date
  );
}

export const circulationReportQuerySchema =
  z.object({

    ...dateRangeFields,

    // issued = still out, returned = closed, overdue = out and past due
    status: z.enum([
      "issued",
      "returned",
      "overdue",
    ]).optional(),

    member_type: z.enum([
      "student",
      "staff",
    ]).optional(),

    search: searchField,

    ...paginationFields,

  }).strict().refine(validDateRange, "Invalid date range");

export const fineCollectionReportQuerySchema =
  z.object({

    ...dateRangeFields,

    payment_mode: z.string()
      .trim()
      .max(30)
      .optional(),

    search: searchField,

    ...paginationFields,

  }).strict().refine(validDateRange, "Invalid date range");

export const procurementReportQuerySchema =
  z.object({

    ...dateRangeFields,

    status: z.enum([
      "ordered",
      "partially_received",
      "received",
      "cancelled",
    ]).optional(),

    search: searchField,

    ...paginationFields,

  }).strict().refine(validDateRange, "Invalid date range");

// ==========================================
// LOST AND DAMAGED BOOKS REPORT
// ==========================================

export const lostDamagedReportQuerySchema =
  z.object({

    copy_status: z.enum([
      "damaged",
      "lost",
      "withdrawn",
    ]).optional(),

    category_id: z.uuid().optional(),

    search: searchField,

    ...paginationFields,

  }).strict();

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

    search: searchField,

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

    search: searchField,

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

export type CirculationReportQuery =
  z.infer<typeof circulationReportQuerySchema>;

export type FineCollectionReportQuery =
  z.infer<typeof fineCollectionReportQuerySchema>;

export type ProcurementReportQuery =
  z.infer<typeof procurementReportQuerySchema>;

export type LostDamagedReportQuery =
  z.infer<typeof lostDamagedReportQuerySchema>;

export type OverdueReportQuery =
  z.infer<typeof overdueReportQuerySchema>;

export type MemberReportQuery =
  z.infer<typeof memberReportQuerySchema>;

export type StockReportQuery =
  z.infer<typeof stockReportQuerySchema>;