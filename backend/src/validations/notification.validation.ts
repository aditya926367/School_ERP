
import { z } from "zod";

export const notificationIdSchema = z.uuid();

export const notificationTypeSchema = z.enum([
  "general",
  "message",
  "announcement",
  "notice",
  "attendance",
  "homework",
  "exam",
  "result",
  "fee",
  "library",
  "payroll",
]);

export const notificationQuerySchema = z.object({
  notification_type: notificationTypeSchema.optional(),
  unread_only: z.enum(["true", "false"])
    .transform(value => value === "true")
    .optional(),
  // Header bell: every unread notification, plus read ones from today (IST)
  bell: z.enum(["true", "false"])
    .transform(value => value === "true")
    .optional(),
  page: z.coerce.number().int().min(1).max(1000000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
}).strict();

export type NotificationQueryInput =
  z.infer<typeof notificationQuerySchema>;

export type NotificationType =
  z.infer<typeof notificationTypeSchema>;
