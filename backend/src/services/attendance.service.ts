import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";

import {
  StudentError,
  toDate,
} from "./student.service";

import type {
  MarkAttendanceInput,
  AttendanceQueryInput,
  AttendanceHistoryInput,
} from "../validations/attendance.validation";

export type AttendanceActor = {
  schoolId: string;
  userId: string;
  roles: string[];
};

// ==========================================
// HELPER: VALIDATE ATTENDANCE DATE
// ==========================================

// Used when a school has no valid timezone stored (previous fixed value).
export const DEFAULT_SCHOOL_TIMEZONE = "Asia/Kolkata";

export function isValidTimeZone(value: string | null | undefined) {
  if (!value) return false;

  try {
    new Intl.DateTimeFormat("en-CA", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

// Today's calendar date (YYYY-MM-DD) in the given timezone. Uses the
// timezone's own calendar, not UTC: 00:30 in Kolkata is already the next day.
export function schoolDateString(
  timeZone: string,
  now: Date = new Date()
) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: isValidTimeZone(timeZone)
      ? timeZone
      : DEFAULT_SCHOOL_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const getPart = (type: string) =>
    parts.find((part) => part.type === type)?.value;

  return `${getPart("year")}-${getPart("month")}-${getPart("day")}`;
}

// The school's configured timezone (schools.timezone).
export async function loadSchoolTimeZone(
  tx: Prisma.TransactionClient,
  schoolId: string
) {
  const rows = await tx.$queryRaw<{ timezone: string | null }[]>(
    Prisma.sql`
      SELECT timezone
      FROM school_erp.schools
      WHERE id = ${schoolId}::uuid
    `
  );

  const value = rows[0]?.timezone ?? null;

  return isValidTimeZone(value)
    ? (value as string)
    : DEFAULT_SCHOOL_TIMEZONE;
}

export function validateAttendanceDate(
  value: string,
  timeZone: string = DEFAULT_SCHOOL_TIMEZONE,
  now: Date = new Date()
) {
  // Schema already requires YYYY-MM-DD; also reject impossible dates
  // such as 2026-02-30 (they would roll over to another day).
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    Number.isNaN(Date.parse(`${value}T00:00:00Z`)) ||
    new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) !== value
  ) {
    throw new StudentError(
      400,
      "Invalid attendance date"
    );
  }

  const todayString = schoolDateString(timeZone, now);

  if (value > todayString) {
    throw new StudentError(
      400,
      "Attendance cannot be marked for a future date"
    );
  }

  return toDate(value);
}

// ==========================================
// HELPER: VALIDATE ACADEMIC YEAR
// ==========================================

async function requireAcademicYear(
  tx: Prisma.TransactionClient,
  schoolId: string,
  yearId: string,
  date: Date,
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

  if (
    date < year.start_date ||
    date > year.end_date
  ) {
    throw new StudentError(
      400,
      "Attendance date is outside the academic year"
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
// HELPER: SECTION ACCESS CONTROL
// ==========================================

async function requireSectionAccess(
  tx: Prisma.TransactionClient,
  actor: AttendanceActor,
  sectionId: string,
  write = false
) {
  const section = await tx.sections.findUnique({
    where: {
      school_id_id: {
        school_id: actor.schoolId,
        id: sectionId,
      },
    },

    include: {
      classes: true,
    },
  });

  if (!section) {
    throw new StudentError(
      404,
      "Section not found"
    );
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

  if (actor.roles.includes("admin")) {
    return section;
  }

  if (!actor.roles.includes("teacher")) {
    throw new StudentError(
      403,
      "Attendance access denied"
    );
  }

  const teacher = await tx.staff.findFirst({
    where: {
      school_id: actor.schoolId,
      user_id: actor.userId,
      staff_type: "teaching",
      status: "active",
    },

    select: {
      id: true,
      campus_id: true,
    },
  });

  if (
    !teacher ||
    section.class_teacher_staff_id !== teacher.id
  ) {
    throw new StudentError(
      403,
      "You are not assigned to this section"
    );
  }

  if (
    section.classes.campus_id &&
    section.classes.campus_id !== teacher.campus_id
  ) {
    throw new StudentError(
      403,
      "Campus access denied"
    );
  }

  return section;
}

// ==========================================
// HELPER: ATTENDANCE SUMMARY
// ==========================================

export function summarizeAttendance(
  records: { status: string }[]
) {
  const present = records.filter(
    (item) => item.status === "present"
  ).length;

  const absent = records.filter(
    (item) => item.status === "absent"
  ).length;

  const late = records.filter(
    (item) => item.status === "late"
  ).length;

  const leave = records.filter(
    (item) => item.status === "leave"
  ).length;

  const total = records.length;

  const percentage = total > 0
    ? Number(
        (((present + late) / total) * 100).toFixed(2)
      )
    : null;

  return {
    total_marked_days: total,
    present,
    absent,
    late,
    leave,
    attendance_percentage: percentage,
  };
}

// Roll numbers are text: "2" before "10", numbers before custom ones like "A-1"
function compareRollNo(a: string | null, b: string | null) {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  const na = /^\d+$/.test(a) ? Number(a) : NaN;
  const nb = /^\d+$/.test(b) ? Number(b) : NaN;
  if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
  if (!Number.isNaN(na)) return -1;
  if (!Number.isNaN(nb)) return 1;
  return a.localeCompare(b, undefined, { numeric: true });
}

// ==========================================
// 0. SECTIONS THE USER CAN MARK
// ==========================================
// Teacher: the sections they are class teacher of. Admin: every active section.
// With the current academic year, which marking needs.

export async function getAttendanceSections(actor: AttendanceActor) {
  const isAdmin = actor.roles.includes("admin");

  if (!isAdmin && !actor.roles.includes("teacher")) {
    throw new StudentError(403, "Attendance access denied");
  }

  const [year, teacher] = await Promise.all([
    prisma.academic_years.findFirst({
      where: { school_id: actor.schoolId, is_current: true },
      select: { id: true, name: true, start_date: true, end_date: true, status: true },
    }),
    isAdmin
      ? Promise.resolve(null)
      : prisma.staff.findFirst({
          where: {
            school_id: actor.schoolId,
            user_id: actor.userId,
            staff_type: "teaching",
            status: "active",
          },
          select: { id: true },
        }),
  ]);

  if (!isAdmin && !teacher) {
    return { academic_year: year, sections: [] };
  }

  const sections = await prisma.sections.findMany({
    where: {
      school_id: actor.schoolId,
      status: "active",
      classes: { status: "active" },
      ...(isAdmin ? {} : { class_teacher_staff_id: teacher!.id }),
    },
    select: {
      id: true,
      name: true,
      class_id: true,
      classes: { select: { name: true, sort_order: true } },
    },
  });

  const counts = year
    ? await prisma.student_enrollments.groupBy({
        by: ["section_id"],
        where: {
          school_id: actor.schoolId,
          academic_year_id: year.id,
          status: "active",
          section_id: { in: sections.map((s) => s.id) },
          students: { status: "active" },
        },
        _count: { _all: true },
      })
    : [];
  const countBySection = new Map(counts.map((c) => [c.section_id, c._count._all]));

  return {
    academic_year: year
      ? {
          id: year.id,
          name: year.name,
          start_date: year.start_date.toISOString().slice(0, 10),
          end_date: year.end_date.toISOString().slice(0, 10),
          status: year.status,
        }
      : null,
    sections: sections
      .map((s) => ({
        section_id: s.id,
        class_id: s.class_id,
        class_name: s.classes.name,
        section_name: s.name,
        student_count: countBySection.get(s.id) ?? 0,
        sort_order: s.classes.sort_order,
      }))
      .sort(
        (a, b) =>
          (a.sort_order ?? 9999) - (b.sort_order ?? 9999) ||
          a.class_name.localeCompare(b.class_name, undefined, { numeric: true }) ||
          a.section_name.localeCompare(b.section_name)
      )
      .map(({ sort_order: _sort, ...rest }) => rest),
  };
}

// ==========================================
// 1. GET DAILY SECTION ATTENDANCE
// ==========================================

export async function getSectionAttendance(
  actor: AttendanceActor,
  filters: AttendanceQueryInput
) {
  const date = toDate(filters.attendance_date);

  return prisma.$transaction(
    async (tx) => {
      // School "today" so the page can lock marking for future dates
      const timeZone = await loadSchoolTimeZone(tx, actor.schoolId);
      const schoolToday = schoolDateString(timeZone);

      const section = await requireSectionAccess(
        tx,
        actor,
        filters.section_id
      );

      await requireAcademicYear(
        tx,
        actor.schoolId,
        filters.academic_year_id,
        date
      );

      const enrollments =
        await tx.student_enrollments.findMany({
          where: {
            school_id: actor.schoolId,
            academic_year_id: filters.academic_year_id,
            class_id: section.class_id,
            section_id: filters.section_id,
            status: "active",

            students: {
              status: "active",
            },
          },

          select: {
            student_id: true,
            roll_no: true,

            students: {
              select: {
                id: true,
                admission_no: true,
                first_name: true,
                last_name: true,
                photo_file_id: true,
              },
            },
          },

          orderBy: {
            students: {
              first_name: "asc",
            },
          },
        });

      const records =
        await tx.student_attendance.findMany({
          where: {
            school_id: actor.schoolId,
            academic_year_id: filters.academic_year_id,
            section_id: filters.section_id,
            attendance_date: date,
          },

          include: {
            students: {
              select: {
                id: true,
                admission_no: true,
                first_name: true,
                last_name: true,
                photo_file_id: true,
              },
            },
          },
        });

      const attendanceMap = new Map(
        records.map((record) => [
          record.student_id,
          record,
        ])
      );

      enrollments.sort((a, b) => compareRollNo(a.roll_no, b.roll_no));

      const roster = enrollments.map(
        (enrollment) => {
          const attendance = attendanceMap.get(
            enrollment.student_id
          );

          return {
            student_id: enrollment.student_id,
            roll_no: enrollment.roll_no,
            student: enrollment.students,

            attendance_id: attendance?.id ?? null,

            status: attendance?.status ?? null,

            remarks: attendance?.remarks ?? null,
          };
        }
      );

      const rosterIds = new Set(
        enrollments.map((item) => item.student_id)
      );

      const historicalRecords = records.filter(
        (record) => !rosterIds.has(record.student_id)
      );

      return {
        section_id: section.id,
        academic_year_id: filters.academic_year_id,
        attendance_date: filters.attendance_date,

        // Marking is refused for dates after the school's today
        school_today: schoolToday,
        school_timezone: timeZone,
        is_future_date: filters.attendance_date > schoolToday,

        total_students: roster.length,

        marked: roster.filter(
          (item) => item.status !== null
        ).length,

        unmarked: roster.filter(
          (item) => item.status === null
        ).length,

        records: roster,

        historical_records: historicalRecords,
      };
    },
    {
      isolationLevel: "RepeatableRead",
      // The shared database is remote: Prisma's 2s default to start often times out
      maxWait: 10000,
      timeout: 30000,
    }
  );
}

// ==========================================
// 2. BULK MARK OR CORRECT ATTENDANCE
// ==========================================

export async function markAttendance(
  actor: AttendanceActor,
  data: MarkAttendanceInput
) {
  return prisma.$transaction(
    async (tx) => {
      // Future dates are refused in the school's own timezone, before any
      // read or write (nothing is changed when this fails).
      const timeZone = await loadSchoolTimeZone(tx, actor.schoolId);

      const date = validateAttendanceDate(
        data.attendance_date,
        timeZone
      );

      const section = await requireSectionAccess(
        tx,
        actor,
        data.section_id,
        true
      );

      await requireAcademicYear(
        tx,
        actor.schoolId,
        data.academic_year_id,
        date,
        true
      );

      const studentIds = data.records.map(
        (record) => record.student_id
      );

      const enrollments =
        await tx.student_enrollments.findMany({
          where: {
            school_id: actor.schoolId,
            academic_year_id: data.academic_year_id,
            section_id: data.section_id,
            class_id: section.class_id,
            status: "active",

            student_id: {
              in: studentIds,
            },

            students: {
              status: "active",
            },
          },

          select: {
            student_id: true,
          },
        });

      if (
        enrollments.length !== studentIds.length
      ) {
        throw new StudentError(
          400,
          "One or more students are not actively enrolled in this section"
        );
      }

      // Do not overwrite attendance belonging
      // to another section or academic year.

      const conflicting =
        await tx.student_attendance.findFirst({
          where: {
            school_id: actor.schoolId,

            student_id: {
              in: studentIds,
            },

            attendance_date: date,

            OR: [
              {
                section_id: {
                  not: data.section_id,
                },
              },
              {
                academic_year_id: {
                  not: data.academic_year_id,
                },
              },
            ],
          },
        });

      if (conflicting) {
        throw new StudentError(
          409,
          "Attendance already exists under another section or academic year"
        );
      }

      const results = [];

      for (const record of data.records) {
        const attendance =
          await tx.student_attendance.upsert({
            where: {
              school_id_student_id_attendance_date: {
                school_id: actor.schoolId,
                student_id: record.student_id,
                attendance_date: date,
              },
            },

            create: {
              school_id: actor.schoolId,

              academic_year_id:
                data.academic_year_id,

              section_id: data.section_id,

              student_id: record.student_id,

              attendance_date: date,

              status: record.status,

              remarks: record.remarks,
            },

            update: {
              status: record.status,

              remarks: record.remarks,
            },
          });

        results.push(attendance);
      }

      return {
        attendance_date: data.attendance_date,
        section_id: data.section_id,
        saved_count: results.length,
        records: results,
      };
    },

    {
      isolationLevel: "Serializable",
      timeout: 60000,
      maxWait: 10000,
    }
  );
}

// ==========================================
// 3. STUDENT ATTENDANCE HISTORY
// ADMIN AND AUTHORIZED TEACHER
// ==========================================

export async function getStudentAttendanceHistory(
  actor: AttendanceActor,
  studentId: string,
  filters: AttendanceHistoryInput
) {
  return prisma.$transaction(
    async (tx) => {
      const student = await tx.students.findUnique({
        where: {
          school_id_id: {
            school_id: actor.schoolId,
            id: studentId,
          },
        },

        select: {
          id: true,
          first_name: true,
          last_name: true,
          admission_no: true,
        },
      });

      if (!student) {
        throw new StudentError(
          404,
          "Student not found"
        );
      }

      let sectionFilter:
        Prisma.student_attendanceWhereInput = {};

      if (!actor.roles.includes("admin")) {
        if (!actor.roles.includes("teacher")) {
          throw new StudentError(
            403,
            "Attendance access denied"
          );
        }

        const teacher = await tx.staff.findFirst({
          where: {
            school_id: actor.schoolId,
            user_id: actor.userId,
            staff_type: "teaching",
            status: "active",
          },

          select: {
            id: true,
            campus_id: true,
          },
        });

        if (!teacher) {
          throw new StudentError(
            403,
            "Teacher profile not found"
          );
        }

        const enrollment =
          await tx.student_enrollments.findFirst({
            where: {
              school_id: actor.schoolId,

              student_id: studentId,

              academic_year_id:
                filters.academic_year_id,

              status: "active",

              sections: {
                class_teacher_staff_id: teacher.id,

                classes: {
                  OR: [
                    { campus_id: null },
                    { campus_id: teacher.campus_id },
                  ],
                },
              },
            },

            select: {
              section_id: true,
            },
          });

        if (!enrollment?.section_id) {
          throw new StudentError(
            403,
            "Student does not belong to your assigned section"
          );
        }

        sectionFilter = {
          section_id: enrollment.section_id,
        };
      }

      const records =
        await tx.student_attendance.findMany({
          where: {
            school_id: actor.schoolId,
            student_id: studentId,
            academic_year_id: filters.academic_year_id,

            attendance_date: {
              gte: toDate(filters.from_date),
              lte: toDate(filters.to_date),
            },

            ...sectionFilter,
          },

          orderBy: {
            attendance_date: "desc",
          },
        });

      return {
        student,
        summary: summarizeAttendance(records),
        records,
      };
    },

    {
      isolationLevel: "RepeatableRead",
      // The shared database is remote: Prisma's 2s default to start often times out
      maxWait: 10000,
      timeout: 30000,
    }
  );
}

// ==========================================
// 4. PARENT: OWN CHILD ATTENDANCE
// ==========================================

export async function getChildAttendance(
  actor: AttendanceActor,
  studentId: string,
  filters: AttendanceHistoryInput
) {
  if (!actor.roles.includes("parent")) {
    throw new StudentError(
      403,
      "Parent access required"
    );
  }

  return prisma.$transaction(
    async (tx) => {
      const child = await tx.student_guardians.findFirst({
        where: {
          school_id: actor.schoolId,

          student_id: studentId,

          parents_guardians: {
            user_id: actor.userId,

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
          students: {
            select: {
              id: true,
              first_name: true,
              last_name: true,
              admission_no: true,
            },
          },
        },
      });

      if (!child) {
        throw new StudentError(
          404,
          "Student not found"
        );
      }

      const records =
        await tx.student_attendance.findMany({
          where: {
            school_id: actor.schoolId,

            student_id: studentId,

            academic_year_id:
              filters.academic_year_id,

            attendance_date: {
              gte: toDate(filters.from_date),
              lte: toDate(filters.to_date),
            },
          },

          select: {
            id: true,
            student_id: true,
            attendance_date: true,
            status: true,
          },

          orderBy: {
            attendance_date: "desc",
          },
        });

      return {
        student: child.students,
        summary: summarizeAttendance(records),
        records,
      };
    },

    {
      isolationLevel: "RepeatableRead",
      // The shared database is remote: Prisma's 2s default to start often times out
      maxWait: 10000,
      timeout: 30000,
    }
  );
}

// ==========================================
// 5. STUDENT: OWN ATTENDANCE
// ==========================================

// Same answer as the parent's child view. The student is always the one
// linked to the signed-in login; nothing from the browser picks the student.
export async function getMyAttendance(
  actor: AttendanceActor,
  filters: AttendanceHistoryInput
) {
  if (!actor.roles.includes("student")) {
    throw new StudentError(
      403,
      "Student access required"
    );
  }

  return prisma.$transaction(
    async (tx) => {
      const student = await tx.students.findFirst({
        where: {
          school_id: actor.schoolId,
          user_id: actor.userId,
          status: "active",
        },

        select: {
          id: true,
          first_name: true,
          last_name: true,
          admission_no: true,
        },
      });

      if (!student) {
        throw new StudentError(
          404,
          "Student profile not found"
        );
      }

      const records =
        await tx.student_attendance.findMany({
          where: {
            school_id: actor.schoolId,

            student_id: student.id,

            academic_year_id:
              filters.academic_year_id,

            attendance_date: {
              gte: toDate(filters.from_date),
              lte: toDate(filters.to_date),
            },
          },

          select: {
            id: true,
            student_id: true,
            attendance_date: true,
            status: true,
          },

          orderBy: {
            attendance_date: "desc",
          },
        });

      return {
        student,
        summary: summarizeAttendance(records),
        records,
      };
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}