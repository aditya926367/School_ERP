const { Client } = require("pg");
const fs = require("fs");
const groups = [
  {
    category: "Core Modules",
    type: "core",
    entries: [
      ["SCHOOL_PROFILE", "School Profile"],
      ["USER_MANAGEMENT", "User Management"],
      ["ACADEMIC_YEAR", "Academic Years"],
      ["CLASS_SECTION", "Classes & Sections"],
      ["SUBJECT", "Subjects"],
      ["STUDENT", "Students"],
      ["STAFF", "Staff"],
      ["PARENT", "Parents"],
      ["AUDIT_LOG", "Audit Logs"],
      ["SYSTEM_SETTINGS", "System Settings"]
    ]
  },
  {
    category: "Academics & Attendance",
    type: "optional",
    entries: [
      ["ADMISSION", "Admissions"],
      ["ATTENDANCE", "Student Attendance"],
      ["STAFF_ATTENDANCE", "Staff Attendance"],
      ["TIMETABLE", "Timetable"],
      ["HOMEWORK", "Homework"],
      ["EXAMINATION", "Examination"],
      ["HOLIDAY", "Holiday Calendar"]
    ]
  },
  {
    category: "Finance & Library",
    type: "optional",
    entries: [
      ["FEES", "Fees Management"],
      ["EXPENSE", "Expenses"],
      ["PAYROLL", "Payroll"],
      ["LIBRARY", "Library Management"]
    ]
  },
  {
    category: "Communication",
    type: "optional",
    entries: [
      ["ANNOUNCEMENT", "Announcements"],
      ["NOTICE", "Notices"],
      ["MESSAGING", "Messaging"],
      ["NOTIFICATION", "Notifications"]
    ]
  },
  {
    category: "Certificates & Reports",
    type: "optional",
    entries: [
      ["CERTIFICATE", "Certificates"],
      ["AWARD", "Awards"],
      ["ACADEMIC_REPORTS", "Academic Reports"],
      ["ATTENDANCE_REPORTS", "Attendance Reports"],
      ["FINANCE_REPORTS", "Finance Reports"]
    ]
  },
  {
    category: "Future Modules",
    type: "future",
    entries: [
      ["TRANSPORT", "Transport"],
      ["HOSTEL", "Hostel"],
      ["AI_ASSISTANT", "AI Assistant"],
      ["BIOMETRIC", "Biometric Attendance"],
      ["ONLINE_PAYMENT", "Online Payment"],
      ["SMS", "SMS Integration"],
      ["WHATSAPP", "WhatsApp Integration"],
      ["ONLINE_CLASS", "Online Classes"]
    ]
  }
];
const features = groups.flatMap(group =>
  group.entries.map(([code, name]) => ({
    code,
    name,
    category: group.category,
    isCore: group.type === "core",
    isAvailable: group.type !== "future",
    defaultEnabled: group.type !== "future"
  }))
).map((feature, index) => ({
  ...feature,
  displayOrder: (index + 1) * 10
}));
async function main() {
  let stage = "Validate feature catalogue";
  let client;
  let connected = false;
  let transaction = false;
  try {
    if (
      features.length !== 38 ||
      new Set(features.map(f => f.code)).size !== 38
    ) {
      throw new Error("Invalid feature catalogue.");
    }
    stage = "Configure AWS connection";
    const url = new URL(process.env.DATABASE_URL);
    if (
      url.hostname !==
      "schoolerp.cnw4q0qgotbf.ap-southeast-2.rds.amazonaws.com" ||
      url.pathname !== "/school_erp"
    ) {
      throw new Error("Unexpected database target.");
    }
    for (const key of [
      "ssl", "sslmode", "sslcert",
      "sslkey", "sslrootcert",
      "connect_timeout"
    ]) {
      url.searchParams.delete(key);
    }
    client = new Client({
      connectionString: url.toString(),
      ssl: {
        ca: fs.readFileSync(
          process.env.RDS_CA_FILE,
          "utf8"
        ),
        rejectUnauthorized: true
      },
      connectionTimeoutMillis: 60000,
      keepAlive: true,
      application_name: "school_erp_feature_seed"
    });
    stage = "Connect to AWS PostgreSQL";
    console.log("[CONNECTING] AWS PostgreSQL");
    await client.connect();
    connected = true;
    console.log("[PASS] AWS connected");
    stage = "Verify migrations";
    const migrations = await client.query(`
      SELECT migration_name
      FROM public._prisma_migrations
      WHERE finished_at IS NOT NULL
      AND rolled_back_at IS NULL
    `);
    const applied = new Set(
      migrations.rows.map(r => r.migration_name)
    );
    for (const name of [
      "0_init",
      "20261204120000_reconcile_existing_database",
      "20261204123000_platform_enhancements"
    ]) {
      if (!applied.has(name)) {
        throw new Error("Pending migration: " + name);
      }
    }
    const count = await client.query(`
      SELECT COUNT(*)::int AS total
      FROM information_schema.tables
      WHERE table_schema = 'school_erp'
      AND table_type = 'BASE TABLE'
    `);
    if (count.rows[0].total !== 98) {
      throw new Error("Expected 98 database tables.");
    }
    console.log("[PASS] All migrations verified");
    console.log("[PASS] 98 database tables");
    stage = "Begin seed transaction";
    await client.query("BEGIN");
    transaction = true;
    await client.query(
      "SET LOCAL lock_timeout = '15s'"
    );
    await client.query(
      "SET LOCAL statement_timeout = '60s'"
    );
    stage = "Insert 38 product features";
    console.log("[SEEDING] Product features");
    const payload = features.map(f => ({
      feature_code: f.code,
      feature_name: f.name,
      category: f.category,
      is_core: f.isCore,
      is_available: f.isAvailable,
      default_enabled: f.defaultEnabled,
      display_order: f.displayOrder
    }));
    // Insert all features in a single database query.
    const inserted = await client.query(`
      INSERT INTO school_erp.product_features (
        feature_code,
        feature_name,
        category,
        is_core,
        is_available,
        default_enabled,
        display_order
      )
      SELECT
        feature_code,
        feature_name,
        category,
        is_core,
        is_available,
        default_enabled,
        display_order
      FROM jsonb_to_recordset($1::jsonb) AS x(
        feature_code text,
        feature_name text,
        category text,
        is_core boolean,
        is_available boolean,
        default_enabled boolean,
        display_order integer
      )
      ON CONFLICT (feature_code) DO NOTHING
    `, [JSON.stringify(payload)]);
    stage = "Verify product catalogue";
    const result = await client.query(`
      SELECT
        feature_code,
        feature_name,
        category,
        is_core,
        is_available,
        default_enabled
      FROM school_erp.product_features
      WHERE feature_code = ANY($1::text[])
    `, [features.map(f => f.code)]);
    const stored = new Map(
      result.rows.map(row => [
        row.feature_code, row
      ])
    );
    for (const f of features) {
      const row = stored.get(f.code);
      if (
        !row ||
        row.feature_name !== f.name ||
        row.category !== f.category ||
        row.is_core !== f.isCore ||
        row.is_available !== f.isAvailable ||
        row.default_enabled !== f.defaultEnabled
      ) {
        throw new Error(
          "Existing feature mismatch: " + f.code
        );
      }
    }
    stage = "Commit seed transaction";
    await client.query("COMMIT");
    transaction = false;
    console.log("\n===== FEATURE SEED SUMMARY =====");
    console.log("Newly inserted:", inserted.rowCount);
    console.log("Existing preserved:", 38 - inserted.rowCount);
    console.log("Verified catalogue:", stored.size);
    console.log("Core features: 10");
    console.log("Optional features: 20");
    console.log("Future features: 8");
    console.log("\nSA-P02.2 COMPLETED");
  } catch (error) {
    if (connected && transaction) {
      try {
        await client.query("ROLLBACK");
        console.log("[ROLLBACK] Completed");
      } catch {
        console.log("[ROLLBACK] Connection unavailable");
      }
    }
    console.log("\n===== SEED ERROR DETAILS =====");
    console.log("Failed stage:", stage);
    console.log("Error:", error.message);
    console.log("Error code:", error.code || "N/A");
    process.exitCode = 1;
  } finally {
    if (client) {
      await client.end().catch(() => {});
    }
  }
}
main().catch(error => {
  console.log("Seed failed:", error.message);
  process.exitCode = 1;
});