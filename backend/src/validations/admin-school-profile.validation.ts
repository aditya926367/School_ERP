import { z } from "zod";

// Admin > School Profile

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => (value === "" ? null : value))
    .nullable()
    .optional();

export const updateSchoolProfileSchema = z
  .object({
    name: z.string().trim().min(1, "School name is required").max(200),
    legal_name: optionalText(200),
    education_board_id: z.uuid("Select a board").nullable().optional(),
    affiliation_number: optionalText(100),
    address: optionalText(2000),
    city: optionalText(100),
    state: optionalText(100),
    postal_code: z
      .string()
      .trim()
      .regex(/^(\d{6})?$/, "PIN code must be 6 digits")
      .transform((value) => (value === "" ? null : value))
      .nullable()
      .optional(),
    phone: z
      .string()
      .trim()
      .regex(/^(\d{10})?$/, "Contact number must be 10 digits")
      .transform((value) => (value === "" ? null : value))
      .nullable()
      .optional(),
    email: z
      .union([z.literal(""), z.email("Enter a valid email address").max(254)])
      .transform((value) => (value === "" ? null : value.toLowerCase()))
      .nullable()
      .optional(),
    website: z
      .union([
        z.literal(""),
        z.url({ protocol: /^https?$/, message: "Website must start with https:// or http://" }).max(500),
      ])
      .transform((value) => (value === "" ? null : value))
      .nullable()
      .optional(),
  })
  .strict();

export const BRANDING_KINDS = ["logo", "signature", "stamp", "letterhead"] as const;
export type BrandingKind = (typeof BRANDING_KINDS)[number];

export const brandingKindSchema = z.enum(BRANDING_KINDS, "Unknown branding file");

// Letterhead may be a PDF and up to 5 MB; the others are images up to 2 MB.
export const BRANDING_RULES: Record<BrandingKind, { maxBytes: number; mimes: string[]; label: string }> = {
  logo: { maxBytes: 2 * 1024 * 1024, mimes: ["image/png", "image/jpeg", "image/webp"], label: "School logo" },
  signature: {
    maxBytes: 2 * 1024 * 1024,
    mimes: ["image/png", "image/jpeg", "image/webp"],
    label: "Authorized signature",
  },
  stamp: { maxBytes: 2 * 1024 * 1024, mimes: ["image/png", "image/jpeg", "image/webp"], label: "School stamp" },
  letterhead: {
    maxBytes: 5 * 1024 * 1024,
    mimes: ["application/pdf", "image/png", "image/jpeg", "image/webp"],
    label: "Official letterhead",
  },
};

export const uploadBrandingSchema = z
  .object({
    file_name: z.string().trim().min(1).max(255),
    data_url: z.string().min(1, "File is required").max(8 * 1024 * 1024),
  })
  .strict();

export type UpdateSchoolProfileInput = z.infer<typeof updateSchoolProfileSchema>;
export type UploadBrandingInput = z.infer<typeof uploadBrandingSchema>;
