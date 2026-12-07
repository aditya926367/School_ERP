-- Reconstruction of the table definition verified on the existing RDS database.
-- The original migration bytes are unavailable. Keep the original if recovered.
-- The RDS migration record retains the original checksum.

CREATE TABLE "school_erp"."school_customizations" (
    "school_id" UUID NOT NULL,
    "settings" JSONB NOT NULL,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "school_customizations_pkey" PRIMARY KEY ("school_id"),
    CONSTRAINT "school_customizations_school_id_fkey"
        FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id")
        ON DELETE CASCADE ON UPDATE NO ACTION
);
