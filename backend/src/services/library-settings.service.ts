import prisma from "../lib/prisma";
import { StudentError } from "./student.service";
import { createAuditLog } from "./audit-log.service";
import { requireLibraryAccess, type LibraryActor } from "./library-catalog.service";
import { LIBRARY_DEFAULTS } from "./library-policy";
import { WEEK_DAYS, type UpdateLibrarySettingsInput } from "../validations/library/library-settings.validation";

// Library Setup. Read and saved by admin and librarian (same rule as the
// rest of /library). The values here drive circulation, fines and the
// default borrowing limit of new members: see library-policy.ts.

const SELECT = {
  library_name: true,
  open_time: true,
  close_time: true,
  working_days: true,
  student_max_books: true,
  student_loan_days: true,
  student_max_renewals: true,
  staff_max_books: true,
  staff_loan_days: true,
  staff_max_renewals: true,
  circulation_renewal_days: true,
  fine_per_day: true,
  grace_days: true,
  max_fine: true,
  updated_at: true,
} as const;

type Row = NonNullable<Awaited<ReturnType<typeof readRow>>>;

function readRow(schoolId: string) {
  return prisma.library_settings.findUnique({ where: { school_id: schoolId }, select: SELECT });
}

function toDto(row: Row, saved: boolean) {
  const { circulation_renewal_days, ...rest } = row;
  return {
    ...rest,
    renewal_days: circulation_renewal_days,
    fine_per_day: row.fine_per_day.toFixed(2),
    max_fine: row.max_fine.toFixed(2),
    saved,
  };
}

// GET /library/settings
// A school that never saved settings gets LIBRARY_DEFAULTS (the same
// values circulation uses), marked saved: false. Nothing is written on read.
export async function getLibrarySettings(actor: LibraryActor) {
  requireLibraryAccess(actor);

  const row = await readRow(actor.schoolId);
  if (row) return toDto(row, true);

  return {
    library_name: LIBRARY_DEFAULTS.library_name,
    open_time: LIBRARY_DEFAULTS.open_time,
    close_time: LIBRARY_DEFAULTS.close_time,
    working_days: [...LIBRARY_DEFAULTS.working_days],
    student_max_books: LIBRARY_DEFAULTS.student_max_books,
    student_loan_days: LIBRARY_DEFAULTS.student_loan_days,
    student_max_renewals: LIBRARY_DEFAULTS.student_max_renewals,
    staff_max_books: LIBRARY_DEFAULTS.staff_max_books,
    staff_loan_days: LIBRARY_DEFAULTS.staff_loan_days,
    staff_max_renewals: LIBRARY_DEFAULTS.staff_max_renewals,
    renewal_days: LIBRARY_DEFAULTS.renewal_days,
    fine_per_day: LIBRARY_DEFAULTS.fine_per_day,
    grace_days: LIBRARY_DEFAULTS.grace_days,
    max_fine: LIBRARY_DEFAULTS.max_fine,
    updated_at: null,
    saved: false,
  };
}

// Canonical values to store, with older field names mapped across.
function canonical(input: UpdateLibrarySettingsInput) {
  return {
    library_name: input.library_name,
    open_time: input.open_time,
    close_time: input.close_time,
    working_days: input.working_days
      ? WEEK_DAYS.filter((d) => input.working_days!.includes(d))
      : undefined,
    student_max_books: input.student_max_books,
    student_loan_days: input.student_loan_days ?? input.circulation_student_days,
    student_max_renewals: input.student_max_renewals ?? input.circulation_max_renewals,
    staff_max_books: input.staff_max_books,
    staff_loan_days: input.staff_loan_days ?? input.circulation_staff_days,
    staff_max_renewals: input.staff_max_renewals ?? input.circulation_max_renewals,
    renewal_days: input.renewal_days ?? input.circulation_renewal_days,
    fine_per_day: input.fine_per_day ?? input.circulation_daily_fine,
    grace_days: input.grace_days,
    max_fine: input.max_fine,
  };
}

function definedOnly<T extends Record<string, unknown>>(value: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(value).filter(([, v]) => v !== undefined)
  ) as Partial<T>;
}

// PATCH /library/settings
export async function updateLibrarySettings(
  actor: LibraryActor,
  input: UpdateLibrarySettingsInput
) {
  requireLibraryAccess(actor);

  return prisma.$transaction(
    async (tx) => {
      const previous = await tx.library_settings.findUnique({
        where: { school_id: actor.schoolId },
        select: SELECT,
      });

      const values = definedOnly(canonical(input));

      const openTime = values.open_time ?? previous?.open_time ?? LIBRARY_DEFAULTS.open_time;
      const closeTime = values.close_time ?? previous?.close_time ?? LIBRARY_DEFAULTS.close_time;
      if (closeTime <= openTime) {
        throw new StudentError(400, "Closing time must be after opening time");
      }

      const { renewal_days, ...columns } = values;

      // The old circulation_* columns are kept equal to the canonical ones.
      const data = {
        ...columns,
        ...(renewal_days !== undefined ? { circulation_renewal_days: renewal_days } : {}),
        ...(columns.student_loan_days !== undefined
          ? { circulation_student_days: columns.student_loan_days }
          : {}),
        ...(columns.staff_loan_days !== undefined
          ? { circulation_staff_days: columns.staff_loan_days }
          : {}),
        ...(columns.student_max_renewals !== undefined || columns.staff_max_renewals !== undefined
          ? {
              circulation_max_renewals: Math.max(
                columns.student_max_renewals ?? previous?.student_max_renewals ?? LIBRARY_DEFAULTS.student_max_renewals,
                columns.staff_max_renewals ?? previous?.staff_max_renewals ?? LIBRARY_DEFAULTS.staff_max_renewals
              ),
            }
          : {}),
        ...(columns.fine_per_day !== undefined ? { circulation_daily_fine: columns.fine_per_day } : {}),
        updated_at: new Date(),
      };

      // A first save starts from LIBRARY_DEFAULTS, not the column defaults,
      // so the saved row matches what the school saw before saving.
      const firstSave = {
        library_name: LIBRARY_DEFAULTS.library_name,
        open_time: LIBRARY_DEFAULTS.open_time,
        close_time: LIBRARY_DEFAULTS.close_time,
        working_days: [...LIBRARY_DEFAULTS.working_days],
        student_max_books: LIBRARY_DEFAULTS.student_max_books,
        student_loan_days: LIBRARY_DEFAULTS.student_loan_days,
        student_max_renewals: LIBRARY_DEFAULTS.student_max_renewals,
        staff_max_books: LIBRARY_DEFAULTS.staff_max_books,
        staff_loan_days: LIBRARY_DEFAULTS.staff_loan_days,
        staff_max_renewals: LIBRARY_DEFAULTS.staff_max_renewals,
        fine_per_day: LIBRARY_DEFAULTS.fine_per_day,
        grace_days: LIBRARY_DEFAULTS.grace_days,
        max_fine: LIBRARY_DEFAULTS.max_fine,
        circulation_student_days: LIBRARY_DEFAULTS.student_loan_days,
        circulation_staff_days: LIBRARY_DEFAULTS.staff_loan_days,
        circulation_renewal_days: LIBRARY_DEFAULTS.renewal_days,
        circulation_max_renewals: Math.max(
          LIBRARY_DEFAULTS.student_max_renewals,
          LIBRARY_DEFAULTS.staff_max_renewals
        ),
        circulation_daily_fine: LIBRARY_DEFAULTS.fine_per_day,
      };

      const row = await tx.library_settings.upsert({
        where: { school_id: actor.schoolId },
        create: { school_id: actor.schoolId, ...firstSave, ...data },
        update: data,
        select: SELECT,
      });

      await createAuditLog(tx, actor, {
        action: previous ? "UPDATE" : "CREATE",
        module: "Library Settings",
        description: `Library settings updated (${Object.keys(values).join(", ")})`,
        entity_type: "library_settings",
        entity_id: null,
        old_values: previous ? JSON.parse(JSON.stringify(previous)) : null,
        new_values: JSON.parse(JSON.stringify(row)),
      });

      return toDto(row, true);
    },
    { isolationLevel: "Serializable", timeout: 30000, maxWait: 10000 }
  );
}
