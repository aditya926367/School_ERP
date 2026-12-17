import { Prisma } from "@prisma/client";

import prisma from "../lib/prisma";

import {
  StudentError,
} from "./student.service";

import type {
  CreateCategoryInput,
  UpdateCategoryInput,
  CreateAuthorInput,
  UpdateAuthorInput,
  CreatePublisherInput,
  UpdatePublisherInput,
  CatalogQueryInput,
  CategoryQueryInput,
} from "../validations/library/library-catalog.validation";

// ==========================================
// LIBRARY ACTOR
// ==========================================

export interface LibraryActor {
  schoolId: string;
  userId: string;
  roles: string[];
}

// ==========================================
// LIBRARY ACCESS CONTROL
// ==========================================

export function requireLibraryAccess(
  actor: LibraryActor
) {

  if (
    !actor.roles.includes("admin") &&
    !actor.roles.includes("librarian")
  ) {

    throw new StudentError(
      403,
      "Library management access required"
    );
  }
}

// ==========================================
// TABLE CONFIGURATION
// ==========================================

type CatalogType =
  | "category"
  | "author"
  | "publisher";

const catalogTables = {

  category: Prisma.sql`
    school_erp.library_categories
  `,

  author: Prisma.sql`
    school_erp.library_authors
  `,

  publisher: Prisma.sql`
    school_erp.library_publishers
  `,
};

interface CatalogRecord {
  id: string;
  school_id: string;
  name: string;
}

type CatalogFilters =
  CatalogQueryInput & {
    status?: "active" | "inactive";
  };

// ==========================================
// REQUIRE EXISTING RECORD
// ==========================================

async function requireCatalogRecord(
  tx: Prisma.TransactionClient,
  actor: LibraryActor,
  type: CatalogType,
  id: string,
  lock = false
) {

  const rows = await tx.$queryRaw<
    CatalogRecord[]
  >(
    Prisma.sql`

      SELECT *

      FROM ${catalogTables[type]}

      WHERE school_id = ${actor.schoolId}::uuid

      AND id = ${id}::uuid

      ${lock
        ? Prisma.sql`FOR UPDATE`
        : Prisma.empty}

    `
  );

  if (!rows[0]) {

    throw new StudentError(
      404,
      `${type} not found`
    );
  }

  return rows[0];
}

// ==========================================
// CHECK DUPLICATE NAME
// ==========================================

async function checkDuplicateName(
  tx: Prisma.TransactionClient,
  actor: LibraryActor,
  type: CatalogType,
  name: string,
  excludeId?: string
) {

  const exclude = excludeId

    ? Prisma.sql`
        AND id <> ${excludeId}::uuid
      `

    : Prisma.empty;

  const rows = await tx.$queryRaw<
    { id: string }[]
  >(
    Prisma.sql`

      SELECT id

      FROM ${catalogTables[type]}

      WHERE school_id = ${actor.schoolId}::uuid

      AND LOWER(name) = LOWER(${name})

      ${exclude}

      LIMIT 1

    `
  );

  if (rows.length) {

    throw new StudentError(
      409,
      `${type} name already exists`
    );
  }
}

// ==========================================
// COMMON LIST FUNCTION
// ==========================================

async function listCatalog(
  actor: LibraryActor,
  type: CatalogType,
  filters: CatalogFilters
) {

  requireLibraryAccess(actor);

  const conditions: Prisma.Sql[] = [

    Prisma.sql`
      c.school_id = ${actor.schoolId}::uuid
    `,
  ];

  if (
    type === "category" &&
    filters.status
  ) {

    conditions.push(
      Prisma.sql`
        c.status = ${filters.status}
      `
    );
  }

  if (filters.search) {

    const search = `%${filters.search}%`;

    const searchFields: Prisma.Sql[] = [

      Prisma.sql`
        c.name ILIKE ${search}
      `,
    ];

    if (type === "category") {

      searchFields.push(
        Prisma.sql`
          c.description ILIKE ${search}
        `
      );
    }

    if (type === "author") {

      searchFields.push(
        Prisma.sql`
          c.country ILIKE ${search}
        `
      );
    }

    if (type === "publisher") {

      searchFields.push(
        Prisma.sql`
          c.email ILIKE ${search}
        `,

        Prisma.sql`
          c.phone ILIKE ${search}
        `
      );
    }

    conditions.push(
      Prisma.sql`
        (${Prisma.join(searchFields, " OR ")})
      `
    );
  }

  const where = Prisma.join(
    conditions,
    " AND "
  );

  const offset =
    (filters.page - 1) * filters.limit;

  const bookCountQuery =
    type === "author"

      ? Prisma.sql`

          SELECT COUNT(*)::integer

          FROM school_erp.library_book_authors b

          WHERE b.school_id = c.school_id

          AND b.author_id = c.id

        `

      : type === "category"

        ? Prisma.sql`

            SELECT COUNT(*)::integer

            FROM school_erp.library_books b

            WHERE b.school_id = c.school_id

            AND b.category_id = c.id

          `

        : Prisma.sql`

            SELECT COUNT(*)::integer

            FROM school_erp.library_books b

            WHERE b.school_id = c.school_id

            AND b.publisher_id = c.id

          `;

  return prisma.$transaction(

    async (tx) => {

      const records =
        await tx.$queryRaw(
          Prisma.sql`

            SELECT

              c.*,

              (${bookCountQuery})
                AS book_count

            FROM ${catalogTables[type]} c

            WHERE ${where}

            ORDER BY
              LOWER(c.name),
              c.id

            LIMIT ${filters.limit}

            OFFSET ${offset}

          `
        );

      const counts =
        await tx.$queryRaw<
          { total: number }[]
        >(
          Prisma.sql`

            SELECT
              COUNT(*)::integer AS total

            FROM ${catalogTables[type]} c

            WHERE ${where}

          `
        );

      const total =
        counts[0]?.total ?? 0;

      return {

        records,

        pagination: {

          page: filters.page,

          limit: filters.limit,

          total,

          totalPages: Math.ceil(
            total / filters.limit
          ),
        },
      };
    },

    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// ==========================================
// COMMON UPDATE FUNCTION
// ==========================================

async function updateCatalog(
  actor: LibraryActor,
  type: CatalogType,
  id: string,
  updates: Prisma.Sql[],
  newName?: string
) {

  requireLibraryAccess(actor);

  if (!updates.length) {

    throw new StudentError(
      400,
      "No update fields provided"
    );
  }

  return prisma.$transaction(

    async (tx) => {

      await requireCatalogRecord(
        tx,
        actor,
        type,
        id,
        true
      );

      if (newName !== undefined) {

        await checkDuplicateName(
          tx,
          actor,
          type,
          newName,
          id
        );
      }

      const rows =
        await tx.$queryRaw<
          CatalogRecord[]
        >(
          Prisma.sql`

            UPDATE ${catalogTables[type]}

            SET ${Prisma.join(updates, ", ")}

            WHERE school_id =
              ${actor.schoolId}::uuid

            AND id = ${id}::uuid

            RETURNING *

          `
        );

      return rows[0]!;
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

// ==========================================
// CATEGORY MANAGEMENT
// ==========================================

export async function createCategory(
  actor: LibraryActor,
  data: CreateCategoryInput
) {

  requireLibraryAccess(actor);

  return prisma.$transaction(

    async (tx) => {

      await checkDuplicateName(
        tx,
        actor,
        "category",
        data.name
      );

      const rows =
        await tx.$queryRaw<
          CatalogRecord[]
        >(
          Prisma.sql`

            INSERT INTO school_erp.library_categories (

              school_id,

              name,

              description,

              status
            )

            VALUES (

              ${actor.schoolId}::uuid,

              ${data.name},

              ${data.description ?? null},

              'active'
            )

            RETURNING *

          `
        );

      return rows[0]!;
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

export async function getCategories(
  actor: LibraryActor,
  filters: CategoryQueryInput
) {

  return listCatalog(
    actor,
    "category",
    filters
  );
}

export async function getCategoryById(
  actor: LibraryActor,
  id: string
) {

  requireLibraryAccess(actor);

  return requireCatalogRecord(
    prisma,
    actor,
    "category",
    id
  );
}

export async function updateCategory(
  actor: LibraryActor,
  id: string,
  data: UpdateCategoryInput
) {

  const updates: Prisma.Sql[] = [];

  if (data.name !== undefined) {

    updates.push(
      Prisma.sql`
        name = ${data.name}
      `
    );
  }

  if (data.description !== undefined) {

    updates.push(
      Prisma.sql`
        description = ${data.description}
      `
    );
  }

  return updateCatalog(
    actor,
    "category",
    id,
    updates,
    data.name
  );
}

export async function updateCategoryStatus(
  actor: LibraryActor,
  id: string,
  status: "active" | "inactive"
) {

  return updateCatalog(

    actor,

    "category",

    id,

    [
      Prisma.sql`
        status = ${status}
      `,
    ]
  );
}

// ==========================================
// AUTHOR MANAGEMENT
// ==========================================

export async function createAuthor(
  actor: LibraryActor,
  data: CreateAuthorInput
) {

  requireLibraryAccess(actor);

  return prisma.$transaction(

    async (tx) => {

      // Same rule as categories: one name per school, ignoring letter case.
      await checkDuplicateName(
        tx,
        actor,
        "author",
        data.name
      );

      const rows =
        await tx.$queryRaw<
          CatalogRecord[]
        >(
          Prisma.sql`
            INSERT INTO school_erp.library_authors (
              school_id,
              name,
              country
            )
            VALUES (
              ${actor.schoolId}::uuid,
              ${data.name},
              ${data.country ?? null}
            )
            RETURNING *
          `
        );

      return rows[0]!;
    },
    {
      isolationLevel: "Serializable",
    }
  );
}

export async function getAuthors(
  actor: LibraryActor,
  filters: CatalogQueryInput
) {

  return listCatalog(
    actor,
    "author",
    filters
  );
}

export async function getAuthorById(
  actor: LibraryActor,
  id: string
) {

  requireLibraryAccess(actor);

  return requireCatalogRecord(
    prisma,
    actor,
    "author",
    id
  );
}

export async function updateAuthor(
  actor: LibraryActor,
  id: string,
  data: UpdateAuthorInput
) {

  const updates: Prisma.Sql[] = [];

  if (data.name !== undefined) {

    updates.push(
      Prisma.sql`
        name = ${data.name}
      `
    );
  }

  if (data.country !== undefined) {

    updates.push(
      Prisma.sql`
        country = ${data.country}
      `
    );
  }

  return updateCatalog(
    actor,
    "author",
    id,
    updates,
    data.name
  );
}

// ==========================================
// PUBLISHER MANAGEMENT
// ==========================================

export async function createPublisher(
  actor: LibraryActor,
  data: CreatePublisherInput
) {

  requireLibraryAccess(actor);

  return prisma.$transaction(

    async (tx) => {

      await checkDuplicateName(
        tx,
        actor,
        "publisher",
        data.name
      );

      const rows =
        await tx.$queryRaw<
          CatalogRecord[]
        >(
          Prisma.sql`

            INSERT INTO school_erp.library_publishers (

              school_id,

              name,

              email,

              phone,

              address
            )

            VALUES (

              ${actor.schoolId}::uuid,

              ${data.name},

              ${data.email?.toLowerCase() ?? null},

              ${data.phone ?? null},

              ${data.address ?? null}
            )

            RETURNING *

          `
        );

      return rows[0]!;
    },

    {
      isolationLevel: "Serializable",
    }
  );
}

export async function getPublishers(
  actor: LibraryActor,
  filters: CatalogQueryInput
) {

  return listCatalog(
    actor,
    "publisher",
    filters
  );
}

export async function getPublisherById(
  actor: LibraryActor,
  id: string
) {

  requireLibraryAccess(actor);

  return requireCatalogRecord(
    prisma,
    actor,
    "publisher",
    id
  );
}

export async function updatePublisher(
  actor: LibraryActor,
  id: string,
  data: UpdatePublisherInput
) {

  const updates: Prisma.Sql[] = [];

  if (data.name !== undefined) {

    updates.push(
      Prisma.sql`
        name = ${data.name}
      `
    );
  }

  if (data.email !== undefined) {

    updates.push(
      Prisma.sql`
        email = ${data.email?.toLowerCase() ?? null}
      `
    );
  }

  if (data.phone !== undefined) {

    updates.push(
      Prisma.sql`
        phone = ${data.phone}
      `
    );
  }

  if (data.address !== undefined) {

    updates.push(
      Prisma.sql`
        address = ${data.address}
      `
    );
  }

  return updateCatalog(
    actor,
    "publisher",
    id,
    updates,
    data.name
  );
}