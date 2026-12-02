import { z } from "zod";

export const duesIdSchema = z.uuid();

// ==========================================
// PENDING DUES FILTERS
// ==========================================

export const pendingDuesQuerySchema = z.object({
  academic_year_id: z.uuid().optional(),

  class_id: z.uuid().optional(),

  section_id: z.uuid().optional(),

  student_id: z.uuid().optional(),

  due_status: z.enum([
    "all",
    "overdue",
    "upcoming",
    "due_today",
    "undated",
  ]).default("all"),

  from_date: z.iso.date().optional(),

  to_date: z.iso.date().optional(),

  search: z.string()
    .trim()
    .max(100)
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

}).strict().refine(
  (data) =>
    !data.from_date ||
    !data.to_date ||
    data.from_date <= data.to_date,

  {
    message: "Invalid due date range",
    path: ["to_date"],
  }
);

// ==========================================
// REMINDER CHANNEL
// ==========================================

export const reminderChannelSchema = z.enum([
  "email",
  "sms",
  "whatsapp",
  "in_app",
]);

// ==========================================
// CREATE REMINDER
// ==========================================

export const createReminderSchema = z.object({
  invoice_id: z.uuid(),

  channel: reminderChannelSchema,

}).strict();

// ==========================================
// BULK REMINDERS
// ==========================================

export const bulkReminderSchema = z.object({
  invoice_ids: z.array(z.uuid())
    .min(1)
    .max(50)
    .refine(
      (ids) => new Set(ids).size === ids.length,
      "Duplicate invoices are not allowed"
    ),

  channel: reminderChannelSchema,

}).strict();

// ==========================================
// REMINDER HISTORY FILTERS
// ==========================================

export const reminderHistorySchema = z.object({
  student_id: z.uuid().optional(),

  invoice_id: z.uuid().optional(),

  channel: reminderChannelSchema.optional(),

  status: z.enum([
    "queued",
    "sent",
    "failed",
    "cancelled",
  ]).optional(),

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

export type PendingDuesQuery =
  z.infer<typeof pendingDuesQuerySchema>;

export type CreateReminderInput =
  z.infer<typeof createReminderSchema>;

export type BulkReminderInput =
  z.infer<typeof bulkReminderSchema>;

export type ReminderHistoryQuery =
  z.infer<typeof reminderHistorySchema>;