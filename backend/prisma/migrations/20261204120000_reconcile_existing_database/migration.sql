BEGIN;

-- AlterTable
ALTER TABLE "school_erp"."announcements" ADD COLUMN     "academic_year_id" UUID,
ADD COLUMN     "archived_at" TIMESTAMPTZ(6),
ADD COLUMN     "archived_by_user_id" UUID,
ADD COLUMN     "class_id" UUID,
ADD COLUMN     "priority" VARCHAR(20) NOT NULL DEFAULT 'normal',
ADD COLUMN     "published_by_user_id" UUID,
ADD COLUMN     "section_id" UUID,
ADD COLUMN     "status" VARCHAR(20) NOT NULL DEFAULT 'draft',
ADD COLUMN     "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ALTER COLUMN "published_at" DROP NOT NULL,
ALTER COLUMN "published_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "school_erp"."audit_logs" ADD COLUMN     "entity_id" UUID,
ADD COLUMN     "entity_type" VARCHAR(100),
ADD COLUMN     "new_values" JSONB,
ADD COLUMN     "old_values" JSONB,
ADD COLUMN     "request_id" VARCHAR(100);

-- AlterTable
ALTER TABLE "school_erp"."certificate_templates" ADD COLUMN     "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "school_erp"."issued_certificates" ADD COLUMN     "academic_year_id" UUID,
ADD COLUMN     "certificate_title" VARCHAR(160),
ADD COLUMN     "certificate_type" VARCHAR(40),
ADD COLUMN     "locked_at" TIMESTAMPTZ(6),
ADD COLUMN     "locked_by_user_id" UUID,
ADD COLUMN     "rendered_body" TEXT,
ADD COLUMN     "revocation_reason" TEXT,
ADD COLUMN     "revoked_at" TIMESTAMPTZ(6),
ADD COLUMN     "revoked_by_user_id" UUID,
ADD COLUMN     "school_snapshot" JSONB,
ADD COLUMN     "student_snapshot" JSONB,
ADD COLUMN     "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "school_erp"."library_book_copies" ADD COLUMN     "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "order_receipt_id" UUID,
ADD COLUMN     "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "school_erp"."library_book_fines" ADD COLUMN     "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "waived_amount" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "waived_at" TIMESTAMPTZ(6),
ADD COLUMN     "waived_by_user_id" UUID,
ADD COLUMN     "waiver_reason" TEXT;

-- AlterTable
ALTER TABLE "school_erp"."library_book_issues" ADD COLUMN     "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "fine_per_day" DECIMAL(10,2) NOT NULL DEFAULT 2.00,
ADD COLUMN     "issue_remarks" TEXT,
ADD COLUMN     "issued_by_user_id" UUID,
ADD COLUMN     "last_renewed_at" TIMESTAMPTZ(6),
ADD COLUMN     "max_renewals" INTEGER NOT NULL DEFAULT 2,
ADD COLUMN     "original_due_date" DATE NOT NULL,
ADD COLUMN     "renewal_count" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "renewal_days" INTEGER NOT NULL DEFAULT 7,
ADD COLUMN     "renewed_by_user_id" UUID,
ADD COLUMN     "return_condition" VARCHAR(20),
ADD COLUMN     "return_remarks" TEXT,
ADD COLUMN     "returned_by_user_id" UUID,
ADD COLUMN     "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "school_erp"."library_book_orders" ADD COLUMN     "book_id" UUID,
ADD COLUMN     "cancellation_reason" TEXT,
ADD COLUMN     "cancelled_at" TIMESTAMPTZ(6),
ADD COLUMN     "cancelled_by_user_id" UUID,
ADD COLUMN     "received_quantity" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "remarks" TEXT,
ADD COLUMN     "supplier_email" VARCHAR(254),
ADD COLUMN     "supplier_phone" VARCHAR(30),
ADD COLUMN     "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ALTER COLUMN "status" SET DEFAULT 'ordered';

-- AlterTable
ALTER TABLE "school_erp"."library_books" ADD COLUMN     "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "school_erp"."library_members" ADD COLUMN     "borrowing_limit" INTEGER NOT NULL DEFAULT 3,
ADD COLUMN     "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "remarks" TEXT,
ADD COLUMN     "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "school_erp"."library_settings" ADD COLUMN     "circulation_daily_fine" DECIMAL(10,2) NOT NULL DEFAULT 2.00,
ADD COLUMN     "circulation_max_renewals" INTEGER NOT NULL DEFAULT 2,
ADD COLUMN     "circulation_renewal_days" INTEGER NOT NULL DEFAULT 7,
ADD COLUMN     "circulation_staff_days" INTEGER NOT NULL DEFAULT 30,
ADD COLUMN     "circulation_student_days" INTEGER NOT NULL DEFAULT 14;

-- AlterTable
ALTER TABLE "school_erp"."library_stock_verifications" ADD COLUMN     "approved_at" TIMESTAMPTZ(6),
ADD COLUMN     "approved_by_user_id" UUID,
ADD COLUMN     "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "created_by_user_id" UUID,
ADD COLUMN     "rejection_reason" TEXT,
ADD COLUMN     "submitted_at" TIMESTAMPTZ(6),
ADD COLUMN     "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "verification_code" VARCHAR(60),
ALTER COLUMN "status" SET DEFAULT 'draft';

-- AlterTable
ALTER TABLE "school_erp"."messages" ADD COLUMN     "read_at" TIMESTAMPTZ(6),
ADD COLUMN     "reply_to_message_id" UUID,
ADD COLUMN     "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "school_erp"."notices" ADD COLUMN     "archived_at" TIMESTAMPTZ(6),
ADD COLUMN     "archived_by_user_id" UUID,
ADD COLUMN     "expires_at" TIMESTAMPTZ(6),
ADD COLUMN     "notice_type" VARCHAR(20) NOT NULL DEFAULT 'notice',
ADD COLUMN     "priority" VARCHAR(20) NOT NULL DEFAULT 'normal',
ADD COLUMN     "published_at" TIMESTAMPTZ(6),
ADD COLUMN     "published_by_user_id" UUID,
ADD COLUMN     "reference_no" VARCHAR(80),
ADD COLUMN     "status" VARCHAR(20) NOT NULL DEFAULT 'draft',
ADD COLUMN     "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "school_erp"."system_settings" ADD COLUMN     "in_app_notifications" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "invoice_prefix" VARCHAR(30) NOT NULL DEFAULT 'INV',
ADD COLUMN     "minimum_attendance_percentage" DECIMAL(5,2) NOT NULL DEFAULT 75,
ADD COLUMN     "updated_by_user_id" UUID,
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1;

-- CreateTable
CREATE TABLE "school_erp"."library_fine_payments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "fine_id" UUID NOT NULL,
    "receipt_no" VARCHAR(60) NOT NULL,
    "payment_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "amount" DECIMAL(10,2) NOT NULL,
    "payment_mode" VARCHAR(30) NOT NULL,
    "transaction_reference" VARCHAR(120),
    "collected_by_user_id" UUID NOT NULL,
    "idempotency_key" UUID NOT NULL,
    "request_hash" VARCHAR(64) NOT NULL,
    "remarks" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "library_fine_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."library_order_receipts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "receipt_code" VARCHAR(60) NOT NULL,
    "received_quantity" INTEGER NOT NULL,
    "received_date" DATE NOT NULL,
    "received_by_user_id" UUID NOT NULL,
    "unit_price" DECIMAL(10,2) NOT NULL,
    "idempotency_key" UUID NOT NULL,
    "request_hash" VARCHAR(64) NOT NULL,
    "remarks" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "library_order_receipts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."library_stock_verification_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "verification_id" UUID NOT NULL,
    "copy_id" UUID NOT NULL,
    "barcode" VARCHAR(80) NOT NULL,
    "expected_status" VARCHAR(20) NOT NULL,
    "expected_updated_at" TIMESTAMPTZ(6) NOT NULL,
    "observed_status" VARCHAR(30) NOT NULL DEFAULT 'pending',
    "remarks" TEXT,
    "checked_by_user_id" UUID,
    "checked_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "library_stock_verification_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."notice_documents" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "notice_id" UUID NOT NULL,
    "file_asset_id" UUID NOT NULL,
    "title" VARCHAR(180),
    "attached_by_user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notice_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."notifications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "body" TEXT NOT NULL,
    "notification_type" VARCHAR(40) NOT NULL DEFAULT 'general',
    "reference_id" UUID,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "read_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."product_features" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "feature_code" VARCHAR(80) NOT NULL,
    "feature_name" VARCHAR(150) NOT NULL,
    "description" TEXT,
    "category" VARCHAR(80) NOT NULL,
    "is_core" BOOLEAN NOT NULL DEFAULT false,
    "default_enabled" BOOLEAN NOT NULL DEFAULT false,
    "is_available" BOOLEAN NOT NULL DEFAULT true,
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "product_features_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."school_feature_settings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "feature_id" UUID NOT NULL,
    "settings" JSONB NOT NULL DEFAULT '{}',
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "school_feature_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."school_features" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "feature_id" UUID NOT NULL,
    "is_enabled" BOOLEAN NOT NULL,
    "reason" TEXT,
    "updated_by_super_admin_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "school_features_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."student_awards" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "academic_year_id" UUID NOT NULL,
    "award_code" VARCHAR(60) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "category" VARCHAR(40) NOT NULL,
    "description" TEXT,
    "award_date" DATE NOT NULL,
    "achievement_level" VARCHAR(30) NOT NULL DEFAULT 'school',
    "position" VARCHAR(60),
    "organized_by" VARCHAR(180),
    "status" VARCHAR(20) NOT NULL DEFAULT 'draft',
    "created_by_user_id" UUID NOT NULL,
    "published_by_user_id" UUID,
    "published_at" TIMESTAMPTZ(6),
    "archived_by_user_id" UUID,
    "archived_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_awards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."super_admin_audit_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "super_admin_id" UUID NOT NULL,
    "school_id" UUID,
    "action" VARCHAR(50) NOT NULL,
    "module" VARCHAR(100) NOT NULL,
    "description" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "super_admin_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."super_admin_sessions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "super_admin_id" UUID NOT NULL,
    "token_hash" VARCHAR(64) NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "revoked_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "super_admin_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."super_admins" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "username" VARCHAR(100) NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "full_name" VARCHAR(180) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'active',
    "last_login_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "super_admins_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "library_fine_payment_reference_unique" ON "school_erp"."library_fine_payments"("school_id" ASC, "payment_mode" ASC, "transaction_reference" ASC) WHERE (transaction_reference IS NOT NULL);

-- CreateIndex
CREATE INDEX "library_fine_payments_date_idx" ON "school_erp"."library_fine_payments"("school_id" ASC, "payment_date" ASC);

-- CreateIndex
CREATE INDEX "library_fine_payments_fine_idx" ON "school_erp"."library_fine_payments"("school_id" ASC, "fine_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "library_fine_payments_school_id_id_key" ON "school_erp"."library_fine_payments"("school_id" ASC, "id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "library_fine_payments_school_id_idempotency_key_key" ON "school_erp"."library_fine_payments"("school_id" ASC, "idempotency_key" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "library_fine_payments_school_id_receipt_no_key" ON "school_erp"."library_fine_payments"("school_id" ASC, "receipt_no" ASC);

-- CreateIndex
CREATE INDEX "library_order_receipts_order_idx" ON "school_erp"."library_order_receipts"("school_id" ASC, "order_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "library_order_receipts_school_id_id_key" ON "school_erp"."library_order_receipts"("school_id" ASC, "id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "library_order_receipts_school_id_idempotency_key_key" ON "school_erp"."library_order_receipts"("school_id" ASC, "idempotency_key" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "library_order_receipts_school_id_receipt_code_key" ON "school_erp"."library_order_receipts"("school_id" ASC, "receipt_code" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "library_stock_verification_it_school_id_verification_id_cop_key" ON "school_erp"."library_stock_verification_items"("school_id" ASC, "verification_id" ASC, "copy_id" ASC);

-- CreateIndex
CREATE INDEX "library_stock_verification_items_idx" ON "school_erp"."library_stock_verification_items"("school_id" ASC, "verification_id" ASC, "observed_status" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "library_stock_verification_items_school_id_id_key" ON "school_erp"."library_stock_verification_items"("school_id" ASC, "id" ASC);

-- CreateIndex
CREATE INDEX "notice_documents_notice_idx" ON "school_erp"."notice_documents"("school_id" ASC, "notice_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "notice_documents_school_id_id_key" ON "school_erp"."notice_documents"("school_id" ASC, "id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "notice_documents_school_id_notice_id_file_asset_id_key" ON "school_erp"."notice_documents"("school_id" ASC, "notice_id" ASC, "file_asset_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "notifications_reference_unique" ON "school_erp"."notifications"("school_id" ASC, "user_id" ASC, "notification_type" ASC, "reference_id" ASC) WHERE (reference_id IS NOT NULL);

-- CreateIndex
CREATE UNIQUE INDEX "notifications_school_id_id_key" ON "school_erp"."notifications"("school_id" ASC, "id" ASC);

-- CreateIndex
CREATE INDEX "notifications_unread_idx" ON "school_erp"."notifications"("school_id" ASC, "user_id" ASC) WHERE (is_read = false);

-- CreateIndex
CREATE INDEX "notifications_user_idx" ON "school_erp"."notifications"("school_id" ASC, "user_id" ASC, "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_product_features_category" ON "school_erp"."product_features"("category" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "product_features_feature_code_key" ON "school_erp"."product_features"("feature_code" ASC);

-- CreateIndex
CREATE INDEX "idx_school_feature_settings_feature" ON "school_erp"."school_feature_settings"("feature_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "unique_school_feature_settings" ON "school_erp"."school_feature_settings"("school_id" ASC, "feature_id" ASC);

-- CreateIndex
CREATE INDEX "idx_school_features_feature" ON "school_erp"."school_features"("feature_id" ASC);

-- CreateIndex
CREATE INDEX "idx_school_features_super_admin" ON "school_erp"."school_features"("updated_by_super_admin_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "unique_school_feature" ON "school_erp"."school_features"("school_id" ASC, "feature_id" ASC);

-- CreateIndex
CREATE INDEX "student_awards_category_idx" ON "school_erp"."student_awards"("school_id" ASC, "category" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "student_awards_school_id_award_code_key" ON "school_erp"."student_awards"("school_id" ASC, "award_code" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "student_awards_school_id_id_key" ON "school_erp"."student_awards"("school_id" ASC, "id" ASC);

-- CreateIndex
CREATE INDEX "student_awards_status_idx" ON "school_erp"."student_awards"("school_id" ASC, "status" ASC);

-- CreateIndex
CREATE INDEX "student_awards_student_idx" ON "school_erp"."student_awards"("school_id" ASC, "student_id" ASC, "award_date" DESC);

-- CreateIndex
CREATE INDEX "student_awards_year_idx" ON "school_erp"."student_awards"("school_id" ASC, "academic_year_id" ASC);

-- CreateIndex
CREATE INDEX "super_admin_audit_date_idx" ON "school_erp"."super_admin_audit_logs"("created_at" DESC);

-- CreateIndex
CREATE INDEX "super_admin_sessions_actor_idx" ON "school_erp"."super_admin_sessions"("super_admin_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "super_admin_sessions_token_hash_key" ON "school_erp"."super_admin_sessions"("token_hash" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "super_admins_email_key" ON "school_erp"."super_admins"("email" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "super_admins_username_key" ON "school_erp"."super_admins"("username" ASC);

-- CreateIndex
CREATE INDEX "announcements_audience_idx" ON "school_erp"."announcements"("school_id" ASC, "target_audience" ASC, "status" ASC);

-- CreateIndex
CREATE INDEX "announcements_class_section_idx" ON "school_erp"."announcements"("school_id" ASC, "academic_year_id" ASC, "class_id" ASC, "section_id" ASC);

-- CreateIndex
CREATE INDEX "announcements_creator_idx" ON "school_erp"."announcements"("school_id" ASC, "created_by_user" ASC);

-- CreateIndex
CREATE INDEX "announcements_status_idx" ON "school_erp"."announcements"("school_id" ASC, "status" ASC, "published_at" DESC);

-- CreateIndex
CREATE INDEX "audit_logs_action_idx" ON "school_erp"."audit_logs"("school_id" ASC, "action" ASC);

-- CreateIndex
CREATE INDEX "audit_logs_entity_idx" ON "school_erp"."audit_logs"("school_id" ASC, "entity_type" ASC, "entity_id" ASC);

-- CreateIndex
CREATE INDEX "audit_logs_module_idx" ON "school_erp"."audit_logs"("school_id" ASC, "module" ASC, "created_at" DESC);

-- CreateIndex
CREATE INDEX "audit_logs_school_date_idx" ON "school_erp"."audit_logs"("school_id" ASC, "created_at" DESC);

-- CreateIndex
CREATE INDEX "audit_logs_user_idx" ON "school_erp"."audit_logs"("school_id" ASC, "user_id" ASC, "created_at" DESC);

-- CreateIndex
CREATE INDEX "certificates_status_idx" ON "school_erp"."issued_certificates"("school_id" ASC, "is_locked" ASC, "revoked_at" ASC);

-- CreateIndex
CREATE INDEX "certificates_student_idx" ON "school_erp"."issued_certificates"("school_id" ASC, "student_id" ASC);

-- CreateIndex
CREATE INDEX "certificates_year_idx" ON "school_erp"."issued_certificates"("school_id" ASC, "academic_year_id" ASC);

-- CreateIndex
CREATE INDEX "library_copies_order_receipt_idx" ON "school_erp"."library_book_copies"("school_id" ASC, "order_receipt_id" ASC);

-- CreateIndex
CREATE INDEX "library_copies_status_idx" ON "school_erp"."library_book_copies"("school_id" ASC, "book_id" ASC, "copy_status" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "library_fines_issue_unique" ON "school_erp"."library_book_fines"("school_id" ASC, "issue_id" ASC);

-- CreateIndex
CREATE INDEX "library_fines_status_idx" ON "school_erp"."library_book_fines"("school_id" ASC, "status" ASC);

-- CreateIndex
CREATE INDEX "library_issues_due_date_idx" ON "school_erp"."library_book_issues"("school_id" ASC, "due_date" ASC) WHERE (returned_on IS NULL);

-- CreateIndex
CREATE INDEX "library_issues_member_idx" ON "school_erp"."library_book_issues"("school_id" ASC, "member_id" ASC, "returned_on" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "library_one_open_issue_per_copy" ON "school_erp"."library_book_issues"("school_id" ASC, "copy_id" ASC) WHERE (returned_on IS NULL);

-- CreateIndex
CREATE INDEX "library_orders_status_idx" ON "school_erp"."library_book_orders"("school_id" ASC, "status" ASC);

-- CreateIndex
CREATE INDEX "library_books_category_idx" ON "school_erp"."library_books"("school_id" ASC, "category_id" ASC);

-- CreateIndex
CREATE INDEX "library_books_isbn_idx" ON "school_erp"."library_books"("school_id" ASC, "isbn" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "library_members_staff_unique" ON "school_erp"."library_members"("school_id" ASC, "staff_id" ASC) WHERE (staff_id IS NOT NULL);

-- CreateIndex
CREATE INDEX "library_members_status_idx" ON "school_erp"."library_members"("school_id" ASC, "status" ASC, "member_type" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "library_members_student_unique" ON "school_erp"."library_members"("school_id" ASC, "student_id" ASC) WHERE (student_id IS NOT NULL);

-- CreateIndex
CREATE UNIQUE INDEX "library_one_open_verification_per_book" ON "school_erp"."library_stock_verifications"("school_id" ASC, "book_id" ASC) WHERE ((status)::text = ANY (ARRAY[('draft'::character varying)::text, ('submitted'::character varying)::text]));

-- CreateIndex
CREATE UNIQUE INDEX "library_stock_verification_code_unique" ON "school_erp"."library_stock_verifications"("school_id" ASC, "verification_code" ASC) WHERE (verification_code IS NOT NULL);

-- CreateIndex
CREATE INDEX "library_stock_verification_status_idx" ON "school_erp"."library_stock_verifications"("school_id" ASC, "status" ASC);

-- CreateIndex
CREATE INDEX "messages_inbox_idx" ON "school_erp"."messages"("school_id" ASC, "receiver_user_id" ASC, "sent_at" DESC);

-- CreateIndex
CREATE INDEX "messages_sent_idx" ON "school_erp"."messages"("school_id" ASC, "sender_user_id" ASC, "sent_at" DESC);

-- CreateIndex
CREATE INDEX "messages_unread_idx" ON "school_erp"."messages"("school_id" ASC, "receiver_user_id" ASC) WHERE (is_read = false);

-- CreateIndex
CREATE INDEX "notices_audience_idx" ON "school_erp"."notices"("school_id" ASC, "target_audience" ASC, "status" ASC);

-- CreateIndex
CREATE INDEX "notices_status_idx" ON "school_erp"."notices"("school_id" ASC, "status" ASC, "published_at" DESC);

-- AddForeignKey
ALTER TABLE "school_erp"."announcements" ADD CONSTRAINT "announcement_archiver_fk" FOREIGN KEY ("school_id", "archived_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."announcements" ADD CONSTRAINT "announcement_class_fk" FOREIGN KEY ("school_id", "class_id") REFERENCES "school_erp"."classes"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."announcements" ADD CONSTRAINT "announcement_publisher_fk" FOREIGN KEY ("school_id", "published_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."announcements" ADD CONSTRAINT "announcement_section_fk" FOREIGN KEY ("school_id", "class_id", "section_id") REFERENCES "school_erp"."sections"("school_id", "class_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."announcements" ADD CONSTRAINT "announcement_year_fk" FOREIGN KEY ("school_id", "academic_year_id") REFERENCES "school_erp"."academic_years"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."issued_certificates" ADD CONSTRAINT "certificate_academic_year_fk" FOREIGN KEY ("school_id", "academic_year_id") REFERENCES "school_erp"."academic_years"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."issued_certificates" ADD CONSTRAINT "certificate_locked_by_fk" FOREIGN KEY ("school_id", "locked_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."issued_certificates" ADD CONSTRAINT "certificate_revoked_by_fk" FOREIGN KEY ("school_id", "revoked_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_book_copies" ADD CONSTRAINT "library_copies_order_receipt_fk" FOREIGN KEY ("school_id", "order_receipt_id") REFERENCES "school_erp"."library_order_receipts"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_book_fines" ADD CONSTRAINT "library_fines_waived_by_fk" FOREIGN KEY ("school_id", "waived_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_book_issues" ADD CONSTRAINT "library_issues_issued_by_fk" FOREIGN KEY ("school_id", "issued_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_book_issues" ADD CONSTRAINT "library_issues_renewed_by_fk" FOREIGN KEY ("school_id", "renewed_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_book_issues" ADD CONSTRAINT "library_issues_returned_by_fk" FOREIGN KEY ("school_id", "returned_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_book_orders" ADD CONSTRAINT "library_orders_book_fk" FOREIGN KEY ("school_id", "book_id") REFERENCES "school_erp"."library_books"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_book_orders" ADD CONSTRAINT "library_orders_cancelled_by_fk" FOREIGN KEY ("school_id", "cancelled_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_fine_payments" ADD CONSTRAINT "library_fine_payment_fine_fk" FOREIGN KEY ("school_id", "fine_id") REFERENCES "school_erp"."library_book_fines"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_fine_payments" ADD CONSTRAINT "library_fine_payment_school_fk" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_fine_payments" ADD CONSTRAINT "library_fine_payment_user_fk" FOREIGN KEY ("school_id", "collected_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_order_receipts" ADD CONSTRAINT "library_order_receipts_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_order_receipts" ADD CONSTRAINT "library_order_receipts_school_id_order_id_fkey" FOREIGN KEY ("school_id", "order_id") REFERENCES "school_erp"."library_book_orders"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_order_receipts" ADD CONSTRAINT "library_order_receipts_school_id_received_by_user_id_fkey" FOREIGN KEY ("school_id", "received_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_stock_verification_items" ADD CONSTRAINT "library_stock_verification_it_school_id_checked_by_user_id_fkey" FOREIGN KEY ("school_id", "checked_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_stock_verification_items" ADD CONSTRAINT "library_stock_verification_items_school_id_copy_id_fkey" FOREIGN KEY ("school_id", "copy_id") REFERENCES "school_erp"."library_book_copies"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_stock_verification_items" ADD CONSTRAINT "library_stock_verification_items_school_id_verification_id_fkey" FOREIGN KEY ("school_id", "verification_id") REFERENCES "school_erp"."library_stock_verifications"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_stock_verifications" ADD CONSTRAINT "library_stock_approved_by_fk" FOREIGN KEY ("school_id", "approved_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_stock_verifications" ADD CONSTRAINT "library_stock_created_by_fk" FOREIGN KEY ("school_id", "created_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."messages" ADD CONSTRAINT "messages_reply_fk" FOREIGN KEY ("school_id", "reply_to_message_id") REFERENCES "school_erp"."messages"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."notice_documents" ADD CONSTRAINT "notice_documents_school_id_attached_by_user_id_fkey" FOREIGN KEY ("school_id", "attached_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."notice_documents" ADD CONSTRAINT "notice_documents_school_id_file_asset_id_fkey" FOREIGN KEY ("school_id", "file_asset_id") REFERENCES "school_erp"."file_assets"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."notice_documents" ADD CONSTRAINT "notice_documents_school_id_notice_id_fkey" FOREIGN KEY ("school_id", "notice_id") REFERENCES "school_erp"."notices"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."notices" ADD CONSTRAINT "notices_archiver_fk" FOREIGN KEY ("school_id", "archived_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."notices" ADD CONSTRAINT "notices_publisher_fk" FOREIGN KEY ("school_id", "published_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."notifications" ADD CONSTRAINT "notifications_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."notifications" ADD CONSTRAINT "notifications_school_id_user_id_fkey" FOREIGN KEY ("school_id", "user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."school_feature_settings" ADD CONSTRAINT "fk_feature_settings_feature" FOREIGN KEY ("feature_id") REFERENCES "school_erp"."product_features"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."school_feature_settings" ADD CONSTRAINT "fk_feature_settings_school" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."school_features" ADD CONSTRAINT "fk_school_features_feature" FOREIGN KEY ("feature_id") REFERENCES "school_erp"."product_features"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."school_features" ADD CONSTRAINT "fk_school_features_school" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."school_features" ADD CONSTRAINT "fk_school_features_super_admin" FOREIGN KEY ("updated_by_super_admin_id") REFERENCES "school_erp"."super_admins"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."student_awards" ADD CONSTRAINT "student_awards_school_id_academic_year_id_fkey" FOREIGN KEY ("school_id", "academic_year_id") REFERENCES "school_erp"."academic_years"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."student_awards" ADD CONSTRAINT "student_awards_school_id_archived_by_user_id_fkey" FOREIGN KEY ("school_id", "archived_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."student_awards" ADD CONSTRAINT "student_awards_school_id_created_by_user_id_fkey" FOREIGN KEY ("school_id", "created_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."student_awards" ADD CONSTRAINT "student_awards_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."student_awards" ADD CONSTRAINT "student_awards_school_id_published_by_user_id_fkey" FOREIGN KEY ("school_id", "published_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."student_awards" ADD CONSTRAINT "student_awards_school_id_student_id_fkey" FOREIGN KEY ("school_id", "student_id") REFERENCES "school_erp"."students"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."super_admin_audit_logs" ADD CONSTRAINT "super_admin_audit_logs_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."super_admin_audit_logs" ADD CONSTRAINT "super_admin_audit_logs_super_admin_id_fkey" FOREIGN KEY ("super_admin_id") REFERENCES "school_erp"."super_admins"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."super_admin_sessions" ADD CONSTRAINT "super_admin_sessions_super_admin_id_fkey" FOREIGN KEY ("super_admin_id") REFERENCES "school_erp"."super_admins"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."system_settings" ADD CONSTRAINT "system_settings_updated_by_fk" FOREIGN KEY ("school_id", "updated_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;



ALTER TABLE school_erp."announcements" ALTER COLUMN "archived_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."announcements" ALTER COLUMN "updated_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."certificate_templates" ALTER COLUMN "updated_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."issued_certificates" ALTER COLUMN "locked_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."issued_certificates" ALTER COLUMN "revoked_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."issued_certificates" ALTER COLUMN "updated_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."library_book_copies" ALTER COLUMN "created_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."library_book_copies" ALTER COLUMN "updated_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."library_book_fines" ALTER COLUMN "updated_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."library_book_fines" ALTER COLUMN "waived_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."library_book_issues" ALTER COLUMN "created_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."library_book_issues" ALTER COLUMN "last_renewed_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."library_book_issues" ALTER COLUMN "updated_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."library_book_orders" ALTER COLUMN "cancelled_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."library_book_orders" ALTER COLUMN "updated_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."library_books" ALTER COLUMN "updated_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."library_fine_payments" ALTER COLUMN "created_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."library_members" ALTER COLUMN "created_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."library_members" ALTER COLUMN "updated_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."library_order_receipts" ALTER COLUMN "created_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."library_stock_verification_items" ALTER COLUMN "checked_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."library_stock_verification_items" ALTER COLUMN "created_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."library_stock_verification_items" ALTER COLUMN "expected_updated_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."library_stock_verification_items" ALTER COLUMN "updated_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."library_stock_verifications" ALTER COLUMN "approved_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."library_stock_verifications" ALTER COLUMN "created_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."library_stock_verifications" ALTER COLUMN "submitted_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."library_stock_verifications" ALTER COLUMN "updated_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."messages" ALTER COLUMN "read_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."messages" ALTER COLUMN "updated_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."notice_documents" ALTER COLUMN "created_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."notices" ALTER COLUMN "archived_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."notices" ALTER COLUMN "expires_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."notices" ALTER COLUMN "published_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."notices" ALTER COLUMN "updated_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."notifications" ALTER COLUMN "created_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."notifications" ALTER COLUMN "read_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."product_features" ALTER COLUMN "created_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."product_features" ALTER COLUMN "updated_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."school_feature_settings" ALTER COLUMN "created_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."school_feature_settings" ALTER COLUMN "updated_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."school_features" ALTER COLUMN "created_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."school_features" ALTER COLUMN "updated_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."student_awards" ALTER COLUMN "archived_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."student_awards" ALTER COLUMN "created_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."student_awards" ALTER COLUMN "published_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."student_awards" ALTER COLUMN "updated_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."super_admin_audit_logs" ALTER COLUMN "created_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."super_admin_sessions" ALTER COLUMN "created_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."super_admin_sessions" ALTER COLUMN "expires_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."super_admin_sessions" ALTER COLUMN "revoked_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."super_admins" ALTER COLUMN "created_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."super_admins" ALTER COLUMN "last_login_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."super_admins" ALTER COLUMN "updated_at" TYPE timestamp with time zone;

ALTER TABLE school_erp."product_features" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE school_erp."product_features" ALTER COLUMN "updated_at" SET DEFAULT now();

ALTER TABLE school_erp."school_feature_settings" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE school_erp."school_feature_settings" ALTER COLUMN "updated_at" SET DEFAULT now();

ALTER TABLE school_erp."school_features" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE school_erp."school_features" ALTER COLUMN "updated_at" SET DEFAULT now();

ALTER TABLE school_erp."library_fine_payments" ADD CONSTRAINT "library_fine_payments_school_id_id_key" UNIQUE USING INDEX "library_fine_payments_school_id_id_key";

ALTER TABLE school_erp."library_fine_payments" ADD CONSTRAINT "library_fine_payments_school_id_idempotency_key_key" UNIQUE USING INDEX "library_fine_payments_school_id_idempotency_key_key";

ALTER TABLE school_erp."library_fine_payments" ADD CONSTRAINT "library_fine_payments_school_id_receipt_no_key" UNIQUE USING INDEX "library_fine_payments_school_id_receipt_no_key";

ALTER TABLE school_erp."library_order_receipts" ADD CONSTRAINT "library_order_receipts_school_id_id_key" UNIQUE USING INDEX "library_order_receipts_school_id_id_key";

ALTER TABLE school_erp."library_order_receipts" ADD CONSTRAINT "library_order_receipts_school_id_idempotency_key_key" UNIQUE USING INDEX "library_order_receipts_school_id_idempotency_key_key";

ALTER TABLE school_erp."library_order_receipts" ADD CONSTRAINT "library_order_receipts_school_id_receipt_code_key" UNIQUE USING INDEX "library_order_receipts_school_id_receipt_code_key";

ALTER TABLE school_erp."library_stock_verification_items" ADD CONSTRAINT "library_stock_verification_it_school_id_verification_id_cop_key" UNIQUE USING INDEX "library_stock_verification_it_school_id_verification_id_cop_key";

ALTER TABLE school_erp."library_stock_verification_items" ADD CONSTRAINT "library_stock_verification_items_school_id_id_key" UNIQUE USING INDEX "library_stock_verification_items_school_id_id_key";

ALTER TABLE school_erp."notice_documents" ADD CONSTRAINT "notice_documents_school_id_id_key" UNIQUE USING INDEX "notice_documents_school_id_id_key";

ALTER TABLE school_erp."notice_documents" ADD CONSTRAINT "notice_documents_school_id_notice_id_file_asset_id_key" UNIQUE USING INDEX "notice_documents_school_id_notice_id_file_asset_id_key";

ALTER TABLE school_erp."notifications" ADD CONSTRAINT "notifications_school_id_id_key" UNIQUE USING INDEX "notifications_school_id_id_key";

ALTER TABLE school_erp."product_features" ADD CONSTRAINT "product_features_feature_code_key" UNIQUE USING INDEX "product_features_feature_code_key";

ALTER TABLE school_erp."school_feature_settings" ADD CONSTRAINT "unique_school_feature_settings" UNIQUE USING INDEX "unique_school_feature_settings";

ALTER TABLE school_erp."school_features" ADD CONSTRAINT "unique_school_feature" UNIQUE USING INDEX "unique_school_feature";

ALTER TABLE school_erp."student_awards" ADD CONSTRAINT "student_awards_school_id_award_code_key" UNIQUE USING INDEX "student_awards_school_id_award_code_key";

ALTER TABLE school_erp."student_awards" ADD CONSTRAINT "student_awards_school_id_id_key" UNIQUE USING INDEX "student_awards_school_id_id_key";

ALTER TABLE school_erp."super_admin_sessions" ADD CONSTRAINT "super_admin_sessions_token_hash_key" UNIQUE USING INDEX "super_admin_sessions_token_hash_key";

ALTER TABLE school_erp."super_admins" ADD CONSTRAINT "super_admins_email_key" UNIQUE USING INDEX "super_admins_email_key";

ALTER TABLE school_erp."super_admins" ADD CONSTRAINT "super_admins_username_key" UNIQUE USING INDEX "super_admins_username_key";

ALTER TABLE school_erp."announcements" ADD CONSTRAINT "announcement_audience_check" CHECK (((target_audience)::text = ANY (ARRAY[('all'::character varying)::text, ('admin'::character varying)::text, ('teacher'::character varying)::text, ('student'::character varying)::text, ('parent'::character varying)::text, ('accountant'::character varying)::text, ('librarian'::character varying)::text, ('students_parents'::character varying)::text]))) NOT VALID;

ALTER TABLE school_erp."announcements" ADD CONSTRAINT "announcement_expiry_check" CHECK (((expires_at IS NULL) OR (published_at IS NULL) OR (expires_at > published_at))) NOT VALID;

ALTER TABLE school_erp."announcements" ADD CONSTRAINT "announcement_priority_check" CHECK (((priority)::text = ANY (ARRAY[('normal'::character varying)::text, ('important'::character varying)::text, ('urgent'::character varying)::text])));

ALTER TABLE school_erp."announcements" ADD CONSTRAINT "announcement_scope_check" CHECK ((((section_id IS NULL) OR (class_id IS NOT NULL)) AND ((class_id IS NULL) OR ((academic_year_id IS NOT NULL) AND ((target_audience)::text = ANY (ARRAY[('student'::character varying)::text, ('parent'::character varying)::text, ('students_parents'::character varying)::text]))))));

ALTER TABLE school_erp."announcements" ADD CONSTRAINT "announcement_status_check" CHECK (((((status)::text = 'draft'::text) AND (published_at IS NULL) AND (archived_at IS NULL)) OR (((status)::text = 'published'::text) AND (published_at IS NOT NULL) AND (archived_at IS NULL)) OR (((status)::text = 'archived'::text) AND (archived_at IS NOT NULL) AND (archived_by_user_id IS NOT NULL))));

ALTER TABLE school_erp."issued_certificates" ADD CONSTRAINT "certificate_revocation_check" CHECK (((revoked_at IS NULL) OR ((is_locked = true) AND (revoked_by_user_id IS NOT NULL) AND (revocation_reason IS NOT NULL))));

ALTER TABLE school_erp."library_book_copies" ADD CONSTRAINT "library_copies_price_check" CHECK (((purchase_price IS NULL) OR (purchase_price >= (0)::numeric)));

ALTER TABLE school_erp."library_book_copies" ADD CONSTRAINT "library_copies_status_check" CHECK (((copy_status)::text = ANY (ARRAY[('available'::character varying)::text, ('issued'::character varying)::text, ('damaged'::character varying)::text, ('lost'::character varying)::text, ('withdrawn'::character varying)::text])));

ALTER TABLE school_erp."library_book_fines" ADD CONSTRAINT "library_fines_balance_check" CHECK (((amount > (0)::numeric) AND (paid_amount >= (0)::numeric) AND (waived_amount >= (0)::numeric) AND ((paid_amount + waived_amount) <= amount)));

ALTER TABLE school_erp."library_book_fines" ADD CONSTRAINT "library_fines_settlement_check" CHECK (((((status)::text = 'unpaid'::text) AND (paid_amount = (0)::numeric) AND (waived_amount = (0)::numeric)) OR (((status)::text = 'partially_paid'::text) AND (paid_amount > (0)::numeric) AND (paid_amount < amount) AND (waived_amount = (0)::numeric)) OR (((status)::text = 'paid'::text) AND (paid_amount = amount) AND (waived_amount = (0)::numeric)) OR (((status)::text = 'waived'::text) AND (waived_amount > (0)::numeric) AND ((paid_amount + waived_amount) = amount) AND (waived_by_user_id IS NOT NULL) AND (waived_at IS NOT NULL) AND (waiver_reason IS NOT NULL))));

ALTER TABLE school_erp."library_book_issues" ADD CONSTRAINT "library_issue_dates_check" CHECK (((original_due_date >= issued_on) AND (due_date >= original_due_date) AND ((returned_on IS NULL) OR (returned_on >= issued_on))));

ALTER TABLE school_erp."library_book_issues" ADD CONSTRAINT "library_issue_renewal_check" CHECK (((renewal_count >= 0) AND ((max_renewals >= 0) AND (max_renewals <= 10)) AND (renewal_count <= max_renewals) AND ((renewal_days >= 1) AND (renewal_days <= 90)) AND ((fine_per_day >= (0)::numeric) AND (fine_per_day <= (1000)::numeric))));

ALTER TABLE school_erp."library_book_issues" ADD CONSTRAINT "library_issue_status_check" CHECK (((((status)::text = 'issued'::text) AND (returned_on IS NULL) AND (return_condition IS NULL)) OR (((status)::text = 'returned'::text) AND (returned_on IS NOT NULL) AND (return_condition IS NOT NULL) AND ((return_condition)::text = ANY (ARRAY[('available'::character varying)::text, ('damaged'::character varying)::text, ('lost'::character varying)::text]))))) NOT VALID;

ALTER TABLE school_erp."library_book_orders" ADD CONSTRAINT "library_orders_quantity_check" CHECK (((quantity > 0) AND (received_quantity >= 0) AND (received_quantity <= quantity) AND (unit_price >= (0)::numeric)));

ALTER TABLE school_erp."library_book_orders" ADD CONSTRAINT "library_orders_status_check" CHECK (((((status)::text = 'ordered'::text) AND (received_quantity = 0) AND (received_date IS NULL)) OR (((status)::text = 'partially_received'::text) AND (received_quantity > 0) AND (received_quantity < quantity) AND (received_date IS NULL)) OR (((status)::text = 'received'::text) AND (received_quantity = quantity) AND (received_date IS NOT NULL)) OR (((status)::text = 'cancelled'::text) AND (received_quantity = 0) AND (cancelled_at IS NOT NULL) AND (cancelled_by_user_id IS NOT NULL) AND (cancellation_reason IS NOT NULL))));

ALTER TABLE school_erp."library_books" ADD CONSTRAINT "library_books_status_check" CHECK (((status)::text = ANY (ARRAY[('active'::character varying)::text, ('inactive'::character varying)::text])));

ALTER TABLE school_erp."library_fine_payments" ADD CONSTRAINT "library_fine_payment_amount_check" CHECK ((amount > (0)::numeric));

ALTER TABLE school_erp."library_fine_payments" ADD CONSTRAINT "library_fine_payment_mode_check" CHECK (((payment_mode)::text = ANY (ARRAY[('cash'::character varying)::text, ('upi'::character varying)::text, ('bank_transfer'::character varying)::text, ('card'::character varying)::text, ('cheque'::character varying)::text, ('dd'::character varying)::text])));

ALTER TABLE school_erp."library_fine_payments" ADD CONSTRAINT "library_fine_payment_reference_check" CHECK ((((payment_mode)::text = 'cash'::text) OR ((transaction_reference IS NOT NULL) AND (length(TRIM(BOTH FROM transaction_reference)) > 0))));

ALTER TABLE school_erp."library_members" ADD CONSTRAINT "library_members_limit_check" CHECK (((borrowing_limit >= 1) AND (borrowing_limit <= 50)));

ALTER TABLE school_erp."library_members" ADD CONSTRAINT "library_members_status_check" CHECK (((status)::text = ANY (ARRAY[('active'::character varying)::text, ('inactive'::character varying)::text, ('suspended'::character varying)::text])));

ALTER TABLE school_erp."library_members" ADD CONSTRAINT "library_members_type_check" CHECK (((((member_type)::text = 'student'::text) AND (student_id IS NOT NULL) AND (staff_id IS NULL)) OR (((member_type)::text = 'staff'::text) AND (staff_id IS NOT NULL) AND (student_id IS NULL))));

ALTER TABLE school_erp."library_order_receipts" ADD CONSTRAINT "library_order_receipts_received_quantity_check" CHECK ((received_quantity > 0));

ALTER TABLE school_erp."library_order_receipts" ADD CONSTRAINT "library_order_receipts_unit_price_check" CHECK ((unit_price >= (0)::numeric));

ALTER TABLE school_erp."library_settings" ADD CONSTRAINT "library_circulation_policy_check" CHECK (((circulation_student_days >= 1) AND (circulation_student_days <= 365) AND ((circulation_staff_days >= 1) AND (circulation_staff_days <= 365)) AND ((circulation_renewal_days >= 1) AND (circulation_renewal_days <= 90)) AND ((circulation_max_renewals >= 0) AND (circulation_max_renewals <= 10)) AND ((circulation_daily_fine >= (0)::numeric) AND (circulation_daily_fine <= (1000)::numeric))));

ALTER TABLE school_erp."library_stock_verification_items" ADD CONSTRAINT "library_stock_verification_items_expected_status_check" CHECK (((expected_status)::text = ANY (ARRAY[('available'::character varying)::text, ('issued'::character varying)::text, ('damaged'::character varying)::text, ('lost'::character varying)::text])));

ALTER TABLE school_erp."library_stock_verification_items" ADD CONSTRAINT "library_stock_verification_items_observed_status_check" CHECK (((observed_status)::text = ANY (ARRAY[('pending'::character varying)::text, ('found'::character varying)::text, ('damaged'::character varying)::text, ('missing'::character varying)::text, ('accounted_issued'::character varying)::text, ('confirmed_lost'::character varying)::text])));

ALTER TABLE school_erp."notices" ADD CONSTRAINT "notices_audience_check" CHECK (((target_audience)::text = ANY (ARRAY[('all'::character varying)::text, ('admin'::character varying)::text, ('teacher'::character varying)::text, ('student'::character varying)::text, ('parent'::character varying)::text, ('accountant'::character varying)::text, ('librarian'::character varying)::text, ('students_parents'::character varying)::text, ('staff'::character varying)::text]))) NOT VALID;

ALTER TABLE school_erp."notices" ADD CONSTRAINT "notices_expiry_check" CHECK (((expires_at IS NULL) OR (published_at IS NULL) OR (expires_at > published_at)));

ALTER TABLE school_erp."notices" ADD CONSTRAINT "notices_priority_check" CHECK (((priority)::text = ANY (ARRAY[('normal'::character varying)::text, ('important'::character varying)::text, ('urgent'::character varying)::text])));

ALTER TABLE school_erp."notices" ADD CONSTRAINT "notices_status_check" CHECK (((((status)::text = 'draft'::text) AND (published_at IS NULL) AND (archived_at IS NULL)) OR (((status)::text = 'published'::text) AND (published_at IS NOT NULL) AND (archived_at IS NULL)) OR (((status)::text = 'archived'::text) AND (archived_at IS NOT NULL) AND (archived_by_user_id IS NOT NULL))));

ALTER TABLE school_erp."notices" ADD CONSTRAINT "notices_type_check" CHECK (((notice_type)::text = ANY (ARRAY[('notice'::character varying)::text, ('circular'::character varying)::text])));

ALTER TABLE school_erp."notifications" ADD CONSTRAINT "notifications_notification_type_check" CHECK (((notification_type)::text = ANY (ARRAY[('general'::character varying)::text, ('message'::character varying)::text, ('announcement'::character varying)::text, ('notice'::character varying)::text, ('attendance'::character varying)::text, ('homework'::character varying)::text, ('exam'::character varying)::text, ('result'::character varying)::text, ('fee'::character varying)::text, ('library'::character varying)::text, ('payroll'::character varying)::text])));

ALTER TABLE school_erp."product_features" ADD CONSTRAINT "valid_core_feature" CHECK (((NOT is_core) OR (default_enabled AND is_available)));

ALTER TABLE school_erp."product_features" ADD CONSTRAINT "valid_feature_code" CHECK (((feature_code)::text ~ '^[A-Z][A-Z0-9_]*$'::text));

ALTER TABLE school_erp."school_feature_settings" ADD CONSTRAINT "valid_settings_object" CHECK ((jsonb_typeof(settings) = 'object'::text));

ALTER TABLE school_erp."school_feature_settings" ADD CONSTRAINT "valid_settings_version" CHECK ((version > 0));

ALTER TABLE school_erp."student_awards" ADD CONSTRAINT "student_awards_achievement_level_check" CHECK (((achievement_level)::text = ANY (ARRAY[('school'::character varying)::text, ('inter_school'::character varying)::text, ('district'::character varying)::text, ('state'::character varying)::text, ('national'::character varying)::text, ('international'::character varying)::text])));

ALTER TABLE school_erp."student_awards" ADD CONSTRAINT "student_awards_category_check" CHECK (((category)::text = ANY (ARRAY[('academic'::character varying)::text, ('sports'::character varying)::text, ('cultural'::character varying)::text, ('discipline'::character varying)::text, ('leadership'::character varying)::text, ('attendance'::character varying)::text, ('competition'::character varying)::text, ('other'::character varying)::text])));

ALTER TABLE school_erp."student_awards" ADD CONSTRAINT "student_awards_check" CHECK (((((status)::text = 'draft'::text) AND (published_at IS NULL) AND (archived_at IS NULL)) OR (((status)::text = 'published'::text) AND (published_at IS NOT NULL) AND (published_by_user_id IS NOT NULL) AND (archived_at IS NULL)) OR (((status)::text = 'archived'::text) AND (archived_at IS NOT NULL) AND (archived_by_user_id IS NOT NULL))));

ALTER TABLE school_erp."super_admin_sessions" ADD CONSTRAINT "super_admin_sessions_check" CHECK ((expires_at > created_at));

ALTER TABLE school_erp."super_admins" ADD CONSTRAINT "super_admins_status_check" CHECK (((status)::text = ANY (ARRAY[('active'::character varying)::text, ('inactive'::character varying)::text])));

ALTER TABLE school_erp."system_settings" ADD CONSTRAINT "system_settings_attendance_check" CHECK (((minimum_attendance_percentage >= (0)::numeric) AND (minimum_attendance_percentage <= (100)::numeric)));

ALTER TABLE school_erp."system_settings" ADD CONSTRAINT "system_settings_term_date_check" CHECK ((((term_start IS NULL) AND (term_end IS NULL)) OR ((term_start IS NOT NULL) AND (term_end IS NOT NULL) AND (term_start < term_end)))) NOT VALID;

ALTER TABLE school_erp."system_settings" ADD CONSTRAINT "system_settings_version_check" CHECK ((version > 0));

CREATE UNIQUE INDEX certificate_template_code_unique ON school_erp.certificate_templates USING btree (school_id, lower((code)::text));

CREATE UNIQUE INDEX library_copies_barcode_ci_unique ON school_erp.library_book_copies USING btree (school_id, lower((barcode)::text));

CREATE UNIQUE INDEX library_order_code_unique ON school_erp.library_book_orders USING btree (school_id, lower((order_code)::text)) WHERE (order_code IS NOT NULL);

CREATE UNIQUE INDEX library_books_accession_ci_unique ON school_erp.library_books USING btree (school_id, lower((accession_code)::text));

CREATE UNIQUE INDEX library_members_code_ci_unique ON school_erp.library_members USING btree (school_id, lower((member_code)::text));

CREATE UNIQUE INDEX messages_school_id_id_unique ON school_erp.messages USING btree (school_id, id);

CREATE UNIQUE INDEX notices_reference_unique ON school_erp.notices USING btree (school_id, lower((reference_no)::text)) WHERE (reference_no IS NOT NULL);

CREATE UNIQUE INDEX schools_code_lower_idx ON school_erp.schools USING btree (lower((school_code)::text));

CREATE UNIQUE INDEX super_admin_email_lower_idx ON school_erp.super_admins USING btree (lower((email)::text));

CREATE UNIQUE INDEX super_admin_username_lower_idx ON school_erp.super_admins USING btree (lower((username)::text));

CREATE VIEW school_erp."v_school_features" AS
 SELECT s.id AS school_id,
    f.id AS feature_id,
    f.feature_code,
    f.feature_name,
    f.category,
    f.is_core,
    f.is_available,
    f.default_enabled,
    sf.is_enabled AS school_override,
        CASE
            WHEN (NOT f.is_available) THEN false
            WHEN f.is_core THEN true
            WHEN (sf.is_enabled IS NOT NULL) THEN sf.is_enabled
            ELSE f.default_enabled
        END AS is_enabled,
    sf.reason,
    f.display_order
   FROM ((school_erp.schools s
     CROSS JOIN school_erp.product_features f)
     LEFT JOIN school_erp.school_features sf ON (((sf.school_id = s.id) AND (sf.feature_id = f.id))));

COMMIT;
