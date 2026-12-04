-- School ERP Platform Enhancements
-- Target: 98 database models
-- Additive database migration
BEGIN;
SET LOCAL lock_timeout = '10s';
SET LOCAL statement_timeout = '5min';
-- Prisma schema changes
-- AlterTable
ALTER TABLE "school_erp"."organizations" ADD COLUMN     "address" TEXT,
ADD COLUMN     "city" VARCHAR(100),
ADD COLUMN     "contact_person" VARCHAR(180),
ADD COLUMN     "created_by_super_admin_id" UUID,
ADD COLUMN     "email" VARCHAR(254),
ADD COLUMN     "organization_type_id" UUID,
ADD COLUMN     "phone" VARCHAR(30),
ADD COLUMN     "postal_code" VARCHAR(20),
ADD COLUMN     "state" VARCHAR(100),
ADD COLUMN     "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "school_erp"."schools" ADD COLUMN     "affiliation_number" VARCHAR(100),
ADD COLUMN     "contact_person" VARCHAR(180),
ADD COLUMN     "created_by_super_admin_id" UUID,
ADD COLUMN     "education_board_id" UUID,
ADD COLUMN     "school_type_id" UUID;

-- AlterTable
ALTER TABLE "school_erp"."super_admin_sessions" ADD COLUMN     "ip_address" VARCHAR(64),
ADD COLUMN     "last_rotated_at" TIMESTAMPTZ(6),
ADD COLUMN     "last_seen_at" TIMESTAMPTZ(6),
ADD COLUMN     "revocation_reason" VARCHAR(80),
ADD COLUMN     "user_agent" TEXT;

-- AlterTable
ALTER TABLE "school_erp"."super_admins" ADD COLUMN     "password_changed_at" TIMESTAMPTZ(6);

-- AlterTable
ALTER TABLE "school_erp"."user_sessions" ADD COLUMN     "ip_address" VARCHAR(64),
ADD COLUMN     "last_rotated_at" TIMESTAMPTZ(6),
ADD COLUMN     "last_seen_at" TIMESTAMPTZ(6),
ADD COLUMN     "revocation_reason" VARCHAR(80),
ADD COLUMN     "user_agent" TEXT;

-- CreateTable
CREATE TABLE "school_erp"."master_categories" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" VARCHAR(60) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "master_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."master_values" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "category_id" UUID NOT NULL,
    "code" VARCHAR(60) NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "master_values_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."subscription_plans" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" VARCHAR(60) NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "description" TEXT,
    "pricing_model" VARCHAR(30) NOT NULL,
    "billing_cycle" VARCHAR(30) NOT NULL,
    "unit_price" DECIMAL(12,2) NOT NULL,
    "setup_fee" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "currency" CHAR(3) NOT NULL DEFAULT 'INR',
    "max_students" INTEGER,
    "status" VARCHAR(20) NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subscription_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."subscription_plan_features" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "plan_id" UUID NOT NULL,
    "feature_id" UUID NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "subscription_plan_features_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."school_subscriptions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,
    "pricing_model" VARCHAR(30) NOT NULL,
    "billing_cycle" VARCHAR(30) NOT NULL,
    "billable_student_count" INTEGER NOT NULL DEFAULT 0,
    "agreed_unit_price" DECIMAL(12,2) NOT NULL,
    "setup_fee" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "discount_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "currency" CHAR(3) NOT NULL DEFAULT 'INR',
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'pending',
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "school_subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."subscription_invoices" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "subscription_id" UUID NOT NULL,
    "invoice_no" VARCHAR(60) NOT NULL,
    "issue_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "due_date" DATE NOT NULL,
    "subtotal" DECIMAL(12,2) NOT NULL,
    "discount_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "tax_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "total_amount" DECIMAL(12,2) NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'INR',
    "status" VARCHAR(20) NOT NULL DEFAULT 'unpaid',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subscription_invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."subscription_payments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "invoice_id" UUID NOT NULL,
    "receipt_no" VARCHAR(60) NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "payment_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "payment_method" VARCHAR(30) NOT NULL,
    "transaction_reference" VARCHAR(120),
    "idempotency_key" UUID,
    "status" VARCHAR(20) NOT NULL DEFAULT 'pending',
    "notes" TEXT,
    "recorded_by_super_admin_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subscription_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."subscription_renewals" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "previous_subscription_id" UUID NOT NULL,
    "new_subscription_id" UUID NOT NULL,
    "renewed_by_super_admin_id" UUID,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subscription_renewals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."support_tickets" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "ticket_no" VARCHAR(60) NOT NULL,
    "contact_person" VARCHAR(180) NOT NULL,
    "contact_email" VARCHAR(254) NOT NULL,
    "subject" VARCHAR(200) NOT NULL,
    "category" VARCHAR(60) NOT NULL,
    "priority" VARCHAR(20) NOT NULL DEFAULT 'medium',
    "description" TEXT NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'open',
    "assigned_super_admin_id" UUID,
    "opened_by_user_id" UUID,
    "resolution_notes" TEXT,
    "resolved_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "support_tickets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."support_ticket_messages" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "ticket_id" UUID NOT NULL,
    "sender_super_admin_id" UUID,
    "sender_user_id" UUID,
    "body" TEXT NOT NULL,
    "is_internal" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "support_ticket_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."platform_settings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "key" VARCHAR(100) NOT NULL,
    "value" JSONB NOT NULL,
    "description" TEXT,
    "updated_by_super_admin_id" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "platform_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "master_categories_code_key" ON "school_erp"."master_categories"("code");

-- CreateIndex
CREATE INDEX "master_values_category_id_is_active_sort_order_idx" ON "school_erp"."master_values"("category_id", "is_active", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "master_values_category_id_code_key" ON "school_erp"."master_values"("category_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "subscription_plans_code_key" ON "school_erp"."subscription_plans"("code");

-- CreateIndex
CREATE INDEX "subscription_plan_features_feature_id_idx" ON "school_erp"."subscription_plan_features"("feature_id");

-- CreateIndex
CREATE UNIQUE INDEX "subscription_plan_features_plan_id_feature_id_key" ON "school_erp"."subscription_plan_features"("plan_id", "feature_id");

-- CreateIndex
CREATE INDEX "school_subscriptions_school_id_status_end_date_idx" ON "school_erp"."school_subscriptions"("school_id", "status", "end_date");

-- CreateIndex
CREATE INDEX "school_subscriptions_status_end_date_idx" ON "school_erp"."school_subscriptions"("status", "end_date");

-- CreateIndex
CREATE UNIQUE INDEX "school_subscriptions_school_id_id_key" ON "school_erp"."school_subscriptions"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "one_active_platform_subscription_per_school" ON "school_erp"."school_subscriptions"("school_id") WHERE (status = 'active');

-- CreateIndex
CREATE UNIQUE INDEX "subscription_invoices_invoice_no_key" ON "school_erp"."subscription_invoices"("invoice_no");

-- CreateIndex
CREATE INDEX "subscription_invoices_school_id_status_due_date_idx" ON "school_erp"."subscription_invoices"("school_id", "status", "due_date");

-- CreateIndex
CREATE UNIQUE INDEX "subscription_invoices_school_id_id_key" ON "school_erp"."subscription_invoices"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "subscription_payments_receipt_no_key" ON "school_erp"."subscription_payments"("receipt_no");

-- CreateIndex
CREATE UNIQUE INDEX "subscription_payments_idempotency_key_key" ON "school_erp"."subscription_payments"("idempotency_key");

-- CreateIndex
CREATE INDEX "subscription_payments_school_id_payment_date_status_idx" ON "school_erp"."subscription_payments"("school_id", "payment_date", "status");

-- CreateIndex
CREATE UNIQUE INDEX "subscription_renewals_new_subscription_id_key" ON "school_erp"."subscription_renewals"("new_subscription_id");

-- CreateIndex
CREATE UNIQUE INDEX "subscription_renewals_school_id_new_subscription_id_key" ON "school_erp"."subscription_renewals"("school_id", "new_subscription_id");

-- CreateIndex
CREATE UNIQUE INDEX "subscription_renewals_school_id_previous_subscription_id_key" ON "school_erp"."subscription_renewals"("school_id", "previous_subscription_id");

-- CreateIndex
CREATE UNIQUE INDEX "support_tickets_ticket_no_key" ON "school_erp"."support_tickets"("ticket_no");

-- CreateIndex
CREATE INDEX "support_tickets_school_id_status_idx" ON "school_erp"."support_tickets"("school_id", "status");

-- CreateIndex
CREATE INDEX "support_tickets_assigned_super_admin_id_status_idx" ON "school_erp"."support_tickets"("assigned_super_admin_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "support_tickets_school_id_id_key" ON "school_erp"."support_tickets"("school_id", "id");

-- CreateIndex
CREATE INDEX "support_ticket_messages_school_id_ticket_id_created_at_idx" ON "school_erp"."support_ticket_messages"("school_id", "ticket_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "platform_settings_key_key" ON "school_erp"."platform_settings"("key");

-- CreateIndex
CREATE INDEX "super_admin_sessions_expires_at_idx" ON "school_erp"."super_admin_sessions"("expires_at");

-- CreateIndex
CREATE INDEX "user_sessions_expires_at_idx" ON "school_erp"."user_sessions"("expires_at");

-- AddForeignKey
ALTER TABLE "school_erp"."organizations" ADD CONSTRAINT "organizations_organization_type_id_fkey" FOREIGN KEY ("organization_type_id") REFERENCES "school_erp"."master_values"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."organizations" ADD CONSTRAINT "organizations_created_by_super_admin_id_fkey" FOREIGN KEY ("created_by_super_admin_id") REFERENCES "school_erp"."super_admins"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."schools" ADD CONSTRAINT "schools_school_type_id_fkey" FOREIGN KEY ("school_type_id") REFERENCES "school_erp"."master_values"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."schools" ADD CONSTRAINT "schools_education_board_id_fkey" FOREIGN KEY ("education_board_id") REFERENCES "school_erp"."master_values"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."schools" ADD CONSTRAINT "schools_created_by_super_admin_id_fkey" FOREIGN KEY ("created_by_super_admin_id") REFERENCES "school_erp"."super_admins"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."master_values" ADD CONSTRAINT "master_values_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "school_erp"."master_categories"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."subscription_plan_features" ADD CONSTRAINT "subscription_plan_features_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "school_erp"."subscription_plans"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."subscription_plan_features" ADD CONSTRAINT "subscription_plan_features_feature_id_fkey" FOREIGN KEY ("feature_id") REFERENCES "school_erp"."product_features"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."school_subscriptions" ADD CONSTRAINT "school_subscriptions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."school_subscriptions" ADD CONSTRAINT "school_subscriptions_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "school_erp"."subscription_plans"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."subscription_invoices" ADD CONSTRAINT "subscription_invoices_school_id_subscription_id_fkey" FOREIGN KEY ("school_id", "subscription_id") REFERENCES "school_erp"."school_subscriptions"("school_id", "id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."subscription_payments" ADD CONSTRAINT "subscription_payments_school_id_invoice_id_fkey" FOREIGN KEY ("school_id", "invoice_id") REFERENCES "school_erp"."subscription_invoices"("school_id", "id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."subscription_payments" ADD CONSTRAINT "subscription_payments_recorded_by_super_admin_id_fkey" FOREIGN KEY ("recorded_by_super_admin_id") REFERENCES "school_erp"."super_admins"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."subscription_renewals" ADD CONSTRAINT "subscription_renewals_school_id_previous_subscription_id_fkey" FOREIGN KEY ("school_id", "previous_subscription_id") REFERENCES "school_erp"."school_subscriptions"("school_id", "id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."subscription_renewals" ADD CONSTRAINT "subscription_renewals_school_id_new_subscription_id_fkey" FOREIGN KEY ("school_id", "new_subscription_id") REFERENCES "school_erp"."school_subscriptions"("school_id", "id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."subscription_renewals" ADD CONSTRAINT "subscription_renewals_renewed_by_super_admin_id_fkey" FOREIGN KEY ("renewed_by_super_admin_id") REFERENCES "school_erp"."super_admins"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."support_tickets" ADD CONSTRAINT "support_tickets_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."support_tickets" ADD CONSTRAINT "support_tickets_assigned_super_admin_id_fkey" FOREIGN KEY ("assigned_super_admin_id") REFERENCES "school_erp"."super_admins"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."support_tickets" ADD CONSTRAINT "support_tickets_school_id_opened_by_user_id_fkey" FOREIGN KEY ("school_id", "opened_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."support_ticket_messages" ADD CONSTRAINT "support_ticket_messages_school_id_ticket_id_fkey" FOREIGN KEY ("school_id", "ticket_id") REFERENCES "school_erp"."support_tickets"("school_id", "id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."support_ticket_messages" ADD CONSTRAINT "support_ticket_messages_sender_super_admin_id_fkey" FOREIGN KEY ("sender_super_admin_id") REFERENCES "school_erp"."super_admins"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."support_ticket_messages" ADD CONSTRAINT "support_ticket_messages_school_id_sender_user_id_fkey" FOREIGN KEY ("school_id", "sender_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."platform_settings" ADD CONSTRAINT "platform_settings_updated_by_super_admin_id_fkey" FOREIGN KEY ("updated_by_super_admin_id") REFERENCES "school_erp"."super_admins"("id") ON DELETE SET NULL ON UPDATE NO ACTION;


-- Additional business constraints
-- Subscription plan validation
ALTER TABLE school_erp.subscription_plans
ADD CONSTRAINT subscription_plans_price_check
CHECK (
    unit_price >= 0
    AND setup_fee >= 0
    AND (max_students IS NULL OR max_students > 0)
);
-- Subscription validation
ALTER TABLE school_erp.school_subscriptions
ADD CONSTRAINT school_subscriptions_date_check
CHECK (end_date > start_date);
ALTER TABLE school_erp.school_subscriptions
ADD CONSTRAINT school_subscriptions_amount_check
CHECK (
    billable_student_count >= 0
    AND agreed_unit_price >= 0
    AND setup_fee >= 0
    AND discount_amount >= 0
);
-- Invoice validation
ALTER TABLE school_erp.subscription_invoices
ADD CONSTRAINT subscription_invoices_date_check
CHECK (due_date >= issue_date);
ALTER TABLE school_erp.subscription_invoices
ADD CONSTRAINT subscription_invoices_amount_check
CHECK (
    subtotal >= 0
    AND discount_amount >= 0
    AND discount_amount <= subtotal
    AND tax_amount >= 0
    AND total_amount >= 0
    AND total_amount =
        subtotal - discount_amount + tax_amount
);
-- Payment validation
ALTER TABLE school_erp.subscription_payments
ADD CONSTRAINT subscription_payments_amount_check
CHECK (amount > 0);
-- Renewal validation
ALTER TABLE school_erp.subscription_renewals
ADD CONSTRAINT subscription_renewals_reference_check
CHECK (
    previous_subscription_id <> new_subscription_id
);
-- Support message sender validation
ALTER TABLE school_erp.support_ticket_messages
ADD CONSTRAINT support_ticket_messages_sender_check
CHECK (
    num_nonnulls(
        sender_super_admin_id,
        sender_user_id
    ) = 1
);
COMMIT;