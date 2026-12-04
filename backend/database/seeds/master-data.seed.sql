
BEGIN;
SET LOCAL lock_timeout = '15s';
SET LOCAL statement_timeout = '60s';
DO $$
BEGIN
  IF current_database() <> 'school_erp' THEN
    RAISE EXCEPTION 'Unexpected database';
  END IF;
  IF (
    SELECT COUNT(*)
    FROM information_schema.tables
    WHERE table_schema = 'school_erp'
      AND table_type = 'BASE TABLE'
  ) <> 98 THEN
    RAISE EXCEPTION 'Expected 98 database tables';
  END IF;
END $$;
INSERT INTO school_erp.master_categories (
  code,
  name,
  is_active
)
VALUES
('SCHOOL_TYPE', 'School Type', true),
('EDUCATION_BOARD', 'Education Board', true),
('ORGANIZATION_TYPE', 'Organization Type', true)
ON CONFLICT (code) DO NOTHING;
INSERT INTO school_erp.master_values (
  category_id,
  code,
  name,
  sort_order,
  is_active
)
SELECT
  c.id,
  v.code,
  v.name,
  v.sort_order,
  true
FROM (VALUES
  ('SCHOOL_TYPE', 'PRIVATE', 'Private', 10),
('SCHOOL_TYPE', 'GOVERNMENT', 'Government', 20),
('SCHOOL_TYPE', 'GOVERNMENT_AIDED', 'Government Aided', 30),
('EDUCATION_BOARD', 'CBSE', 'CBSE', 10),
('EDUCATION_BOARD', 'ICSE', 'ICSE', 20),
('EDUCATION_BOARD', 'STATE_BOARD', 'State Board', 30),
('EDUCATION_BOARD', 'IB', 'IB', 40),
('EDUCATION_BOARD', 'CAMBRIDGE', 'Cambridge', 50),
('EDUCATION_BOARD', 'OTHER', 'Other', 60),
('ORGANIZATION_TYPE', 'TRUST', 'Trust', 10),
('ORGANIZATION_TYPE', 'SOCIETY', 'Society', 20),
('ORGANIZATION_TYPE', 'COMPANY', 'Company', 30),
('ORGANIZATION_TYPE', 'INDIVIDUAL', 'Individual', 40),
('ORGANIZATION_TYPE', 'GOVERNMENT', 'Government', 50),
('ORGANIZATION_TYPE', 'OTHER', 'Other', 60)
) AS v(category_code, code, name, sort_order)
JOIN school_erp.master_categories c
  ON c.code = v.category_code
ON CONFLICT (category_id, code) DO NOTHING;
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM (VALUES
      ('SCHOOL_TYPE', 'School Type', true),
('EDUCATION_BOARD', 'Education Board', true),
('ORGANIZATION_TYPE', 'Organization Type', true)
    ) AS e(code, name, is_active)
    LEFT JOIN school_erp.master_categories c
      ON c.code = e.code
    WHERE c.id IS NULL
       OR c.name IS DISTINCT FROM e.name
       OR c.is_active IS DISTINCT FROM true
  ) THEN
    RAISE EXCEPTION 'Master category verification failed';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM (VALUES
      ('SCHOOL_TYPE', 'PRIVATE', 'Private', 10),
('SCHOOL_TYPE', 'GOVERNMENT', 'Government', 20),
('SCHOOL_TYPE', 'GOVERNMENT_AIDED', 'Government Aided', 30),
('EDUCATION_BOARD', 'CBSE', 'CBSE', 10),
('EDUCATION_BOARD', 'ICSE', 'ICSE', 20),
('EDUCATION_BOARD', 'STATE_BOARD', 'State Board', 30),
('EDUCATION_BOARD', 'IB', 'IB', 40),
('EDUCATION_BOARD', 'CAMBRIDGE', 'Cambridge', 50),
('EDUCATION_BOARD', 'OTHER', 'Other', 60),
('ORGANIZATION_TYPE', 'TRUST', 'Trust', 10),
('ORGANIZATION_TYPE', 'SOCIETY', 'Society', 20),
('ORGANIZATION_TYPE', 'COMPANY', 'Company', 30),
('ORGANIZATION_TYPE', 'INDIVIDUAL', 'Individual', 40),
('ORGANIZATION_TYPE', 'GOVERNMENT', 'Government', 50),
('ORGANIZATION_TYPE', 'OTHER', 'Other', 60)
    ) AS e(category_code, code, name, sort_order)
    LEFT JOIN school_erp.master_categories c
      ON c.code = e.category_code
    LEFT JOIN school_erp.master_values v
      ON v.category_id = c.id
      AND v.code = e.code
    WHERE v.id IS NULL
       OR v.name IS DISTINCT FROM e.name
       OR v.is_active IS DISTINCT FROM true
  ) THEN
    RAISE EXCEPTION 'Master value verification failed';
  END IF;
END $$;
COMMIT;
