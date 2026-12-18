-- Transport: drivers come from the school's staff, routes get from / to, distance and time.
--
-- 1. transport_vehicles.driver_staff_id: the bus's driver, picked from Admin > Staff
--    (the admin assigns it on Transport > Assign driver & route). A driver drives
--    one bus at a time. The old free-text driver_name / driver_phone stay for buses
--    added before this; the driver from staff is shown when one is set.
-- 2. transport_routes: start_point -> end_point, distance_km (one way) and
--    travel_minutes (one way), next to the existing stops / pickup / drop times.

BEGIN;

ALTER TABLE school_erp.transport_vehicles
  ADD COLUMN driver_staff_id UUID,
  ADD CONSTRAINT transport_vehicles_driver_fkey
    FOREIGN KEY (school_id, driver_staff_id) REFERENCES school_erp.staff (school_id, id);

CREATE UNIQUE INDEX transport_vehicles_driver_key
  ON school_erp.transport_vehicles (school_id, driver_staff_id)
  WHERE driver_staff_id IS NOT NULL;

ALTER TABLE school_erp.transport_routes
  ADD COLUMN start_point     VARCHAR(150),
  ADD COLUMN end_point       VARCHAR(150),
  ADD COLUMN distance_km     NUMERIC(7,1),
  ADD COLUMN travel_minutes  INTEGER,
  ADD CONSTRAINT transport_routes_distance_check CHECK (distance_km IS NULL OR distance_km >= 0),
  ADD CONSTRAINT transport_routes_travel_minutes_check
    CHECK (travel_minutes IS NULL OR travel_minutes BETWEEN 1 AND 600);

COMMIT;
