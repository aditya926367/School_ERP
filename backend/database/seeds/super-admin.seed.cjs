const bcrypt = require("bcryptjs");
async function main() {
  const url = new URL(process.env.DATABASE_URL);
  if (
    url.hostname !==
    "schoolerp.cnw4q0qgotbf.ap-southeast-2.rds.amazonaws.com" ||
    url.pathname !== "/school_erp"
  ) {
    throw new Error("Unexpected database target.");
  }
  const password = process.env.SEED_SA_PASSWORD;
  if (
    !password ||
    password.length < 12 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    throw new Error("Invalid password length.");
  }
  const hash = await bcrypt.hash(password, 12);
  const sql = `
BEGIN;
SET LOCAL lock_timeout = '15s';
SET LOCAL statement_timeout = '60s';
LOCK TABLE school_erp.super_admins
IN SHARE ROW EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM school_erp.super_admins
    WHERE LOWER(username) = 'superadmin'
       OR LOWER(email) = 'superadmin@gmail.com'
  ) THEN
    RAISE EXCEPTION 'Super Admin account already exists';
  END IF;
END $$;
INSERT INTO school_erp.super_admins (
  username,
  email,
  full_name,
  password_hash,
  status
)
VALUES (
  'superadmin',
  'superadmin@gmail.com',
  'ADEE Tech Administrator',
  '${hash}',
  'active'
);
COMMIT;
`;
  process.stdout.write(sql);
}
main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});