import { z } from "zod";

export const stockVerificationIdSchema =
  z.uuid();

export const verificationStatusSchema =
  z.enum([
    "draft",
    "submitted",
    "approved",
    "cancelled",
  ]);

export const observedStatusSchema =
  z.enum([
    "pending",
    "found",
    "damaged",
    "missing",
    "accounted_issued",
    "confirmed_lost",
  ]);

const remarksSchema = z.string()
  .trim()
  .max(2000)
  .nullable()
  .optional();

// ==========================================
// START VERIFICATION
// ==========================================

export const createStockVerificationSchema =
  z.object({

    book_id: z.uuid(),

    remarks: remarksSchema,

  }).strict();

// ==========================================
// VERIFY INDIVIDUAL COPY
// ==========================================

export const verifyStockItemSchema =
  z.object({

    barcode: z.string()
      .trim()
      .min(1)
      .max(80),

    observed_status: observedStatusSchema,

    remarks: remarksSchema,

  }).strict().refine(

    (data) =>

      ![
        "missing",
        "damaged",
        "confirmed_lost",
      ].includes(data.observed_status)

      || Boolean(data.remarks?.trim()),

    "Remarks are required for missing, damaged or lost copies"
  );

// ==========================================
// ADMIN DECISION
// ==========================================

export const stockVerificationDecisionSchema =
  z.object({

    reason: z.string()
      .trim()
      .min(5)
      .max(2000),

  }).strict();

// ==========================================
// QUERY FILTERS
// ==========================================

export const stockVerificationQuerySchema =
  z.object({

    book_id: z.uuid().optional(),

    status:
      verificationStatusSchema.optional(),

    search: z.string()
      .trim()
      .max(240)
      .optional(),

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

  }).strict();

// ==========================================
// TYPES
// ==========================================

export type CreateStockVerificationInput =
  z.infer<typeof createStockVerificationSchema>;

export type VerifyStockItemInput =
  z.infer<typeof verifyStockItemSchema>;

export type StockVerificationDecisionInput =
  z.infer<typeof stockVerificationDecisionSchema>;

export type StockVerificationQueryInput =
  z.infer<typeof stockVerificationQuerySchema>;