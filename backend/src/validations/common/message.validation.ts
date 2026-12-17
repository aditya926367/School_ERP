
import { z } from "zod";

export const messageIdSchema = z.uuid();

export const sendMessageSchema = z.object({
  receiver_user_id: z.uuid(),

  subject: z.string()
    .trim()
    .min(1)
    .max(200)
    .optional(),

  body: z.string()
    .trim()
    .min(1)
    .max(10000),

  reply_to_message_id: z.uuid().optional(),
}).strict();

const paginationFields = {
  page: z.coerce.number().int().min(1).max(1000000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};

export const messageQuerySchema = z.object({
  folder: z.enum(["inbox", "sent"]).default("inbox"),

  unread_only: z.enum(["true", "false"])
    .transform(value => value === "true")
    .optional(),

  search: z.string().trim().max(200).optional(),

  ...paginationFields,
}).strict();

export const conversationQuerySchema =
  z.object(paginationFields).strict();

export const messageContactQuerySchema = z.object({
  search: z.string().trim().max(180).optional(),

  ...paginationFields,
}).strict();

export type SendMessageInput =
  z.infer<typeof sendMessageSchema>;

export type MessageQueryInput =
  z.infer<typeof messageQuerySchema>;

export type ConversationQueryInput =
  z.infer<typeof conversationQuerySchema>;

export type MessageContactQueryInput =
  z.infer<typeof messageContactQuerySchema>;
