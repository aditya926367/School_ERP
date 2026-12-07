-- Extra details captured by the Admin > Add Teacher form.
-- All columns are optional, so existing rows are not affected.

-- General staff details (useful for teaching and non-teaching staff)
ALTER TABLE "school_erp"."staff"
    ADD COLUMN "blood_group"             VARCHAR(5),
    ADD COLUMN "city"                    VARCHAR(100),
    ADD COLUMN "state"                   VARCHAR(100),
    ADD COLUMN "postal_code"             VARCHAR(10),
    ADD COLUMN "emergency_contact_name"  VARCHAR(150),
    ADD COLUMN "emergency_contact_phone" VARCHAR(30);

-- Teacher-only details
ALTER TABLE "school_erp"."teacher_profiles"
    ADD COLUMN "employment_type" VARCHAR(30),
    ADD COLUMN "subjects"        TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
