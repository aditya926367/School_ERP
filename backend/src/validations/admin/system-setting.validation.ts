
import { z } from "zod";

const prefixSchema = z.string()
  .trim()
  .min(1)
  .max(30)
  .regex(
    /^[A-Za-z0-9_-]+$/,
    "Prefix can contain letters, numbers, hyphens and underscores"
  )
  .transform(value => value.toUpperCase());

export const systemSettingSectionSchema = z.enum([
  "general",
  "academic",
  "finance",
  "student",
  "communication",
  "security",
]);

export const updateSystemSettingsSchema = z.object({
  expected_version: z.number()
    .int()
    .positive(),

  date_format: z.enum([
    "DD/MM/YYYY",
    "MM/DD/YYYY",
    "YYYY-MM-DD",
    "DD-MM-YYYY",
  ]).optional(),

  term_start: z.iso.date()
    .nullable()
    .optional(),

  term_end: z.iso.date()
    .nullable()
    .optional(),

  minimum_attendance_percentage: z.number()
    .min(0)
    .max(100)
    .multipleOf(0.01)
    .optional(),

  admission_prefix: prefixSchema.optional(),

  student_id_prefix: prefixSchema.optional(),

  receipt_prefix: prefixSchema.optional(),

  invoice_prefix: prefixSchema.optional(),

  email_notifications: z.boolean().optional(),

  sms_notifications: z.boolean().optional(),

  whatsapp_notifications: z.boolean().optional(),

  in_app_notifications: z.boolean().optional(),

}).strict().refine(
  data => Object.keys(data).length > 1,
  "At least one setting is required"
);

export const settingsHistoryQuerySchema = z.object({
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

export type UpdateSystemSettingsInput =
  z.infer<typeof updateSystemSettingsSchema>;

export type SystemSettingSection =
  z.infer<typeof systemSettingSectionSchema>;

export type SettingsHistoryQueryInput =
  z.infer<typeof settingsHistoryQuerySchema>;
