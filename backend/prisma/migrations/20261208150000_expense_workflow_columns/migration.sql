BEGIN;

-- Expense workflow columns
-- ------------------------------------------------------------------
-- expense.service.ts, the finance dashboard and the finance reports read
-- and write these columns, but they were never added to the database.
--
-- Existing rows keep NULL in every new column. Their real submission,
-- approval, payment and creation times are unknown, so none are invented.
-- Reports already use COALESCE(payment_date, expense_date), so existing
-- paid expenses keep reporting on their expense_date.
--
-- Additive only: no column is dropped, renamed or retyped, and no
-- existing value is changed.

-- 1. Columns (nullable, no default yet, so existing rows stay NULL)
ALTER TABLE school_erp.expenses
  ADD COLUMN IF NOT EXISTS submitted_at         TIMESTAMPTZ(6),
  ADD COLUMN IF NOT EXISTS approved_by_user_id  UUID,
  ADD COLUMN IF NOT EXISTS approved_at          TIMESTAMPTZ(6),
  ADD COLUMN IF NOT EXISTS paid_by_user_id      UUID,
  ADD COLUMN IF NOT EXISTS paid_at              TIMESTAMPTZ(6),
  ADD COLUMN IF NOT EXISTS payment_date         DATE,
  ADD COLUMN IF NOT EXISTS cancelled_by_user_id UUID,
  ADD COLUMN IF NOT EXISTS cancelled_at         TIMESTAMPTZ(6),
  ADD COLUMN IF NOT EXISTS cancellation_reason  TEXT,
  ADD COLUMN IF NOT EXISTS created_at           TIMESTAMPTZ(6),
  ADD COLUMN IF NOT EXISTS updated_at           TIMESTAMPTZ(6);

-- 2. Defaults for rows created from now on (existing rows are not touched)
ALTER TABLE school_erp.expenses
  ALTER COLUMN created_at SET DEFAULT CURRENT_TIMESTAMP,
  ALTER COLUMN updated_at SET DEFAULT CURRENT_TIMESTAMP;

-- 3. Users must belong to the same school (same pattern as recorded_by_user_id)
ALTER TABLE school_erp.expenses
  ADD CONSTRAINT expenses_approved_by_user_fkey
    FOREIGN KEY (school_id, approved_by_user_id)
    REFERENCES school_erp.users (school_id, id)
    ON DELETE NO ACTION ON UPDATE NO ACTION,
  ADD CONSTRAINT expenses_paid_by_user_fkey
    FOREIGN KEY (school_id, paid_by_user_id)
    REFERENCES school_erp.users (school_id, id)
    ON DELETE NO ACTION ON UPDATE NO ACTION,
  ADD CONSTRAINT expenses_cancelled_by_user_fkey
    FOREIGN KEY (school_id, cancelled_by_user_id)
    REFERENCES school_erp.users (school_id, id)
    ON DELETE NO ACTION ON UPDATE NO ACTION;

-- 4. Allowed workflow statuses (same list as expense.validation.ts).
--    NOT VALID: checked for new and updated rows only; existing rows are
--    validated separately after confirming their status values.
ALTER TABLE school_erp.expenses
  ADD CONSTRAINT expenses_workflow_status_check
    CHECK (status IN ('draft', 'submitted', 'approved', 'paid', 'cancelled'))
    NOT VALID;

-- 5. Lookup index for status and date filters (dashboard, reports, list)
CREATE INDEX IF NOT EXISTS expenses_school_status_date_idx
  ON school_erp.expenses (school_id, status, expense_date);

COMMIT;
