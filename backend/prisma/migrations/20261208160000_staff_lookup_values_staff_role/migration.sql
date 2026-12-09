-- Admin > Add Staff: each school keeps its own staff roles (Driver, Peon,
-- Cook, ...) in staff_lookup_values with category 'staff_role'.
-- Allow that category next to the Add Teacher ones.

ALTER TABLE "school_erp"."staff_lookup_values"
    DROP CONSTRAINT "staff_lookup_values_category_check";

ALTER TABLE "school_erp"."staff_lookup_values"
    ADD CONSTRAINT "staff_lookup_values_category_check"
        CHECK ("category" IN ('designation', 'department', 'qualification', 'staff_role'));
