BEGIN;

-- Library fine types: overdue fines and damage / loss charges
-- ------------------------------------------------------------------
-- Until now a book issue could carry one fine only (the overdue fine,
-- created on return). Damage and loss charges are separate charges on the
-- same issue, so each fine row now has a type:
--   overdue  automatic late fine (all existing rows)
--   damage   charge for a book returned damaged (entered by staff)
--   loss     replacement charge for a book reported lost (entered by staff)
-- One fine per issue per type (prevents duplicate charges).
--
-- Additive: existing rows become 'overdue' with no other change; payments,
-- waivers, amounts and statuses are not touched. No row is deleted.

ALTER TABLE school_erp.library_book_fines
  ADD COLUMN IF NOT EXISTS fine_type           VARCHAR(20) NOT NULL DEFAULT 'overdue',
  ADD COLUMN IF NOT EXISTS remarks             TEXT,
  ADD COLUMN IF NOT EXISTS assessed_by_user_id UUID;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'library_fines_type_check'
    AND conrelid = 'school_erp.library_book_fines'::regclass
  ) THEN
    ALTER TABLE school_erp.library_book_fines
      ADD CONSTRAINT library_fines_type_check
      CHECK (fine_type IN ('overdue', 'damage', 'loss'));
  END IF;

  -- A damage or loss charge always has remarks and the user who entered it.
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'library_fines_penalty_details_check'
    AND conrelid = 'school_erp.library_book_fines'::regclass
  ) THEN
    ALTER TABLE school_erp.library_book_fines
      ADD CONSTRAINT library_fines_penalty_details_check
      CHECK (
        fine_type = 'overdue'
        OR (remarks IS NOT NULL AND assessed_by_user_id IS NOT NULL)
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'library_fines_assessed_by_fk'
    AND conrelid = 'school_erp.library_book_fines'::regclass
  ) THEN
    ALTER TABLE school_erp.library_book_fines
      ADD CONSTRAINT library_fines_assessed_by_fk
      FOREIGN KEY (school_id, assessed_by_user_id)
      REFERENCES school_erp.users (school_id, id)
      ON DELETE NO ACTION ON UPDATE NO ACTION;
  END IF;
END $$;

-- One fine per issue per type (replaces one fine per issue).
CREATE UNIQUE INDEX IF NOT EXISTS library_fines_issue_type_unique
  ON school_erp.library_book_fines (school_id, issue_id, fine_type);

DROP INDEX IF EXISTS school_erp.library_fines_issue_unique;

COMMIT;
