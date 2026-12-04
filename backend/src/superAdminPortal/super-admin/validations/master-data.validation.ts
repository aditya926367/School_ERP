import { z } from "zod";
export const masterCategoryCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .min(1)
  .max(60)
  .regex(/^[A-Z][A-Z0-9_]*$/);