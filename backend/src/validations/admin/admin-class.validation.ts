import { z } from "zod";

// Admin > Manage Classes (classes, sections, class teacher, class subjects)

export const classIdSchema = z.uuid();

const statusSchema = z.enum(["active", "inactive"]);

export const createClassSchema = z
  .object({
    name: z.string().trim().min(1, "Class name is required").max(80),
  })
  .strict();

export const updateClassSchema = z
  .object({
    name: z.string().trim().min(1, "Class name is required").max(80).optional(),
    status: statusSchema.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required",
  });

const capacitySchema = z
  .number()
  .int("Capacity must be a whole number")
  .min(1, "Capacity must be at least 1")
  .max(500, "Capacity cannot be more than 500")
  .nullable();

export const createSectionSchema = z
  .object({
    name: z.string().trim().min(1, "Section name is required").max(40),
    capacity: capacitySchema.optional(),
    class_teacher_staff_id: z.uuid().nullable().optional(),
  })
  .strict();

export const updateSectionSchema = z
  .object({
    name: z.string().trim().min(1, "Section name is required").max(40).optional(),
    capacity: capacitySchema.optional(),
    class_teacher_staff_id: z.uuid().nullable().optional(),
    status: statusSchema.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required",
  });

export const addClassSubjectSchema = z
  .object({
    subject_id: z.uuid("Select a subject"),
    teacher_staff_id: z.uuid().nullable().optional(),
  })
  .strict();

export const updateClassSubjectSchema = z
  .object({
    teacher_staff_id: z.uuid().nullable(),
  })
  .strict();

export type CreateClassInput = z.infer<typeof createClassSchema>;
export type UpdateClassInput = z.infer<typeof updateClassSchema>;
export type CreateSectionInput = z.infer<typeof createSectionSchema>;
export type UpdateSectionInput = z.infer<typeof updateSectionSchema>;
export type AddClassSubjectInput = z.infer<typeof addClassSubjectSchema>;
