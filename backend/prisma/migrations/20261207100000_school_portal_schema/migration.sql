BEGIN;

-- DropForeignKey
ALTER TABLE "school_erp"."schools" DROP CONSTRAINT "schools_logo_file_id_fkey";

-- DropForeignKey
ALTER TABLE "school_erp"."student_enrollments" DROP CONSTRAINT "student_enrollments_school_id_section_id_fkey";

-- AlterTable
ALTER TABLE "school_erp"."announcements" ADD COLUMN     "category" VARCHAR(40);

-- AlterTable
ALTER TABLE "school_erp"."exams" ADD COLUMN     "academic_term_id" UUID,
ADD COLUMN     "exam_type_id" UUID;

-- AlterTable
ALTER TABLE "school_erp"."grading_scale_items" ADD COLUMN     "max_percentage" DECIMAL(5,2);

-- AlterTable
ALTER TABLE "school_erp"."payroll_items" ADD COLUMN     "absent_days" DECIMAL(5,2) NOT NULL DEFAULT 0,
ADD COLUMN     "additional_deductions" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "additional_earnings" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "attendance_reviewed" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "configured_deductions" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "leave_days" DECIMAL(5,2) NOT NULL DEFAULT 0,
ADD COLUMN     "loss_of_pay" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "remarks" TEXT,
ADD COLUMN     "salary_snapshot" JSONB,
ADD COLUMN     "salary_structure_id" UUID,
ADD COLUMN     "unpaid_days" DECIMAL(5,2) NOT NULL DEFAULT 0,
ADD COLUMN     "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "school_erp"."payroll_runs" ADD COLUMN     "approved_at" TIMESTAMPTZ(6),
ADD COLUMN     "cancellation_reason" TEXT,
ADD COLUMN     "cancelled_at" TIMESTAMPTZ(6),
ADD COLUMN     "cancelled_by_user_id" UUID,
ADD COLUMN     "submitted_at" TIMESTAMPTZ(6),
ADD COLUMN     "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "school_erp"."salary_payments" ADD COLUMN     "idempotency_key" UUID,
ADD COLUMN     "payment_no" VARCHAR(60),
ADD COLUMN     "request_hash" VARCHAR(64);

-- AlterTable
ALTER TABLE "school_erp"."system_settings" ADD COLUMN     "letterhead_file_id" UUID,
ADD COLUMN     "signature_file_id" UUID,
ADD COLUMN     "stamp_file_id" UUID,
ADD COLUMN     "updated_by_super_admin_id" UUID;

-- AlterTable
ALTER TABLE "school_erp"."subscription_plans" ADD COLUMN     "max_staff" INTEGER;

-- AlterTable
ALTER TABLE "school_erp"."school_subscriptions" ADD COLUMN     "cancelled_at" TIMESTAMPTZ(6);

-- CreateTable
CREATE TABLE "school_erp"."academic_terms" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "academic_year_id" UUID NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,

    CONSTRAINT "academic_terms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."exam_types" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "weightage" DECIMAL(5,2) NOT NULL,
    "max_marks" DECIMAL(8,2) NOT NULL,
    "passing_marks" DECIMAL(8,2) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "exam_types_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."salary_structures" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "staff_id" UUID NOT NULL,
    "created_by_user_id" UUID NOT NULL,
    "effective_from" DATE NOT NULL,
    "basic_salary" DECIMAL(12,2) NOT NULL,
    "hra" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "transport_allowance" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "medical_allowance" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "other_allowance" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "pf_deduction" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "esi_deduction" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "tds_deduction" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "professional_tax" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "other_deduction" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "gross_salary" DECIMAL(12,2) GENERATED ALWAYS AS ("basic_salary" + "hra" + "transport_allowance" + "medical_allowance" + "other_allowance") STORED NOT NULL,
    "total_deductions" DECIMAL(12,2) GENERATED ALWAYS AS ("pf_deduction" + "esi_deduction" + "tds_deduction" + "professional_tax" + "other_deduction") STORED NOT NULL,
    "net_salary" DECIMAL(12,2) GENERATED ALWAYS AS (("basic_salary" + "hra" + "transport_allowance" + "medical_allowance" + "other_allowance") - ("pf_deduction" + "esi_deduction" + "tds_deduction" + "professional_tax" + "other_deduction")) STORED NOT NULL,
    "remarks" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "salary_structures_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."fee_reminders" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "invoice_id" UUID NOT NULL,
    "requested_by_user_id" UUID NOT NULL,
    "reminder_date" DATE NOT NULL,
    "channel" VARCHAR(30) NOT NULL,
    "outstanding_amount" DECIMAL(12,2) NOT NULL,
    "message" TEXT NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'queued',
    "sent_at" TIMESTAMPTZ(6),
    "failure_reason" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fee_reminders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."section_subject_teachers" (
    "school_id" UUID NOT NULL,
    "academic_year_id" UUID NOT NULL,
    "class_id" UUID NOT NULL,
    "section_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "teacher_staff_id" UUID NOT NULL,

    CONSTRAINT "section_subject_teachers_pkey" PRIMARY KEY ("school_id","academic_year_id","section_id","subject_id")
);

-- CreateTable
CREATE TABLE "school_erp"."school_bank_details" (
    "school_id" UUID NOT NULL,
    "bank_name" VARCHAR(160) NOT NULL,
    "account_name" VARCHAR(180) NOT NULL,
    "account_number" VARCHAR(60) NOT NULL,
    "ifsc_code" VARCHAR(20) NOT NULL,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "school_bank_details_pkey" PRIMARY KEY ("school_id")
);

-- CreateTable
CREATE TABLE "school_erp"."fee_reconciliations" (
    "school_id" UUID NOT NULL,
    "statement_date" DATE NOT NULL,
    "bank_amount" DECIMAL(14,2) NOT NULL,
    "updated_by_user_id" UUID NOT NULL,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fee_reconciliations_pkey" PRIMARY KEY ("school_id","statement_date")
);

-- CreateTable
CREATE TABLE "school_erp"."announcement_reads" (
    "school_id" UUID NOT NULL,
    "announcement_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "read_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "announcement_reads_pkey" PRIMARY KEY ("school_id","announcement_id","user_id")
);

-- CreateTable
CREATE TABLE "school_erp"."user_preferences" (
    "school_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "language" VARCHAR(20),
    "date_format" VARCHAR(30),
    "timezone" VARCHAR(80),
    "session_timeout_mins" INTEGER,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_preferences_pkey" PRIMARY KEY ("school_id","user_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "academic_terms_school_id_academic_year_id_name_key" ON "school_erp"."academic_terms"("school_id", "academic_year_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "academic_terms_school_id_academic_year_id_id_key" ON "school_erp"."academic_terms"("school_id", "academic_year_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "exam_types_school_id_name_key" ON "school_erp"."exam_types"("school_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "exam_types_school_id_id_key" ON "school_erp"."exam_types"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "salary_structures_school_id_id_key" ON "school_erp"."salary_structures"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "salary_structures_school_id_staff_id_effective_from_key" ON "school_erp"."salary_structures"("school_id", "staff_id", "effective_from");

-- CreateIndex
CREATE UNIQUE INDEX "salary_structures_school_id_staff_id_id_key" ON "school_erp"."salary_structures"("school_id", "staff_id", "id");

-- CreateIndex
CREATE INDEX "fee_reminders_school_id_student_id_reminder_date_idx" ON "school_erp"."fee_reminders"("school_id", "student_id", "reminder_date");

-- CreateIndex
CREATE UNIQUE INDEX "fee_reminders_school_id_invoice_id_channel_reminder_date_key" ON "school_erp"."fee_reminders"("school_id", "invoice_id", "channel", "reminder_date");

-- CreateIndex
CREATE INDEX "section_subject_teachers_school_id_academic_year_id_teacher_idx" ON "school_erp"."section_subject_teachers"("school_id", "academic_year_id", "teacher_staff_id");

-- CreateIndex
CREATE INDEX "announcement_reads_school_id_user_id_idx" ON "school_erp"."announcement_reads"("school_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_preferences_user_id_key" ON "school_erp"."user_preferences"("user_id");

-- CreateIndex
CREATE INDEX "exams_school_id_exam_type_id_idx" ON "school_erp"."exams"("school_id", "exam_type_id");

-- CreateIndex
CREATE INDEX "exams_school_id_academic_year_id_academic_term_id_idx" ON "school_erp"."exams"("school_id", "academic_year_id", "academic_term_id");

-- CreateIndex
CREATE UNIQUE INDEX "salary_payments_school_id_idempotency_key_key" ON "school_erp"."salary_payments"("school_id", "idempotency_key");

-- CreateIndex
CREATE UNIQUE INDEX "salary_payments_school_id_payment_no_key" ON "school_erp"."salary_payments"("school_id", "payment_no");

-- AddForeignKey
ALTER TABLE "school_erp"."exams" ADD CONSTRAINT "exams_school_id_exam_type_id_fkey" FOREIGN KEY ("school_id", "exam_type_id") REFERENCES "school_erp"."exam_types"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."exams" ADD CONSTRAINT "exams_school_id_academic_year_id_academic_term_id_fkey" FOREIGN KEY ("school_id", "academic_year_id", "academic_term_id") REFERENCES "school_erp"."academic_terms"("school_id", "academic_year_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."payroll_items" ADD CONSTRAINT "payroll_items_school_id_staff_id_salary_structure_id_fkey" FOREIGN KEY ("school_id", "staff_id", "salary_structure_id") REFERENCES "school_erp"."salary_structures"("school_id", "staff_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."payroll_runs" ADD CONSTRAINT "payroll_runs_school_id_cancelled_by_user_id_fkey" FOREIGN KEY ("school_id", "cancelled_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."schools" ADD CONSTRAINT "schools_logo_file_id_fkey" FOREIGN KEY ("id", "logo_file_id") REFERENCES "school_erp"."file_assets"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."student_enrollments" ADD CONSTRAINT "student_enrollments_school_id_section_id_fkey" FOREIGN KEY ("school_id", "class_id", "section_id") REFERENCES "school_erp"."sections"("school_id", "class_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."system_settings" ADD CONSTRAINT "system_settings_school_id_signature_file_id_fkey" FOREIGN KEY ("school_id", "signature_file_id") REFERENCES "school_erp"."file_assets"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."system_settings" ADD CONSTRAINT "system_settings_school_id_stamp_file_id_fkey" FOREIGN KEY ("school_id", "stamp_file_id") REFERENCES "school_erp"."file_assets"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."system_settings" ADD CONSTRAINT "system_settings_school_id_letterhead_file_id_fkey" FOREIGN KEY ("school_id", "letterhead_file_id") REFERENCES "school_erp"."file_assets"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."system_settings" ADD CONSTRAINT "system_settings_updated_by_super_admin_id_fkey" FOREIGN KEY ("updated_by_super_admin_id") REFERENCES "school_erp"."super_admins"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."academic_terms" ADD CONSTRAINT "academic_terms_school_id_academic_year_id_fkey" FOREIGN KEY ("school_id", "academic_year_id") REFERENCES "school_erp"."academic_years"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."exam_types" ADD CONSTRAINT "exam_types_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."salary_structures" ADD CONSTRAINT "salary_structures_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."salary_structures" ADD CONSTRAINT "salary_structures_school_id_staff_id_fkey" FOREIGN KEY ("school_id", "staff_id") REFERENCES "school_erp"."staff"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."salary_structures" ADD CONSTRAINT "salary_structures_school_id_created_by_user_id_fkey" FOREIGN KEY ("school_id", "created_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."fee_reminders" ADD CONSTRAINT "fee_reminders_school_id_student_id_fkey" FOREIGN KEY ("school_id", "student_id") REFERENCES "school_erp"."students"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."fee_reminders" ADD CONSTRAINT "fee_reminders_school_id_student_id_invoice_id_fkey" FOREIGN KEY ("school_id", "student_id", "invoice_id") REFERENCES "school_erp"."student_invoices"("school_id", "student_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."fee_reminders" ADD CONSTRAINT "fee_reminders_school_id_requested_by_user_id_fkey" FOREIGN KEY ("school_id", "requested_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."section_subject_teachers" ADD CONSTRAINT "section_subject_teachers_class_subject_fk" FOREIGN KEY ("school_id", "class_id", "subject_id", "academic_year_id") REFERENCES "school_erp"."class_subjects"("school_id", "class_id", "subject_id", "academic_year_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."section_subject_teachers" ADD CONSTRAINT "section_subject_teachers_school_id_class_id_section_id_fkey" FOREIGN KEY ("school_id", "class_id", "section_id") REFERENCES "school_erp"."sections"("school_id", "class_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."section_subject_teachers" ADD CONSTRAINT "section_subject_teachers_school_id_teacher_staff_id_fkey" FOREIGN KEY ("school_id", "teacher_staff_id") REFERENCES "school_erp"."staff"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."school_bank_details" ADD CONSTRAINT "school_bank_details_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."fee_reconciliations" ADD CONSTRAINT "fee_reconciliations_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."fee_reconciliations" ADD CONSTRAINT "fee_reconciliations_school_id_updated_by_user_id_fkey" FOREIGN KEY ("school_id", "updated_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."announcement_reads" ADD CONSTRAINT "announcement_reads_school_id_announcement_id_fkey" FOREIGN KEY ("school_id", "announcement_id") REFERENCES "school_erp"."announcements"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."announcement_reads" ADD CONSTRAINT "announcement_reads_school_id_user_id_fkey" FOREIGN KEY ("school_id", "user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."user_preferences" ADD CONSTRAINT "user_preferences_school_id_user_id_fkey" FOREIGN KEY ("school_id", "user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

ALTER TABLE school_erp.academic_terms
    ADD CONSTRAINT academic_terms_dates_check CHECK (end_date >= start_date);

ALTER TABLE school_erp.exam_types
    ADD CONSTRAINT exam_types_marks_check CHECK (
        weightage BETWEEN 0 AND 100 AND max_marks > 0
        AND passing_marks BETWEEN 0 AND max_marks
    );

ALTER TABLE school_erp.grading_scale_items
    ADD CONSTRAINT grading_scale_items_max_percentage_check
    CHECK (max_percentage BETWEEN min_percentage AND 100);

ALTER TABLE school_erp.subscription_plans
    ADD CONSTRAINT subscription_plans_max_staff_check CHECK (max_staff >= 0);

COMMIT;
