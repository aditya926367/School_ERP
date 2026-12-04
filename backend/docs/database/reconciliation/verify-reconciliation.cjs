const { Client } = require("pg");
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const root = process.cwd();
const folder = path.join(
  root, "docs", "database", "reconciliation"
);
const config = JSON.parse(
  fs.readFileSync(
    path.join(folder, "comparison-config.json"),
    "utf8"
  ).replace(/^\uFEFF/, "")
);
if (
  config.host !== "127.0.0.1" ||
  Number(config.port) !== 5432 ||
  !/^erp_reconcile_ref_\d+$/.test(config.referenceDatabase)
) {
  throw new Error("Invalid local reference configuration.");
}
const testDB = "erp_reconcile_test_" + Date.now();
const quote = value =>
  '"' + value.replace(/"/g, '""') + '"';
function psql(database, args) {
  const result = spawnSync("psql", [
    "-X",
    "-h", "127.0.0.1",
    "-p", "5432",
    "-U", "postgres",
    "-d", database,
    "-w",
    "-v", "ON_ERROR_STOP=1",
    ...args
  ], {
    env: {
      ...process.env,
      PGSSLMODE: "prefer"
    },
    stdio: "inherit",
    windowsHide: true
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error("PostgreSQL execution failed.");
  }
}
async function catalog(database) {
  const client = new Client({
    host: "127.0.0.1",
    port: 5432,
    user: "postgres",
    password: process.env.PGPASSWORD,
    database,
    ssl: false
  });
  await client.connect();
  try {
    await client.query("BEGIN READ ONLY");
    await client.query(
      "SET LOCAL search_path = pg_catalog"
    );
    const tables = await client.query(`
      SELECT relname AS name
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'school_erp'
        AND c.relkind IN ('r', 'p')
      ORDER BY relname
    `);
    const columns = await client.query(`
      SELECT
        t.relname AS table_name,
        a.attname AS name,
        format_type(a.atttypid,a.atttypmod) AS type,
        a.attnotnull AS not_null,
        a.attidentity AS identity_type,
        a.attgenerated AS generated_type,
        pg_get_expr(d.adbin,d.adrelid) AS default_value
      FROM pg_attribute a
      JOIN pg_class t ON t.oid = a.attrelid
      JOIN pg_namespace n ON n.oid = t.relnamespace
      LEFT JOIN pg_attrdef d
        ON d.adrelid = t.oid
        AND d.adnum = a.attnum
      WHERE n.nspname = 'school_erp'
        AND t.relkind IN ('r','p')
        AND a.attnum > 0
        AND NOT a.attisdropped
      ORDER BY t.relname,a.attname
    `);
    const constraints = await client.query(`
      SELECT
        t.relname AS table_name,
        c.conname AS name,
        c.contype AS type,
        pg_get_constraintdef(c.oid) AS definition
      FROM pg_constraint c
      JOIN pg_class t ON t.oid = c.conrelid
      JOIN pg_namespace n ON n.oid = t.relnamespace
      WHERE n.nspname = 'school_erp'
        AND c.contype <> 'n'
      ORDER BY t.relname,c.conname
    `);
    const indexes = await client.query(`
      SELECT
        t.relname AS table_name,
        i.relname AS name,
        pg_get_indexdef(i.oid) AS definition
      FROM pg_index x
      JOIN pg_class i ON i.oid = x.indexrelid
      JOIN pg_class t ON t.oid = x.indrelid
      JOIN pg_namespace n ON n.oid = t.relnamespace
      WHERE n.nspname = 'school_erp'
      AND NOT EXISTS (
        SELECT 1
        FROM pg_constraint c
        WHERE c.conindid = i.oid
          AND c.contype IN ('p','u','x')
      )
      ORDER BY t.relname,i.relname
    `);
    const views = await client.query(`
      SELECT
        c.relname AS name,
        pg_get_viewdef(c.oid, false) AS definition
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'school_erp'
        AND c.relkind = 'v'
      ORDER BY c.relname
    `);
    const other = await client.query(`
      SELECT c.relname AS name, c.relkind::text AS kind
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'school_erp'
        AND c.relkind IN ('m','S','f')
      UNION ALL
      SELECT p.proname, 'function'
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'school_erp'
      UNION ALL
      SELECT t.tgname, 'trigger'
      FROM pg_trigger t
      JOIN pg_class c ON c.oid = t.tgrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'school_erp'
        AND NOT t.tgisinternal
      UNION ALL
      SELECT policyname, 'policy'
      FROM pg_policies
      WHERE schemaname = 'school_erp'
    `);
    await client.query("ROLLBACK");
    return {
      tables: tables.rows,
      columns: columns.rows,
      constraints: constraints.rows,
      indexes: indexes.rows,
      views: views.rows,
      other: other.rows
    };
  } finally {
    await client.end();
  }
}
function key(row) {
  return (row.table_name || "") + "." + row.name;
}
function compare(reference, actual, category) {
  const expected = new Map(
    reference.map(row => [key(row), row])
  );
  const current = new Map(
    actual.map(row => [key(row), row])
  );
  const missing = [];
  const differences = [];
  for (const [id, row] of expected) {
    if (!current.has(id)) {
      missing.push(row);
    } else if (
      JSON.stringify(row) !==
      JSON.stringify(current.get(id))
    ) {
      differences.push({
        category,
        name: id,
        expected: row,
        actual: current.get(id)
      });
    }
  }
  for (const [id, row] of current) {
    if (!expected.has(id)) {
      differences.push({
        category,
        name: id,
        unexpected: row
      });
    }
  }
  return { missing, differences };
}
async function main() {
  console.log("\n===== CREATE LOCAL TEST DATABASE =====");
  psql("postgres", [
    "-c",
    `CREATE DATABASE ${testDB} TEMPLATE template0;`
  ]);
  console.log("\n===== REPLAY ORIGINAL BASELINE =====");
  psql(testDB, [
    "--single-transaction",
    "-f",
    path.join(
      root,
      "prisma/migrations/0_init/migration.sql"
    )
  ]);
  const draft = path.join(
    folder,
    "reconcile_existing_database.sql"
  );
  console.log("\n===== TEST GENERATED RECONCILIATION =====");
  psql(testDB, [
    "--single-transaction", "-f", draft
  ]);
  const expected = await catalog(
    config.referenceDatabase
  );
  const actual = await catalog(testDB);
  if (expected.tables.length !== 87) {
    throw new Error("Expected 87 reference tables.");
  }
  if (expected.other.length || actual.other.length) {
    throw new Error(
      "Additional PostgreSQL object types require review."
    );
  }
  const results = {};
  for (const category of [
    "tables", "columns", "constraints",
    "indexes", "views"
  ]) {
    results[category] = compare(
      expected[category],
      actual[category],
      category
    );
  }
  fs.writeFileSync(
    path.join(folder, "catalog_comparison.json"),
    JSON.stringify(results, null, 2),
    "utf8"
  );
  // Restore UNIQUE constraints using matching indexes.
  const conversions = [];
  const uniqueConstraints =
    results.constraints.missing.filter(
      c => c.type === "u"
    );
  for (const c of uniqueConstraints) {
    const existing = actual.indexes.find(i =>
      i.table_name === c.table_name &&
      i.name === c.name
    );
    if (!existing) continue;
    const expectedColumns = c.definition.match(
      /^UNIQUE \((.+)\)$/
    );
    if (!expectedColumns) continue;
    const existingColumns = existing.definition.match(
      / USING btree \((.+)\)$/
    );
    if (
      !existing.definition.startsWith(
        "CREATE UNIQUE INDEX "
      ) ||
      !existingColumns ||
      expectedColumns[1] !== existingColumns[1]
    ) {
      throw new Error(
        "Unique index definition mismatch: " + c.name
      );
    }
    conversions.push({
      constraint: c,
      index: existing,
      sql:
        `ALTER TABLE school_erp.${quote(c.table_name)} ` +
        `ADD CONSTRAINT ${quote(c.name)} ` +
        `UNIQUE USING INDEX ${quote(existing.name)};`
    });
  }
  const convertedKeys = new Set(
    conversions.map(c => key(c.constraint))
  );
  results.constraints.missing =
    results.constraints.missing.filter(
      c => !convertedKeys.has(key(c))
    );
  results.indexes.differences =
    results.indexes.differences.filter(d =>
      !(
        d.unexpected &&
        convertedKeys.has(key(d.unexpected))
      )
    );
  console.log(
    "\nUnique constraint conversions:",
    conversions.length
  );
  // Restore timestamp precision and default definitions.
  const timestampCorrections = [];
  const defaultCorrections = [];
  const normalizeTimestamp = type =>
    type.replace(
      /^timestamp\(6\)( with(?:out)? time zone)$/,
      "timestamp$1"
    );
  const normalizeDefault = value => {
    if (
      value === "now()" ||
      value === "CURRENT_TIMESTAMP"
    ) {
      return "CURRENT_TIMESTAMP";
    }
    return value;
  };
  results.columns.differences =
    results.columns.differences.filter(d => {
      if (!d.expected || !d.actual) {
        return true;
      }
      const expected = d.expected;
      const actual = d.actual;
      const allowedTypes = [
        "timestamp with time zone",
        "timestamp(6) with time zone",
        "timestamp without time zone",
        "timestamp(6) without time zone"
      ];
      if (
        !allowedTypes.includes(expected.type) ||
        !allowedTypes.includes(actual.type)
      ) {
        return true;
      }
      const normalizedExpected = {
        ...expected,
        type: normalizeTimestamp(expected.type),
        default_value:
          normalizeDefault(expected.default_value)
      };
      const normalizedActual = {
        ...actual,
        type: normalizeTimestamp(actual.type),
        default_value:
          normalizeDefault(actual.default_value)
      };
      // Reject unrelated column differences.
      if (
        JSON.stringify(normalizedExpected) !==
        JSON.stringify(normalizedActual)
      ) {
        return true;
      }
      const target =
        `ALTER TABLE school_erp.${quote(expected.table_name)} ` +
        `ALTER COLUMN ${quote(expected.name)} `;
      if (expected.type !== actual.type) {
        timestampCorrections.push(
          target + `TYPE ${expected.type};`
        );
      }
      if (
        expected.default_value !== actual.default_value
      ) {
        defaultCorrections.push(
          target +
          `SET DEFAULT ${expected.default_value};`
        );
      }
      return false;
    });
  console.log(
    "Timestamp corrections:",
    timestampCorrections.length
  );
  console.log(
    "Default corrections:",
    defaultCorrections.length
  );
  // Save unresolved differences AFTER corrections.
  fs.writeFileSync(
    path.join(folder, "catalog_comparison.json"),
    JSON.stringify(results, null, 2),
    "utf8"
  );
  const differences = Object.values(results)
    .flatMap(result => result.differences);
  if (
    differences.length ||
    results.tables.missing.length ||
    results.columns.missing.length
  ) {
    console.dir(results, { depth: null });
    throw new Error(
      "Catalog mismatch. Review catalog_comparison.json."
    );
  }
  console.log("\n===== MISSING POSTGRESQL OBJECTS =====");
  console.log(
    "Constraints:", results.constraints.missing.length
  );
  console.log(
    "Indexes:", results.indexes.missing.length
  );
  console.log(
    "Views:", results.views.missing.length
  );
  const statements = [
    ...timestampCorrections,
    ...defaultCorrections,
    ...conversions.map(c => c.sql)
  ];
  function addConstraint(c) {
    statements.push(
      `ALTER TABLE school_erp.${quote(c.table_name)} ` +
      `ADD CONSTRAINT ${quote(c.name)} ` +
      `${c.definition};`
    );
  }
  // Non-foreign-key constraints first.
  for (const c of results.constraints.missing) {
    if (c.type !== "f") addConstraint(c);
  }
  // Indexes before dependent foreign keys.
  for (const i of results.indexes.missing) {
    statements.push(i.definition + ";");
  }
  for (const c of results.constraints.missing) {
    if (c.type === "f") addConstraint(c);
  }
  for (const v of results.views.missing) {
    statements.push(
      `CREATE VIEW school_erp.${quote(v.name)} AS\n` +
      v.definition.replace(/;\s*$/, "") + ";"
    );
  }
  const supplement = statements.join("\n\n");
  const supplementFile = path.join(
    folder,
    "postgresql_specific_objects.sql"
  );
  fs.writeFileSync(
    supplementFile, supplement + "\n", "utf8"
  );
  console.log("\n===== APPLY SUPPLEMENT LOCALLY =====");
  if (statements.length) {
    psql(testDB, [
      "--single-transaction",
      "-f", supplementFile
    ]);
  }
  console.log("\n===== FINAL CATALOG VERIFICATION =====");
  const final = await catalog(testDB);
  for (const category of [
    "tables", "columns", "constraints",
    "indexes", "views"
  ]) {
    const result = compare(
      expected[category],
      final[category],
      category
    );
    if (
      result.missing.length ||
      result.differences.length
    ) {
      console.dir(result, { depth: null });
      throw new Error(
        "Final catalog mismatch: " + category
      );
    }
    console.log("[PASS]", category);
  }
  // Save complete reconciliation SQL.
  const completed = path.join(
    folder,
    "reconciliation_complete.sql"
  );
  fs.writeFileSync(
    completed,
    "BEGIN;\n\n" +
    fs.readFileSync(draft, "utf8")
      .replace(/^\uFEFF/, "") +
    "\n\n" + supplement +
    "\n\nCOMMIT;\n",
    "utf8"
  );
  console.log("\n===== TEST PLATFORM ENHANCEMENTS =====");
  psql(testDB, [
    "-f",
    path.join(
      root,
      "prisma/migrations/" +
      "20261204123000_platform_enhancements/migration.sql"
    )
  ]);
  const upgraded = await catalog(testDB);
  if (upgraded.tables.length !== 98) {
    throw new Error(
      "Unexpected final table count: " +
      upgraded.tables.length
    );
  }
  console.log("[PASS] Final table count: 98");
  console.log("\n===== INSTALL RECONCILIATION =====");
  const destination = path.join(
    root,
    "prisma/migrations",
    "20261204120000_reconcile_existing_database"
  );
  if (fs.existsSync(destination)) {
    throw new Error(
      "Migration folder already exists. No overwrite."
    );
  }
  fs.mkdirSync(destination, { recursive: true });
  fs.copyFileSync(
    completed,
    path.join(destination, "migration.sql")
  );
  console.log("\nPROD-DB-06.6 COMPLETED");
  console.log("Migration installed.");
  console.log("Local test database:", testDB);
  console.log("AWS database unchanged.");
}
main().catch(error => {
  console.error("\nFAILED:", error.message);
  console.error("Local test database:", testDB);
  process.exitCode = 1;
});