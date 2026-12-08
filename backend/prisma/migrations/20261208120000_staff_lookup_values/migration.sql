-- Per-school dropdown lists for staff forms (Admin > Add Teacher):
-- designations, departments and qualifications.

CREATE TABLE "school_erp"."staff_lookup_values" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "category" VARCHAR(30) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_lookup_values_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "staff_lookup_values_category_check"
        CHECK ("category" IN ('designation', 'department', 'qualification')),
    CONSTRAINT "staff_lookup_values_name_check"
        CHECK (length(btrim("name")) > 0)
);

CREATE UNIQUE INDEX "staff_lookup_values_school_id_category_name_key"
    ON "school_erp"."staff_lookup_values"("school_id", "category", "name");

CREATE INDEX "staff_lookup_values_school_id_category_is_active_sort_order_idx"
    ON "school_erp"."staff_lookup_values"("school_id", "category", "is_active", "sort_order");

ALTER TABLE "school_erp"."staff_lookup_values"
    ADD CONSTRAINT "staff_lookup_values_school_id_fkey"
    FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id")
    ON DELETE CASCADE ON UPDATE NO ACTION;
