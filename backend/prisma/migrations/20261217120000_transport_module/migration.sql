BEGIN;

-- Transport module
-- ------------------------------------------------------------------
-- Buses, their daily running (km + fuel), every other bus expense
-- (tyres, puncture, oil, battery, service ...), bus routes and which
-- student travels on which route. Receipts / fuel slips are stored in
-- file_assets like every other upload.
--
-- Accountant + admin: buses, daily logs, expenses.
-- Admin only:         routes and student assignments.
-- Fuel cost + bus expenses are reported as transport outflow in the
-- finance report (finance-report.service.ts).
--
-- Additive only: new tables, plus the existing TRANSPORT feature flag
-- (seeded as a "future module", not available) is made available and on
-- by default. A super admin can still switch it off per school.

-- 1. Buses
CREATE TABLE school_erp.transport_vehicles (
  id                  UUID          NOT NULL DEFAULT gen_random_uuid(),
  school_id           UUID          NOT NULL,
  bus_no              INTEGER       NOT NULL,
  name                VARCHAR(100)  NOT NULL,
  model               VARCHAR(100),
  registration_no     VARCHAR(30)   NOT NULL,
  fuel_type           VARCHAR(20)   NOT NULL,
  seating_capacity    INTEGER,
  driver_name         VARCHAR(120),
  driver_phone        VARCHAR(20),
  status              VARCHAR(20)   NOT NULL DEFAULT 'active',
  created_by_user_id  UUID,
  created_at          TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT transport_vehicles_pkey PRIMARY KEY (id),
  CONSTRAINT transport_vehicles_school_id_id_key UNIQUE (school_id, id),
  CONSTRAINT transport_vehicles_bus_no_key UNIQUE (school_id, bus_no),
  CONSTRAINT transport_vehicles_registration_key UNIQUE (school_id, registration_no),
  CONSTRAINT transport_vehicles_bus_no_check CHECK (bus_no > 0),
  CONSTRAINT transport_vehicles_fuel_type_check
    CHECK (fuel_type IN ('petrol', 'diesel', 'cng', 'electric')),
  CONSTRAINT transport_vehicles_capacity_check
    CHECK (seating_capacity IS NULL OR seating_capacity > 0),
  CONSTRAINT transport_vehicles_status_check CHECK (status IN ('active', 'inactive')),
  CONSTRAINT transport_vehicles_school_fkey
    FOREIGN KEY (school_id) REFERENCES school_erp.schools (id) ON DELETE CASCADE,
  CONSTRAINT transport_vehicles_created_by_fkey
    FOREIGN KEY (school_id, created_by_user_id) REFERENCES school_erp.users (school_id, id)
);

-- 2. Daily running: odometer at start / end of the day and fuel filled
CREATE TABLE school_erp.transport_daily_logs (
  id                    UUID          NOT NULL DEFAULT gen_random_uuid(),
  school_id             UUID          NOT NULL,
  vehicle_id            UUID          NOT NULL,
  log_date              DATE          NOT NULL,
  opening_km            NUMERIC(10,1) NOT NULL,
  closing_km            NUMERIC(10,1) NOT NULL,
  distance_km           NUMERIC(10,1) GENERATED ALWAYS AS (closing_km - opening_km) STORED,
  fuel_litres           NUMERIC(8,2),
  fuel_cost             NUMERIC(12,2),
  fuel_receipt_file_id  UUID,
  notes                 TEXT,
  recorded_by_user_id   UUID,
  created_at            TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT transport_daily_logs_pkey PRIMARY KEY (id),
  CONSTRAINT transport_daily_logs_one_per_day UNIQUE (school_id, vehicle_id, log_date),
  CONSTRAINT transport_daily_logs_km_check CHECK (opening_km >= 0 AND closing_km >= opening_km),
  CONSTRAINT transport_daily_logs_fuel_check CHECK (
    (fuel_litres IS NULL AND fuel_cost IS NULL)
    OR (fuel_litres > 0 AND fuel_cost >= 0)
  ),
  CONSTRAINT transport_daily_logs_vehicle_fkey
    FOREIGN KEY (school_id, vehicle_id) REFERENCES school_erp.transport_vehicles (school_id, id),
  CONSTRAINT transport_daily_logs_receipt_fkey
    FOREIGN KEY (school_id, fuel_receipt_file_id) REFERENCES school_erp.file_assets (school_id, id),
  CONSTRAINT transport_daily_logs_recorded_by_fkey
    FOREIGN KEY (school_id, recorded_by_user_id) REFERENCES school_erp.users (school_id, id)
);

CREATE INDEX transport_daily_logs_date_idx
  ON school_erp.transport_daily_logs (school_id, log_date DESC);

-- 3. Every other bus expense, with its bill / slip
CREATE TABLE school_erp.transport_expenses (
  id                   UUID          NOT NULL DEFAULT gen_random_uuid(),
  school_id            UUID          NOT NULL,
  vehicle_id           UUID          NOT NULL,
  expense_date         DATE          NOT NULL,
  category             VARCHAR(30)   NOT NULL,
  amount               NUMERIC(12,2) NOT NULL,
  vendor               VARCHAR(150),
  bill_no              VARCHAR(80),
  description          TEXT,
  odometer_km          NUMERIC(10,1),
  receipt_file_id      UUID,
  recorded_by_user_id  UUID,
  created_at           TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT transport_expenses_pkey PRIMARY KEY (id),
  CONSTRAINT transport_expenses_amount_check CHECK (amount > 0),
  CONSTRAINT transport_expenses_odometer_check CHECK (odometer_km IS NULL OR odometer_km >= 0),
  CONSTRAINT transport_expenses_category_check CHECK (category IN (
    'fuel', 'tyre', 'puncture', 'engine_oil', 'battery', 'service', 'repair',
    'insurance', 'permit_tax', 'cleaning', 'driver', 'other'
  )),
  CONSTRAINT transport_expenses_vehicle_fkey
    FOREIGN KEY (school_id, vehicle_id) REFERENCES school_erp.transport_vehicles (school_id, id),
  CONSTRAINT transport_expenses_receipt_fkey
    FOREIGN KEY (school_id, receipt_file_id) REFERENCES school_erp.file_assets (school_id, id),
  CONSTRAINT transport_expenses_recorded_by_fkey
    FOREIGN KEY (school_id, recorded_by_user_id) REFERENCES school_erp.users (school_id, id)
);

CREATE INDEX transport_expenses_date_idx
  ON school_erp.transport_expenses (school_id, expense_date DESC);

-- 4. Routes (each served by one bus)
CREATE TABLE school_erp.transport_routes (
  id              UUID          NOT NULL DEFAULT gen_random_uuid(),
  school_id       UUID          NOT NULL,
  name            VARCHAR(120)  NOT NULL,
  vehicle_id      UUID,
  stops           TEXT,
  pickup_time     TIME,
  drop_time       TIME,
  status          VARCHAR(20)   NOT NULL DEFAULT 'active',
  created_at      TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT transport_routes_pkey PRIMARY KEY (id),
  CONSTRAINT transport_routes_school_id_id_key UNIQUE (school_id, id),
  CONSTRAINT transport_routes_name_key UNIQUE (school_id, name),
  CONSTRAINT transport_routes_status_check CHECK (status IN ('active', 'inactive')),
  CONSTRAINT transport_routes_school_fkey
    FOREIGN KEY (school_id) REFERENCES school_erp.schools (id) ON DELETE CASCADE,
  CONSTRAINT transport_routes_vehicle_fkey
    FOREIGN KEY (school_id, vehicle_id) REFERENCES school_erp.transport_vehicles (school_id, id)
);

-- 5. Which student travels on which route (one route per student)
CREATE TABLE school_erp.transport_student_assignments (
  id                   UUID          NOT NULL DEFAULT gen_random_uuid(),
  school_id            UUID          NOT NULL,
  student_id           UUID          NOT NULL,
  route_id             UUID          NOT NULL,
  stop_name            VARCHAR(120),
  assigned_by_user_id  UUID,
  assigned_at          TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT transport_student_assignments_pkey PRIMARY KEY (id),
  CONSTRAINT transport_student_assignments_student_key UNIQUE (school_id, student_id),
  CONSTRAINT transport_student_assignments_student_fkey
    FOREIGN KEY (school_id, student_id) REFERENCES school_erp.students (school_id, id),
  CONSTRAINT transport_student_assignments_route_fkey
    FOREIGN KEY (school_id, route_id) REFERENCES school_erp.transport_routes (school_id, id),
  CONSTRAINT transport_student_assignments_assigned_by_fkey
    FOREIGN KEY (school_id, assigned_by_user_id) REFERENCES school_erp.users (school_id, id)
);

CREATE INDEX transport_student_assignments_route_idx
  ON school_erp.transport_student_assignments (school_id, route_id);

-- 6. Make the Transport feature usable (on by default, per-school switch stays)
UPDATE school_erp.product_features
SET is_available = true,
    default_enabled = true,
    category = 'Finance & Library'
WHERE feature_code = 'TRANSPORT';

COMMIT;
