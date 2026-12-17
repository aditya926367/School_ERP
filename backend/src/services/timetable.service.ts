import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";

import { StudentError } from "./student.service";

import type {
  CreateTimetableInput,
  UpdateTimetableInput,
  TimetableQueryInput,
  PersonalTimetableQueryInput,
} from "../validations/common/timetable.validation";

// ==========================================
// HELPER: CONVERT TIME FOR POSTGRESQL
// ==========================================

function toTime(value: string): Date {
  return new Date(`1970-01-01T${value}:00.000Z`);
}

export function formatTime(value: Date | null) {
  return value
    ? value.toISOString().slice(11, 16)
    : null;
}

// ==========================================
// HELPER: SAFE TIMETABLE RESPONSE
// ==========================================

export const timetableInclude = {
  sections: {
    select: {
      id: true,
      name: true,

      classes: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  },

  subjects: {
    select: {
      id: true,
      name: true,
      code: true,
    },
  },

  academic_years: {
    select: {
      id: true,
      name: true,
    },
  },
} satisfies Prisma.timetable_entriesInclude;

async function formatEntries(
  tx: Prisma.TransactionClient,
  schoolId: string,
  entries: Prisma.timetable_entriesGetPayload<{
    include: typeof timetableInclude;
  }>[]
) {
  const teacherIds = [
    ...new Set(
      entries
        .map((entry) => entry.teacher_staff_id)
        .filter((id): id is string => id !== null)
    ),
  ];

  const teachers = await tx.staff.findMany({
    where: {
      school_id: schoolId,
      id: { in: teacherIds },
    },

    select: {
      id: true,
      first_name: true,
      last_name: true,
      staff_code: true,
    },
  });

  const teacherMap = new Map(
    teachers.map((teacher) => [
      teacher.id,
      teacher,
    ])
  );

  return entries.map((entry) => ({
    ...entry,

    start_time: formatTime(entry.start_time),

    end_time: formatTime(entry.end_time),

    teacher: entry.teacher_staff_id
      ? teacherMap.get(entry.teacher_staff_id) ?? null
      : null,
  }));
}

// ==========================================
// HELPER: VALIDATE ACADEMIC YEAR
// ==========================================

async function requireAcademicYear(
  tx: Prisma.TransactionClient,
  schoolId: string,
  yearId: string,
  write = false
) {
  const year = await tx.academic_years.findUnique({
    where: {
      school_id_id: {
        school_id: schoolId,
        id: yearId,
      },
    },
  });

  if (!year) {
    throw new StudentError(
      404,
      "Academic year not found"
    );
  }

  if (write && year.status === "completed") {
    throw new StudentError(
      409,
      "Academic year is completed"
    );
  }

  return year;
}

// The given year, or the school's current one (null when none is set)
async function resolveYear(
  tx: Prisma.TransactionClient,
  schoolId: string,
  yearId?: string
) {
  if (yearId) return requireAcademicYear(tx, schoolId, yearId);
  return tx.academic_years.findFirst({
    where: { school_id: schoolId, is_current: true },
  });
}

// The shared database is remote: Prisma's 2s default to start a transaction often times out
const READ_TX = { isolationLevel: "RepeatableRead", maxWait: 10000, timeout: 30000 } as const;
const WRITE_TX = { isolationLevel: "Serializable", maxWait: 10000, timeout: 30000 } as const;

const DAY_NAMES = ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

// ==========================================
// HELPER: VALIDATE SECTION
// ==========================================

async function requireSection(
  tx: Prisma.TransactionClient,
  schoolId: string,
  sectionId: string,
  write = false
) {
  const section = await tx.sections.findUnique({
    where: {
      school_id_id: {
        school_id: schoolId,
        id: sectionId,
      },
    },

    include: {
      classes: true,
    },
  });

  if (!section) {
    throw new StudentError(404, "Section not found");
  }

  if (
    write &&
    (
      section.status !== "active" ||
      section.classes.status !== "active"
    )
  ) {
    throw new StudentError(
      409,
      "Class and section must be active"
    );
  }

  return section;
}

// ==========================================
// HELPER: VALIDATE PERIOD
// ==========================================

async function validatePeriod(
  tx: Prisma.TransactionClient,
  schoolId: string,
  data: CreateTimetableInput,
  excludeId?: string
) {
  await requireAcademicYear(
    tx,
    schoolId,
    data.academic_year_id,
    true
  );

  const section = await requireSection(
    tx,
    schoolId,
    data.section_id,
    true
  );

  if (data.end_time <= data.start_time) {
    throw new StudentError(
      400,
      "End time must be after start time"
    );
  }

  const academicPeriod = [
    "lecture",
    "practical",
  ].includes(data.period_type);

  if (
    academicPeriod &&
    (!data.subject_id || !data.teacher_staff_id)
  ) {
    throw new StudentError(
      400,
      "Subject and teacher are required for academic periods"
    );
  }

  if (
    data.period_type === "break" &&
    (data.subject_id || data.teacher_staff_id)
  ) {
    throw new StudentError(
      400,
      "Break periods cannot have a subject or teacher"
    );
  }

  // Validate subject

  if (data.subject_id) {
    const subject = await tx.subjects.findFirst({
      where: {
        school_id: schoolId,
        id: data.subject_id,
        status: "active",
      },
    });

    if (!subject) {
      throw new StudentError(
        404,
        "Active subject not found"
      );
    }

    // Subject must belong to selected class and year

    const assignment =
      await tx.class_subjects.findFirst({
        where: {
          school_id: schoolId,

          academic_year_id:
            data.academic_year_id,

          class_id: section.class_id,

          subject_id: data.subject_id,
        },
      });

    if (!assignment) {
      throw new StudentError(
        400,
        "Subject is not assigned to this class"
      );
    }

    if (
      academicPeriod &&
      assignment.teacher_staff_id !==
        data.teacher_staff_id
    ) {
      throw new StudentError(
        400,
        "Teacher is not assigned to this class subject"
      );
    }
  }

  // Validate teacher

  if (data.teacher_staff_id) {
    const teacher = await tx.staff.findFirst({
      where: {
        school_id: schoolId,

        id: data.teacher_staff_id,

        staff_type: "teaching",

        status: "active",
      },
    });

    if (!teacher) {
      throw new StudentError(
        404,
        "Active teacher not found"
      );
    }

    if (
      section.classes.campus_id &&
      section.classes.campus_id !== teacher.campus_id
    ) {
      throw new StudentError(
        400,
        "Teacher belongs to another campus"
      );
    }
  }

  const baseWhere:
    Prisma.timetable_entriesWhereInput = {
      school_id: schoolId,

      academic_year_id: data.academic_year_id,

      day_of_week: data.day_of_week,

      ...(excludeId && {
        id: { not: excludeId },
      }),
    };

  // Prevent duplicate period numbers

  const duplicate =
    await tx.timetable_entries.findFirst({
      where: {
        ...baseWhere,

        section_id: data.section_id,

        period_no: data.period_no,
      },
    });

  if (duplicate) {
    throw new StudentError(
      409,
      `Period ${data.period_no} on ${DAY_NAMES[data.day_of_week]} already exists for this class`
    );
  }

  // Detect overlapping time ranges

  const overlapWhere:
    Prisma.timetable_entriesWhereInput = {
      ...baseWhere,

      start_time: {
        lt: toTime(data.end_time),
      },

      end_time: {
        gt: toTime(data.start_time),
      },
    };

  // "Class 10-A, Period 2 (09:00-09:45) on Monday"
  const conflictSelect = {
    period_no: true,
    start_time: true,
    end_time: true,
    sections: { select: { name: true, classes: { select: { name: true } } } },
  } as const;
  const describe = (e: {
    period_no: number;
    start_time: Date | null;
    end_time: Date | null;
    sections: { name: string; classes: { name: string } };
  }) =>
    `Class ${e.sections.classes.name}-${e.sections.name}, Period ${e.period_no} ` +
    `(${formatTime(e.start_time)}-${formatTime(e.end_time)}) on ${DAY_NAMES[data.day_of_week]}`;

  const sectionConflict =
    await tx.timetable_entries.findFirst({
      where: {
        ...overlapWhere,

        section_id: data.section_id,
      },
      select: conflictSelect,
    });

  if (sectionConflict) {
    throw new StudentError(
      409,
      `This class already has a period at this time: ${describe(sectionConflict)}`
    );
  }

  // One teacher may teach many classes, but never two at overlapping times
  if (data.teacher_staff_id) {
    const teacherConflict =
      await tx.timetable_entries.findFirst({
        where: {
          ...overlapWhere,

          teacher_staff_id:
            data.teacher_staff_id,
        },
        select: conflictSelect,
      });

    if (teacherConflict) {
      throw new StudentError(
        409,
        `This teacher is already teaching at this time: ${describe(teacherConflict)}`
      );
    }
  }

  // Room conflict within the same campus

  if (data.room_no) {
    const roomConflict =
      await tx.timetable_entries.findFirst({
        where: {
          ...overlapWhere,

          room_no: {
            equals: data.room_no,
            mode: "insensitive",
          },

          sections: {
            classes: {
              campus_id: section.classes.campus_id,
            },
          },
        },
        select: conflictSelect,
      });

    if (roomConflict) {
      throw new StudentError(
        409,
        `Room ${data.room_no} is already in use at this time: ${describe(roomConflict)}`
      );
    }
  }
}

// ==========================================
// HELPER: FIND TIMETABLE ENTRY
// ==========================================

async function requireEntry(
  tx: Prisma.TransactionClient,
  schoolId: string,
  entryId: string
) {
  const entry =
    await tx.timetable_entries.findUnique({
      where: {
        school_id_id: {
          school_id: schoolId,
          id: entryId,
        },
      },

      include: timetableInclude,
    });

  if (!entry) {
    throw new StudentError(
      404,
      "Timetable entry not found"
    );
  }

  return entry;
}

// ==========================================
// 1. GET SECTION TIMETABLE
// ==========================================

export async function getTimetable(
  schoolId: string,
  filters: TimetableQueryInput
) {
  return prisma.$transaction(
    async (tx) => {
      const year = await resolveYear(tx, schoolId, filters.academic_year_id);
      if (!year) return [];

      if (filters.section_id) {
        await requireSection(tx, schoolId, filters.section_id);
      }

      const entries =
        await tx.timetable_entries.findMany({
          where: {
            school_id: schoolId,

            academic_year_id: year.id,

            section_id: filters.section_id,

            day_of_week: filters.day_of_week,
          },

          include: timetableInclude,

          orderBy: [
            { day_of_week: "asc" },
            { start_time: "asc" },
            { period_no: "asc" },
          ],
        });

      return formatEntries(
        tx,
        schoolId,
        entries
      );
    },
    READ_TX
  );
}

// ==========================================
// 1b. FORM OPTIONS (admin timetable page)
// ==========================================
// Current year, active sections, and for each class the subjects with the
// teacher assigned on the Class-Subject-Teacher page (the timetable must match it).

export async function getTimetableOptions(schoolId: string) {
  const year = await prisma.academic_years.findFirst({
    where: { school_id: schoolId, is_current: true },
    select: { id: true, name: true, status: true },
  });

  const [sections, classSubjects] = await Promise.all([
    prisma.sections.findMany({
      where: { school_id: schoolId, status: "active", classes: { status: "active" } },
      select: {
        id: true,
        name: true,
        class_id: true,
        classes: { select: { name: true, sort_order: true } },
      },
    }),
    year
      ? prisma.class_subjects.findMany({
          where: {
            school_id: schoolId,
            academic_year_id: year.id,
            subjects: { status: "active" },
          },
          select: {
            class_id: true,
            subject_id: true,
            teacher_staff_id: true,
            subjects: { select: { name: true, code: true } },
            staff: { select: { first_name: true, last_name: true, staff_code: true, status: true } },
          },
        })
      : Promise.resolve([]),
  ]);

  return {
    academic_year: year,
    sections: sections
      .map((s) => ({
        section_id: s.id,
        class_id: s.class_id,
        class_name: s.classes.name,
        section_name: s.name,
        sort_order: s.classes.sort_order,
      }))
      .sort(
        (a, b) =>
          (a.sort_order ?? 9999) - (b.sort_order ?? 9999) ||
          a.class_name.localeCompare(b.class_name, undefined, { numeric: true }) ||
          a.section_name.localeCompare(b.section_name)
      )
      .map(({ sort_order: _sort, ...rest }) => rest),
    class_subjects: classSubjects
      .map((cs) => ({
        class_id: cs.class_id,
        subject_id: cs.subject_id,
        subject_name: cs.subjects.name,
        subject_code: cs.subjects.code,
        teacher_staff_id: cs.teacher_staff_id,
        teacher_name:
          cs.staff && cs.staff.status === "active"
            ? `${cs.staff.first_name} ${cs.staff.last_name ?? ""}`.trim()
            : null,
        teacher_code: cs.staff?.staff_code ?? null,
      }))
      .sort((a, b) => a.subject_name.localeCompare(b.subject_name)),
    days: DAY_NAMES.slice(1).map((name, i) => ({ value: i + 1, label: name })),
  };
}

// ==========================================
// 2. GET TIMETABLE ENTRY BY ID
// ==========================================

export async function getTimetableById(
  schoolId: string,
  entryId: string
) {
  return prisma.$transaction(
    async (tx) => {
      const entry = await requireEntry(
        tx,
        schoolId,
        entryId
      );

      const records = await formatEntries(
        tx,
        schoolId,
        [entry]
      );

      return records[0];
    },
    READ_TX
  );
}

// ==========================================
// 3. CREATE TIMETABLE ENTRY
// ==========================================

export async function createTimetable(
  schoolId: string,
  data: CreateTimetableInput
) {
  return prisma.$transaction(
    async (tx) => {
      await validatePeriod(
        tx,
        schoolId,
        data
      );

      const entry =
        await tx.timetable_entries.create({
          data: {
            school_id: schoolId,

            academic_year_id:
              data.academic_year_id,

            section_id: data.section_id,

            day_of_week: data.day_of_week,

            period_no: data.period_no,

            subject_id: data.subject_id,

            teacher_staff_id:
              data.teacher_staff_id,

            start_time: toTime(data.start_time),

            end_time: toTime(data.end_time),

            room_no: data.room_no,

            period_type: data.period_type,

            title: data.title,
          },

          include: timetableInclude,
        });

      const records = await formatEntries(
        tx,
        schoolId,
        [entry]
      );

      return records[0];
    },
    WRITE_TX
  );
}

// ==========================================
// 4. UPDATE TIMETABLE ENTRY
// ==========================================

export async function updateTimetable(
  schoolId: string,
  entryId: string,
  data: UpdateTimetableInput
) {
  return prisma.$transaction(
    async (tx) => {
      const existing = await requireEntry(
        tx,
        schoolId,
        entryId
      );

      const startTime =
        data.start_time ??
        formatTime(existing.start_time);

      const endTime =
        data.end_time ??
        formatTime(existing.end_time);

      if (!startTime || !endTime) {
        throw new StudentError(
          400,
          "Start and end times are required"
        );
      }

      const existingType = existing.period_type;

      if (
        existingType !== "lecture" &&
        existingType !== "practical" &&
        existingType !== "break" &&
        existingType !== "activity"
      ) {
        throw new StudentError(
          400,
          "Invalid existing period type"
        );
      }

      const merged: CreateTimetableInput = {
        academic_year_id:
          existing.academic_year_id,

        section_id: existing.section_id,

        day_of_week:
          data.day_of_week ?? existing.day_of_week,

        period_no:
          data.period_no ?? existing.period_no,

        subject_id:
          data.subject_id === undefined
            ? existing.subject_id
            : data.subject_id,

        teacher_staff_id:
          data.teacher_staff_id === undefined
            ? existing.teacher_staff_id
            : data.teacher_staff_id,

        start_time: startTime,

        end_time: endTime,

        room_no:
          data.room_no === undefined
            ? existing.room_no
            : data.room_no,

        period_type:
          data.period_type ?? existingType,

        title:
          data.title === undefined
            ? existing.title
            : data.title,
      };

      await validatePeriod(
        tx,
        schoolId,
        merged,
        entryId
      );

      const entry =
        await tx.timetable_entries.update({
          where: {
            school_id_id: {
              school_id: schoolId,
              id: entryId,
            },
          },

          data: {
            ...merged,

            start_time:
              toTime(merged.start_time),

            end_time:
              toTime(merged.end_time),

            updated_at: new Date(),
          },

          include: timetableInclude,
        });

      const records = await formatEntries(
        tx,
        schoolId,
        [entry]
      );

      return records[0];
    },
    WRITE_TX
  );
}

// ==========================================
// 5. DELETE TIMETABLE ENTRY
// ==========================================

export async function deleteTimetable(
  schoolId: string,
  entryId: string
) {
  return prisma.$transaction(
    async (tx) => {
      const entry = await requireEntry(
        tx,
        schoolId,
        entryId
      );

      await requireAcademicYear(
        tx,
        schoolId,
        entry.academic_year_id,
        true
      );

      await tx.timetable_entries.delete({
        where: {
          school_id_id: {
            school_id: schoolId,
            id: entryId,
          },
        },
      });
    },
    WRITE_TX
  );
}

// ==========================================
// 6. TEACHER: MY TIMETABLE
// ==========================================

export async function getMyTeacherTimetable(
  schoolId: string,
  userId: string,
  filters: PersonalTimetableQueryInput
) {
  return prisma.$transaction(
    async (tx) => {
      const year = await resolveYear(tx, schoolId, filters.academic_year_id);
      if (!year) return [];

      const teacher = await tx.staff.findFirst({
        where: {
          school_id: schoolId,

          user_id: userId,

          staff_type: "teaching",

          status: "active",

          users: {
            status: "active",
          },
        },

        select: {
          id: true,
        },
      });

      if (!teacher) {
        throw new StudentError(
          403,
          "Active teacher profile not found"
        );
      }

      const entries =
        await tx.timetable_entries.findMany({
          where: {
            school_id: schoolId,

            teacher_staff_id: teacher.id,

            academic_year_id: year.id,

            day_of_week: filters.day_of_week,
          },

          include: timetableInclude,

          orderBy: [
            { day_of_week: "asc" },
            { start_time: "asc" },
            { period_no: "asc" },
          ],
        });

      return formatEntries(
        tx,
        schoolId,
        entries
      );
    },
    READ_TX
  );
}

// ==========================================
// 6b. TEACHER: SCHOOL PERIOD STRUCTURE
// ==========================================

export type PeriodSlot = {
  day_of_week: number;
  period_no: number;
  start_time: string | null; // "HH:mm"
  end_time: string | null;
  is_break: boolean;
  // Other period numbers on the same day whose usual time overlaps this one.
  // Not empty means classes number their periods differently (timetable
  // setup to check); both periods are still returned as they are stored.
  overlaps_period_nos: number[];
};

// The school has no separate bell schedule: periods exist only on timetable rows.
// For each day and period number, take the time most sections use, so a teacher
// sees every period of the day (their own classes, free periods and breaks).
// With a teacher's user id, only sections on the teacher's campus (and classes
// without a campus) are used, so another campus's bell times do not mix in.
export async function getSchoolPeriodSlots(
  schoolId: string,
  filters: PersonalTimetableQueryInput,
  teacherUserId?: string
): Promise<PeriodSlot[]> {
  return prisma.$transaction(
    async (tx) => {
      const year = await resolveYear(tx, schoolId, filters.academic_year_id);
      if (!year) return [];

      let campusFilter: Prisma.timetable_entriesWhereInput = {};

      if (teacherUserId) {
        const teacher = await tx.staff.findFirst({
          where: {
            school_id: schoolId,
            user_id: teacherUserId,
            staff_type: "teaching",
            status: "active",
          },
          select: { campus_id: true },
        });

        if (!teacher) {
          throw new StudentError(403, "Active teacher profile not found");
        }

        campusFilter = {
          sections: {
            classes: teacher.campus_id
              ? { OR: [{ campus_id: null }, { campus_id: teacher.campus_id }] }
              : { campus_id: null },
          },
        };
      }

      const groups = await tx.timetable_entries.groupBy({
        by: ["day_of_week", "period_no", "start_time", "end_time", "period_type"],
        where: {
          school_id: schoolId,
          academic_year_id: year.id,
          day_of_week: filters.day_of_week,
          ...campusFilter,
        },
        _count: { _all: true },
      });

      type Slot = {
        slot: PeriodSlot;
        timeCounts: Map<string, number>;
        breakRows: number;
        totalRows: number;
      };
      const slots = new Map<string, Slot>();

      for (const g of groups) {
        const key = `${g.day_of_week}:${g.period_no}`;
        let s = slots.get(key);
        if (!s) {
          s = {
            slot: {
              day_of_week: g.day_of_week,
              period_no: g.period_no,
              start_time: null,
              end_time: null,
              is_break: false,
              overlaps_period_nos: [],
            },
            timeCounts: new Map(),
            breakRows: 0,
            totalRows: 0,
          };
          slots.set(key, s);
        }

        const rows = g._count._all;
        s.totalRows += rows;
        if (g.period_type === "break") s.breakRows += rows;

        const time = `${formatTime(g.start_time) ?? ""}|${formatTime(g.end_time) ?? ""}`;
        s.timeCounts.set(time, (s.timeCounts.get(time) ?? 0) + rows);
      }

      const result = [...slots.values()]
        .map(({ slot, timeCounts, breakRows, totalRows }) => {
          // Most common time; ties go to the earlier start
          const [best] = [...timeCounts.entries()].sort(
            (a, b) => b[1] - a[1] || a[0].localeCompare(b[0])
          );
          const [start, end] = best[0].split("|");
          return {
            ...slot,
            start_time: start || null,
            end_time: end || null,
            is_break: breakRows * 2 > totalRows,
          };
        })
        .sort((a, b) => a.day_of_week - b.day_of_week || a.period_no - b.period_no);

      // Flag (never merge) period numbers whose usual times overlap
      for (const slot of result) {
        slot.overlaps_period_nos = result
          .filter(
            (other) =>
              other !== slot &&
              other.day_of_week === slot.day_of_week &&
              slot.start_time && slot.end_time &&
              other.start_time && other.end_time &&
              other.start_time < slot.end_time &&
              slot.start_time < other.end_time
          )
          .map((other) => other.period_no);
      }

      return result;
    },
    READ_TX
  );
}

// ==========================================
// 7. PARENT: CHILD TIMETABLE
// ==========================================

export async function getChildTimetable(
  schoolId: string,
  userId: string,
  studentId: string,
  filters: PersonalTimetableQueryInput
) {
  return prisma.$transaction(
    async (tx) => {
      const year = await resolveYear(tx, schoolId, filters.academic_year_id);
      if (!year) return [];

      const relationship =
        await tx.student_guardians.findFirst({
          where: {
            school_id: schoolId,

            student_id: studentId,

            parents_guardians: {
              user_id: userId,

              users: {
                status: "active",

                user_roles: {
                  some: {
                    roles: {
                      role_code: "parent",
                    },
                  },
                },
              },
            },
          },

          select: {
            student_id: true,
          },
        });

      if (!relationship) {
        throw new StudentError(
          404,
          "Student not found"
        );
      }

      const enrollment =
        await tx.student_enrollments.findFirst({
          where: {
            school_id: schoolId,

            student_id: studentId,

            academic_year_id: year.id,

            status: "active",
          },

          select: {
            section_id: true,
          },
        });

      if (!enrollment?.section_id) {
        throw new StudentError(
          404,
          "Student has no active section enrollment"
        );
      }

      const entries =
        await tx.timetable_entries.findMany({
          where: {
            school_id: schoolId,

            academic_year_id: year.id,

            section_id: enrollment.section_id,

            day_of_week: filters.day_of_week,
          },

          include: timetableInclude,

          orderBy: [
            { day_of_week: "asc" },
            { period_no: "asc" },
          ],
        });

      return formatEntries(
        tx,
        schoolId,
        entries
      );
    },
    READ_TX
  );
}
// ==========================================
// 8. STUDENT: MY TIMETABLE
// The student is found from the login session (users.id -> students.user_id),
// never from an id sent by the browser.
// ==========================================

export async function getMyStudentTimetable(
  schoolId: string,
  userId: string,
  filters: PersonalTimetableQueryInput
) {
  return prisma.$transaction(
    async (tx) => {
      const student = await tx.students.findFirst({
        where: {
          school_id: schoolId,
          user_id: userId,
          status: "active",
          users: { status: "active" },
        },
        select: { id: true },
      });

      if (!student) {
        throw new StudentError(403, "Active student profile not found");
      }

      const year = await resolveYear(tx, schoolId, filters.academic_year_id);
      if (!year) return [];

      const enrollment = await tx.student_enrollments.findFirst({
        where: {
          school_id: schoolId,
          student_id: student.id,
          academic_year_id: year.id,
          status: "active",
        },
        select: { section_id: true },
      });

      // Not placed in a section yet: nothing scheduled
      if (!enrollment?.section_id) return [];

      const entries = await tx.timetable_entries.findMany({
        where: {
          school_id: schoolId,
          academic_year_id: year.id,
          section_id: enrollment.section_id,
          day_of_week: filters.day_of_week,
        },
        include: timetableInclude,
        orderBy: [
          { day_of_week: "asc" },
          { start_time: "asc" },
          { period_no: "asc" },
        ],
      });

      return formatEntries(tx, schoolId, entries);
    },
    READ_TX
  );
}
