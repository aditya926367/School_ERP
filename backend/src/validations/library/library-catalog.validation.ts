import { z } from "zod";

export const catalogIdSchema = z.uuid();

export const catalogStatusSchema = z.enum([
  "active",
  "inactive",
]);

// ==========================================
// CATEGORY VALIDATION
// ==========================================

export const createCategorySchema = z.object({

  name: z.string()
    .trim()
    .min(2)
    .max(100),

  description: z.string()
    .trim()
    .max(2000)
    .nullable()
    .optional(),

}).strict();

export const updateCategorySchema =
  createCategorySchema.partial().refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required"
  );

export const updateCategoryStatusSchema = z.object({

  status: catalogStatusSchema,

}).strict();

// ==========================================
// AUTHOR VALIDATION
// ==========================================

export const createAuthorSchema = z.object({

  name: z.string()
    .trim()
    .min(2)
    .max(180),

  country: z.string()
    .trim()
    .min(1)
    .max(100)
    .nullable()
    .optional(),

}).strict();

export const updateAuthorSchema =
  createAuthorSchema.partial().refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required"
  );

// ==========================================
// PUBLISHER VALIDATION
// ==========================================

export const createPublisherSchema = z.object({

  name: z.string()
    .trim()
    .min(2)
    .max(180),

  email: z.email()
    .max(254)
    .nullable()
    .optional(),

  phone: z.string()
    .trim()
    .min(3)
    .max(30)
    .nullable()
    .optional(),

  address: z.string()
    .trim()
    .max(2000)
    .nullable()
    .optional(),

}).strict();

export const updatePublisherSchema =
  createPublisherSchema.partial().refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required"
  );

// ==========================================
// COMMON LIST FILTERS
// ==========================================

const listFields = {

  search: z.string()
    .trim()
    .max(180)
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
};

export const catalogQuerySchema = z.object({

  ...listFields,

}).strict();

export const categoryQuerySchema = z.object({

  ...listFields,

  status: catalogStatusSchema.optional(),

}).strict();

// ==========================================
// TYPES
// ==========================================

export type CreateCategoryInput =
  z.infer<typeof createCategorySchema>;

export type UpdateCategoryInput =
  z.infer<typeof updateCategorySchema>;

export type CreateAuthorInput =
  z.infer<typeof createAuthorSchema>;

export type UpdateAuthorInput =
  z.infer<typeof updateAuthorSchema>;

export type CreatePublisherInput =
  z.infer<typeof createPublisherSchema>;

export type UpdatePublisherInput =
  z.infer<typeof updatePublisherSchema>;

export type CatalogQueryInput =
  z.infer<typeof catalogQuerySchema>;

export type CategoryQueryInput =
  z.infer<typeof categoryQuerySchema>;