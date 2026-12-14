BEGIN;

-- Fee structure amount-change requests
-- ------------------------------------------------------------------
-- An accountant cannot change the amounts of a saved fee structure on their own.
-- They send a request (with a reason) to the school admins; an admin approves or
-- rejects it. An approved request lets the accountant change the amounts once
-- (status -> used), within 7 days (status -> expired after that).
-- Admins change amounts directly, without a request.
--
-- Bills are not affected: student_fee_assignment_items and invoice_items copy the
-- amounts when they are created, so only students assigned afterwards get the new
-- amounts.
--
-- Additive only: one new table; no existing table or row is changed.

CREATE TABLE IF NOT EXISTS school_erp.fee_structure_edit_requests (
  id                   UUID         NOT NULL DEFAULT gen_random_uuid(),
  school_id            UUID         NOT NULL,
  fee_structure_id     UUID         NOT NULL,
  requested_by_user_id UUID         NOT NULL,
  reason               TEXT         NOT NULL,
  status               VARCHAR(20)  NOT NULL DEFAULT 'pending',
  decided_by_user_id   UUID,
  decided_at           TIMESTAMPTZ(6),
  decision_note        TEXT,
  expires_at           TIMESTAMPTZ(6),
  used_at              TIMESTAMPTZ(6),
  old_amounts          JSONB,
  new_amounts          JSONB,
  created_at           TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at           TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT fee_structure_edit_requests_pkey PRIMARY KEY (id),
  CONSTRAINT fee_structure_edit_requests_school_id_id_key UNIQUE (school_id, id),

  CONSTRAINT fee_structure_edit_requests_status_check
    CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled', 'used', 'expired')),

  CONSTRAINT fee_structure_edit_requests_reason_check
    CHECK (length(btrim(reason)) > 0),

  CONSTRAINT fee_structure_edit_requests_school_fkey
    FOREIGN KEY (school_id) REFERENCES school_erp.schools (id)
    ON DELETE CASCADE ON UPDATE NO ACTION,

  CONSTRAINT fee_structure_edit_requests_structure_fkey
    FOREIGN KEY (school_id, fee_structure_id) REFERENCES school_erp.fee_structures (school_id, id)
    ON DELETE NO ACTION ON UPDATE NO ACTION,

  CONSTRAINT fee_structure_edit_requests_requester_fkey
    FOREIGN KEY (school_id, requested_by_user_id) REFERENCES school_erp.users (school_id, id)
    ON DELETE NO ACTION ON UPDATE NO ACTION,

  CONSTRAINT fee_structure_edit_requests_decider_fkey
    FOREIGN KEY (school_id, decided_by_user_id) REFERENCES school_erp.users (school_id, id)
    ON DELETE NO ACTION ON UPDATE NO ACTION
);

-- At most one open (pending or approved) request per fee structure
CREATE UNIQUE INDEX IF NOT EXISTS fee_structure_edit_requests_open_key
  ON school_erp.fee_structure_edit_requests (school_id, fee_structure_id)
  WHERE status IN ('pending', 'approved');

CREATE INDEX IF NOT EXISTS fee_structure_edit_requests_status_idx
  ON school_erp.fee_structure_edit_requests (school_id, status, created_at DESC);

COMMIT;
