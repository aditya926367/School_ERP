import { z } from "zod";

// The signed-in user's own account (any role). Same password policy as
// accounts created by the admin (user.validation.ts).

export const MIN_PASSWORD_LENGTH = 12;

const newPasswordSchema = z
  .string()
  .min(MIN_PASSWORD_LENGTH, `Password must contain at least ${MIN_PASSWORD_LENGTH} characters`)
  .refine(
    (value) => Buffer.byteLength(value, "utf8") <= 72,
    "Password cannot exceed 72 bytes"
  )
  .refine((value) => value.trim().length > 0, "Password cannot be only spaces");

export const updateMyAccountSchema = z
  .object({
    full_name: z.string().trim().min(1, "Name is required").max(180),
    email: z
      .email("Enter a valid email address")
      .max(254)
      .transform((value) => value.toLowerCase()),
    phone: z
      .string()
      .trim()
      .max(30)
      .regex(/^[0-9+()\-\s]*$/, "Phone can contain only digits, spaces and + ( ) -")
      .nullable()
      .transform((value) => (value ? value : null)),
  })
  .partial()
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Nothing to update",
  });

export const changeMyPasswordSchema = z
  .object({
    current_password: z.string().min(1, "Enter your current password").max(200),
    new_password: newPasswordSchema,
  })
  .strict()
  .refine((data) => data.current_password !== data.new_password, {
    message: "New password must be different from the current one",
    path: ["new_password"],
  });

// null = never sign out automatically
export const SESSION_TIMEOUT_CHOICES = [15, 30, 60, 120] as const;

export const updateMyPreferencesSchema = z
  .object({
    session_timeout_mins: z
      .number()
      .int()
      .refine(
        (value) => (SESSION_TIMEOUT_CHOICES as readonly number[]).includes(value),
        "Choose 15, 30, 60 or 120 minutes"
      )
      .nullable(),
  })
  .strict();

export type UpdateMyAccountInput = z.infer<typeof updateMyAccountSchema>;
export type ChangeMyPasswordInput = z.infer<typeof changeMyPasswordSchema>;
export type UpdateMyPreferencesInput = z.infer<typeof updateMyPreferencesSchema>;
