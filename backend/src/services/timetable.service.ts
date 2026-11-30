import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";

import { StudentError } from "./student.service";

import type {
  CreateTimetableInput,
  UpdateTimetableInput,
  TimetableQueryInput,
  PersonalTimetableQueryInput,
} from "../validations/timetable.validation";

// ==========================================
// HELPER: CONVERT TIME FOR POSTGRESQL
// ==========================================

function toTime(value: string): Date {
  return new Date(`1970-01-01T${value}:00.000Z`);
}

function formatTime(value: Date | null) {
  return value
    ? value.toISOString().slice(11, 16)
    : null;
}

// ==========================================
// HELPER: SAFE TIMETABLE RESPONSE
// ==========================================

const timetableInclude = {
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
      "Period already exists for this section and day"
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

  const sectionConflict =
    await tx.timetable_entries.findFirst({
      where: {
        ...overlapWhere,

        section_id: data.section_id,
      },
    });

  if (sectionConflict) {
    throw new StudentError(
      409,
      "Section already has a period during this time"
    );
  }

  if (data.teacher_staff_id) {
    const teacherConflict =
      await tx.timetable_entries.findFirst({
        where: {
          ...overlapWhere,

          teacher_staff_id:
            data.teacher_staff_id,
        },
      });

    if (teacherConflict) {
      throw new StudentError(
        409,
        "Teacher is already scheduled during this time"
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
      });

    if (roomConflict) {
      throw new StudentError(
        409,
        "Room is already occupied during this time"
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
      await requireAcademicYear(
        tx,
        schoolId,
        filters.academic_year_id
      );

      await requireSection(
        tx,
        schoolId,
        filters.section_id
      );

      const entries =
        await tx.timetable_entries.findMany({
          where: {
            school_id: schoolId,

            academic_year_id:
              filters.academic_year_id,

            section_id: filters.section_id,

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
    {
      isolationLevel: "RepeatableRead",
    }
  );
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
    }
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
    {
      isolationLevel: "Serializable",
    }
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
    {
      isolationLevel: "Serializable",
    }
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
    {
      isolationLevel: "Serializable",
    }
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
      await requireAcademicYear(
        tx,
        schoolId,
        filters.academic_year_id
      );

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

            academic_year_id:
              filters.academic_year_id,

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
    {
      isolationLevel: "RepeatableRead",
    }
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
      await requireAcademicYear(
        tx,
        schoolId,
        filters.academic_year_id
      );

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

            academic_year_id:
              filters.academic_year_id,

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

            academic_year_id:
              filters.academic_year_id,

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
    {
      isolationLevel: "RepeatableRead",
    }
  );
}