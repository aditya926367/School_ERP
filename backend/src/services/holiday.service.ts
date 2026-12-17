import { Prisma } from "@prisma/client";
import prisma from "../lib/prisma";

import { HOLIDAY_TYPES } from "../validations/admin/holiday.validation";
import type {
  CreateHolidayInput,
  UpdateHolidayInput,
  HolidayQueryInput,
} from "../validations/admin/holiday.validation";

export class HolidayError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string
  ) {
    super(message);
    this.name = "HolidayError";
  }
}

// Convert date string to UTC date
function toDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

// Validate holiday dates and academic year
async function validateAcademicYear(
  tx: Prisma.TransactionClient,
  schoolId: string,
  academicYearId: string,
  startDate: Date,
  endDate: Date
) {
  const academicYear = await tx.academic_years.findUnique({
    where: {
      school_id_id: {
        school_id: schoolId,
        id: academicYearId,
      },
    },
  });

  if (!academicYear) {
    throw new HolidayError(404, "Academic year not found");
  }

  if (endDate < startDate) {
    throw new HolidayError(
      400,
      "End date cannot be before holiday date"
    );
  }

  if (
    startDate < academicYear.start_date ||
    endDate > academicYear.end_date
  ) {
    throw new HolidayError(
      400,
      "Holiday dates must be within the academic year"
    );
  }
}

// Get all holidays
export async function getHolidays(
  schoolId: string,
  filters: HolidayQueryInput
) {
  const where: Prisma.holidaysWhereInput = {
    school_id: schoolId,
  };

  if (filters.academic_year_id) {
    where.academic_year_id = filters.academic_year_id;
  }

  if (filters.holiday_type) {
    where.holiday_type = filters.holiday_type;
  }

  if (filters.to_date) {
    where.holiday_date = {
      lte: toDate(filters.to_date),
    };
  }

  if (filters.from_date) {
    const fromDate = toDate(filters.from_date);

    where.OR = [
      {
        end_date: {
          gte: fromDate,
        },
      },
      {
        end_date: null,
        holiday_date: {
          gte: fromDate,
        },
      },
    ];
  }

  return prisma.holidays.findMany({
    where,

    include: {
      academic_years: {
        select: {
          id: true,
          name: true,
          is_current: true,
        },
      },
    },

    orderBy: [
      {
        holiday_date: "asc",
      },
      {
        title: "asc",
      },
    ],
  });
}

// Get single holiday
export async function getHolidayById(
  schoolId: string,
  holidayId: string
) {
  const holiday = await prisma.holidays.findUnique({
    where: {
      school_id_id: {
        school_id: schoolId,
        id: holidayId,
      },
    },

    include: {
      academic_years: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  });

  if (!holiday) {
    throw new HolidayError(404, "Holiday not found");
  }

  return holiday;
}

// Create holiday
export async function createHoliday(
  schoolId: string,
  data: CreateHolidayInput
) {
  return prisma.$transaction(
    async (tx) => {
      const startDate = toDate(data.holiday_date);

      const endDate = data.end_date
        ? toDate(data.end_date)
        : startDate;

      await validateAcademicYear(
        tx,
        schoolId,
        data.academic_year_id,
        startDate,
        endDate
      );

      return tx.holidays.create({
        data: {
          school_id: schoolId,
          title: data.title,
          holiday_date: startDate,
          end_date: data.end_date ? endDate : null,
          holiday_type: data.holiday_type,
          description: data.description,
          academic_year_id: data.academic_year_id,
        },
      });
    },
    {
      isolationLevel:
        Prisma.TransactionIsolationLevel.Serializable,
      // remote database: allow more than the 5s default
      timeout: 30000,
      maxWait: 10000,
    }
  );
}

// Update holiday
export async function updateHoliday(
  schoolId: string,
  holidayId: string,
  data: UpdateHolidayInput
) {
  return prisma.$transaction(
    async (tx) => {
      const existing = await tx.holidays.findUnique({
        where: {
          school_id_id: {
            school_id: schoolId,
            id: holidayId,
          },
        },
      });

      if (!existing) {
        throw new HolidayError(404, "Holiday not found");
      }

      const startDate = data.holiday_date
        ? toDate(data.holiday_date)
        : existing.holiday_date;

      const storedEndDate =
        data.end_date === undefined
          ? existing.end_date
          : data.end_date === null
            ? null
            : toDate(data.end_date);

      const endDate = storedEndDate ?? startDate;

      const academicYearId =
        data.academic_year_id ?? existing.academic_year_id;

      if (!academicYearId) {
        throw new HolidayError(
          400,
          "Academic year is required"
        );
      }

      await validateAcademicYear(
        tx,
        schoolId,
        academicYearId,
        startDate,
        endDate
      );

      return tx.holidays.update({
        where: {
          school_id_id: {
            school_id: schoolId,
            id: holidayId,
          },
        },

        data: {
          title: data.title,
          holiday_date: startDate,
          end_date: storedEndDate,
          holiday_type: data.holiday_type,
          description: data.description,
          academic_year_id: academicYearId,
        },
      });
    },
    {
      isolationLevel:
        Prisma.TransactionIsolationLevel.Serializable,
      // remote database: allow more than the 5s default
      timeout: 30000,
      maxWait: 10000,
    }
  );
}

// Delete holiday
export async function deleteHoliday(
  schoolId: string,
  holidayId: string
) {
  const result = await prisma.holidays.deleteMany({
    where: {
      id: holidayId,
      school_id: schoolId,
    },
  });

  if (result.count === 0) {
    throw new HolidayError(404, "Holiday not found");
  }
}
// Dropdown data for the Academic Calendar page
export async function getHolidayOptions(schoolId: string) {
  const years = await prisma.academic_years.findMany({
    where: { school_id: schoolId },
    select: {
      id: true,
      name: true,
      start_date: true,
      end_date: true,
      is_current: true,
      status: true,
    },
    orderBy: { start_date: "desc" },
  });

  return {
    academic_years: years.map((y) => ({
      ...y,
      start_date: y.start_date.toISOString().slice(0, 10),
      end_date: y.end_date.toISOString().slice(0, 10),
    })),
    holiday_types: HOLIDAY_TYPES,
  };
}
