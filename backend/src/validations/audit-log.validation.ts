
import { z } from "zod";

export const auditLogIdSchema = z.uuid();

export const auditLogQuerySchema = z.object({
  user_id: z.uuid().optional(),

  module: z.string()
    .trim()
    .min(1)
    .max(100)
    .optional(),

  action: z.string()
    .trim()
    .min(1)
    .max(30)
    .optional(),

  status: z.enum([
    "Success",
    "Failed",
  ]).optional(),

  entity_type: z.string()
    .trim()
    .max(100)
    .optional(),

  entity_id: z.uuid().optional(),

  search: z.string()
    .trim()
    .max(200)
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
  data =>
    !data.from_date ||
    !data.to_date ||
    data.from_date <= data.to_date,

  "Invalid date range"
);

export const auditSummaryQuerySchema = z.object({
  from_date: z.iso.date().optional(),
  to_date: z.iso.date().optional(),
}).strict().refine(
  data =>
    !data.from_date ||
    !data.to_date ||
    data.from_date <= data.to_date,

  "Invalid date range"
);

export type AuditLogQueryInput =
  z.infer<typeof auditLogQuerySchema>;

export type AuditSummaryQueryInput =
  z.infer<typeof auditSummaryQuerySchema>;
