import { z } from "zod";
import { BORROW_LIMIT_MAX } from "../../services/library-policy";

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM (24 hour)");
const count = (min: number, max: number) => z.number().int().min(min).max(max);
const money = z.number().min(0).max(99999999.99)
  .refine((v) => Math.round(v * 100) === v * 100, "At most 2 decimals");

export const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

// Canonical fields (used by circulation, fines and membership defaults).
// max_fine = 0 means "no maximum". To stop charging fines, set fine_per_day to 0.
export const updateLibrarySettingsSchema = z.object({
  library_name: z.string().trim().min(1).max(160),
  open_time: time,
  close_time: time,
  working_days: z.array(z.enum(WEEK_DAYS)).min(1).max(7),
  student_max_books: count(1, BORROW_LIMIT_MAX.student),
  student_loan_days: count(1, 365),
  student_max_renewals: count(0, 20),
  staff_max_books: count(1, BORROW_LIMIT_MAX.staff),
  staff_loan_days: count(1, 365),
  staff_max_renewals: count(0, 20),
  renewal_days: count(1, 365),
  fine_per_day: money,
  grace_days: count(0, 365),
  max_fine: money,

  // Older names, still accepted. They are copied to the canonical fields
  // above when those are not sent.
  circulation_student_days: count(1, 365),
  circulation_staff_days: count(1, 365),
  circulation_renewal_days: count(1, 365),
  circulation_max_renewals: count(0, 20),
  circulation_daily_fine: money,
}).partial().strict().refine(
  (d) => Object.keys(d).length > 0,
  "At least one field is required"
);

export type UpdateLibrarySettingsInput =
  z.infer<typeof updateLibrarySettingsSchema>;
