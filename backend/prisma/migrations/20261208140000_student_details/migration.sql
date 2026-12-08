-- Extra details captured by the Admin > Add Student form.
-- All columns are optional, so existing rows are not affected.

ALTER TABLE "school_erp"."students"
    ADD COLUMN "blood_group"         VARCHAR(5),
    ADD COLUMN "phone"               VARCHAR(30),
    ADD COLUMN "email"               VARCHAR(254),
    ADD COLUMN "address"             TEXT,
    ADD COLUMN "admission_date"      DATE,
    ADD COLUMN "previous_result"     VARCHAR(120),
    ADD COLUMN "previous_percentage" DECIMAL(5,2);

ALTER TABLE "school_erp"."students"
    ADD CONSTRAINT "students_previous_percentage_check"
    CHECK ("previous_percentage" IS NULL OR ("previous_percentage" >= 0 AND "previous_percentage" <= 100));
