import { z } from "zod";

export const marksIdSchema = z.uuid();

const marksRecordSchema = z.object({
  student_id: z.uuid(),

  attendance_status: z.enum([
    "present",
    "absent",
  ]),

  marks_obtained: z.number()
    .min(0)
    .max(99999.99)
    .multipleOf(0.01)
    .nullable(),

  remarks: z.string().trim().max(2000)
    .nullable().optional(),
}).strict().superRefine((data, ctx) => {
  if (
    data.attendance_status === "present" &&
    data.marks_obtained === null
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["marks_obtained"],
      message: "Marks are required for present students",
    });
  }

  if (
    data.attendance_status === "absent" &&
    data.marks_obtained !== null
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["marks_obtained"],
      message: "Absent students cannot have marks",
    });
  }
});

export const bulkMarksSchema = z.object({
  records: z.array(marksRecordSchema)
    .min(1)
    .max(500)
    .refine(
      (records) =>
        new Set(
          records.map((record) => record.student_id)
        ).size === records.length,
      "Duplicate student IDs are not allowed"
    ),
}).strict();

export type BulkMarksInput =
  z.infer<typeof bulkMarksSchema>;