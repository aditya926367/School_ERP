import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";

import {
  StudentError,
  toDate,
} from "./student.service";

import {
  validateAttendanceDate,
  summarizeAttendance,
} from "./attendance.service";

import type {
  MarkStaffAttendanceInput,
  StaffAttendanceQueryInput,
  StaffAttendanceHistoryInput,
} from "../validations/admin/staff-attendance.validation";

// ==========================================
// 1. GET DAILY STAFF ATTENDANCE
// ==========================================

export async function getStaffAttendance(
  schoolId: string,
  filters: StaffAttendanceQueryInput
) {
  const date = toDate(filters.attendance_date);

  // Active staff, plus anyone (e.g. now inactive) who already has a mark on this date.
  // One read, so no transaction: starting one often times out on the remote database.
  const staffWhere: Prisma.staffWhereInput = {
    school_id: schoolId,
    staff_type: filters.staff_type,
    campus_id: filters.campus_id,
    OR: [
      { status: "active" },
      { staff_attendance: { some: { attendance_date: date } } },
    ],
  };

  const staff = await prisma.staff.findMany({
    where: staffWhere,
    select: {
      id: true,
      staff_code: true,
      first_name: true,
      last_name: true,
      designation: true,
      department: true,
      staff_type: true,
      status: true,
      joining_date: true,
      staff_attendance: {
        where: { attendance_date: date },
        select: { id: true, status: true, remarks: true },
      },
    },
    orderBy: [{ first_name: "asc" }, { id: "asc" }],
  });

  const records = staff.map(({ staff_attendance, ...profile }) => {
    const attendance = staff_attendance[0];
    return {
      ...profile,
      attendance_id: attendance?.id ?? null,
      attendance_status: attendance?.status ?? null,
      remarks: attendance?.remarks ?? null,
    };
  });

  const marked = records.filter((item) => item.attendance_status !== null).length;

  return {
    attendance_date: filters.attendance_date,
    total_staff: records.length,
    marked,
    unmarked: records.length - marked,
    records,
  };
}

// ==========================================
// 2. BULK MARK STAFF ATTENDANCE
// ==========================================

export async function markStaffAttendance(
  schoolId: string,
  data: MarkStaffAttendanceInput
) {
  const date = validateAttendanceDate(
    data.attendance_date
  );

  return prisma.$transaction(
    async (tx) => {
      const staffIds = data.records.map(
        (record) => record.staff_id
      );

      const staff = await tx.staff.findMany({
        where: {
          school_id: schoolId,

          id: {
            in: staffIds,
          },

          status: "active",
        },

        select: {
          id: true,
          joining_date: true,
        },
      });

      if (staff.length !== staffIds.length) {
        throw new StudentError(
          400,
          "One or more staff members are invalid or inactive"
        );
      }

      if (
        staff.some(
          (member) =>
            member.joining_date &&
            date < member.joining_date
        )
      ) {
        throw new StudentError(
          400,
          "Attendance date cannot precede staff joining date"
        );
      }

      const results = [];

      for (const record of data.records) {
        const attendance =
          await tx.staff_attendance.upsert({
            where: {
              school_id_staff_id_attendance_date: {
                school_id: schoolId,

                staff_id: record.staff_id,

                attendance_date: date,
              },
            },

            create: {
              school_id: schoolId,

              staff_id: record.staff_id,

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
        saved_count: results.length,
        records: results,
      };
    },

    {
      isolationLevel: "Serializable",
      timeout: 60000,
      // The shared database is remote: allow time to start the transaction
      maxWait: 10000,
    }
  );
}

// ==========================================
// 3. INDIVIDUAL STAFF ATTENDANCE HISTORY
// ==========================================

export async function getStaffAttendanceHistory(
  schoolId: string,
  staffId: string,
  filters: StaffAttendanceHistoryInput
) {
  const staff = await prisma.staff.findUnique({
    where: {
      school_id_id: {
        school_id: schoolId,
        id: staffId,
      },
    },

    select: {
      id: true,
      staff_code: true,
      first_name: true,
      last_name: true,
      designation: true,
      department: true,
      staff_type: true,
      status: true,
    },
  });

  if (!staff) {
    throw new StudentError(
      404,
      "Staff member not found"
    );
  }

  const records =
    await prisma.staff_attendance.findMany({
      where: {
        school_id: schoolId,

        staff_id: staffId,

        attendance_date: {
          gte: toDate(filters.from_date),
          lte: toDate(filters.to_date),
        },
      },

      orderBy: {
        attendance_date: "desc",
      },
    });

  return {
    staff,

    summary: summarizeAttendance(records),

    records,
  };
}