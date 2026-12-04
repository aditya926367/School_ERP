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

