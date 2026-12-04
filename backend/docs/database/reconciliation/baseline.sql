-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "school_erp";

-- CreateTable
CREATE TABLE "school_erp"."academic_years" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "name" VARCHAR(40) NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "is_current" BOOLEAN NOT NULL DEFAULT false,
    "status" VARCHAR(20) NOT NULL DEFAULT 'planned',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "academic_years_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."admission_documents" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "admission_id" UUID NOT NULL,
    "file_asset_id" UUID NOT NULL,
    "doc_type" VARCHAR(80),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admission_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."admissions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "application_no" VARCHAR(60) NOT NULL,
    "academic_year_id" UUID,
    "applicant_name" VARCHAR(200) NOT NULL,
    "date_of_birth" DATE,
    "applying_for_class" VARCHAR(80),
    "parent_name" VARCHAR(180),
    "parent_phone" VARCHAR(30),
    "parent_email" VARCHAR(254),
    "application_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "status" VARCHAR(30) NOT NULL DEFAULT 'submitted',
    "remarks" TEXT,
    "student_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."announcements" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "content" TEXT NOT NULL,
    "target_audience" VARCHAR(40) NOT NULL DEFAULT 'all',
    "published_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(6),
    "created_by_user" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "announcements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."audit_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "user_id" UUID,
    "actor_name" VARCHAR(180),
    "role_name" VARCHAR(80),
    "action" VARCHAR(30) NOT NULL,
    "module" VARCHAR(100) NOT NULL,
    "description" TEXT NOT NULL,
    "ip_address" VARCHAR(64),
    "status" VARCHAR(20) NOT NULL DEFAULT 'Success',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."campuses" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "campus_code" VARCHAR(40) NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "address" TEXT,
    "phone" VARCHAR(30),
    "is_main" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "campuses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."certificate_templates" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "code" VARCHAR(60) NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "certificate_type" VARCHAR(40) NOT NULL,
    "body_template" TEXT NOT NULL,
    "background_file_id" UUID,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "certificate_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."class_subjects" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "class_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "teacher_staff_id" UUID,
    "academic_year_id" UUID NOT NULL,

    CONSTRAINT "class_subjects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."classes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "campus_id" UUID,
    "name" VARCHAR(80) NOT NULL,
    "sort_order" INTEGER,
    "status" VARCHAR(20) NOT NULL DEFAULT 'active',

    CONSTRAINT "classes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."exam_results" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "exam_subject_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "marks_obtained" DECIMAL(7,2),
    "grade" VARCHAR(10),
    "remarks" TEXT,
    "entered_by_staff_id" UUID,
    "published_at" TIMESTAMPTZ(6),
    "attendance_status" VARCHAR(20) NOT NULL DEFAULT 'pending',
    "entered_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exam_results_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."exam_subjects" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "exam_id" UUID NOT NULL,
    "section_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "max_marks" DECIMAL(7,2) NOT NULL,
    "pass_marks" DECIMAL(7,2) NOT NULL DEFAULT 0,
    "exam_date" DATE,
    "start_time" TIME(6),
    "end_time" TIME(6),
    "room_no" VARCHAR(60),
    "instructions" TEXT,

    CONSTRAINT "exam_subjects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."exams" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "academic_year_id" UUID NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "exam_type" VARCHAR(60),
    "start_date" DATE,
    "end_date" DATE,
    "status" VARCHAR(20) NOT NULL DEFAULT 'planned',
    "grading_scale_id" UUID,
    "published_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exams_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."expenses" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "expense_no" VARCHAR(60) NOT NULL,
    "expense_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "category" VARCHAR(100) NOT NULL,
    "payee" VARCHAR(180),
    "description" TEXT,
    "amount" DECIMAL(12,2) NOT NULL,
    "payment_mode" VARCHAR(30),
    "reference_no" VARCHAR(120),
    "recorded_by_user_id" UUID,
    "status" VARCHAR(20) NOT NULL DEFAULT 'paid',

    CONSTRAINT "expenses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."fee_discounts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "invoice_id" UUID,
    "discount_type" VARCHAR(20) NOT NULL,
    "value" DECIMAL(12,2) NOT NULL,
    "reason" TEXT,
    "approved_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "assignment_id" UUID,
    "status" VARCHAR(20) NOT NULL DEFAULT 'pending',
    "requested_by_user_id" UUID,
    "approved_at" TIMESTAMPTZ(6),
    "rejection_reason" TEXT,

    CONSTRAINT "fee_discounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."fee_heads" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "code" VARCHAR(40) NOT NULL,
    "description" TEXT,
    "is_optional" BOOLEAN NOT NULL DEFAULT false,
    "status" VARCHAR(20) NOT NULL DEFAULT 'active',

    CONSTRAINT "fee_heads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."fee_payments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "receipt_no" VARCHAR(60) NOT NULL,
    "payment_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "amount" DECIMAL(12,2) NOT NULL,
    "payment_mode" VARCHAR(30) NOT NULL,
    "transaction_reference" VARCHAR(120),
    "collected_by_user_id" UUID,
    "remarks" TEXT,
    "status" VARCHAR(20) NOT NULL DEFAULT 'success',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "idempotency_key" UUID,
    "request_hash" VARCHAR(64),
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fee_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."fee_structure_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "fee_structure_id" UUID NOT NULL,
    "fee_head_id" UUID NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "fee_structure_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."fee_structures" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "academic_year_id" UUID NOT NULL,
    "class_id" UUID NOT NULL,
    "name" VARCHAR(140) NOT NULL,
    "frequency" VARCHAR(20) NOT NULL,
    "due_day" SMALLINT,
    "status" VARCHAR(20) NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "description" TEXT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fee_structures_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."file_assets" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "category_id" UUID,
    "uploaded_by_user_id" UUID,
    "file_name" VARCHAR(255) NOT NULL,
    "mime_type" VARCHAR(120) NOT NULL,
    "file_size" INTEGER NOT NULL,
    "file_data" BYTEA NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "file_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."file_categories" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "code" VARCHAR(60) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "file_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."grading_scale_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "grading_scale_id" UUID NOT NULL,
    "grade" VARCHAR(10) NOT NULL,
    "min_percentage" DECIMAL(5,2) NOT NULL,
    "remarks" VARCHAR(200),

    CONSTRAINT "grading_scale_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."grading_scales" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "status" VARCHAR(20) NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "grading_scales_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."guardian_documents" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "guardian_id" UUID NOT NULL,
    "file_asset_id" UUID NOT NULL,
    "doc_type" VARCHAR(80),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "guardian_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."holidays" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "holiday_date" DATE NOT NULL,
    "holiday_type" VARCHAR(40) NOT NULL DEFAULT 'public',
    "description" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "academic_year_id" UUID,
    "end_date" DATE,

    CONSTRAINT "holidays_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."homework" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "academic_year_id" UUID NOT NULL,
    "section_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "teacher_staff_id" UUID NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "instructions" TEXT,
    "assigned_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "due_date" DATE,
    "attachment_url" TEXT,
    "status" VARCHAR(20) NOT NULL DEFAULT 'published',
    "max_marks" DECIMAL(7,2),

    CONSTRAINT "homework_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."homework_documents" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "homework_id" UUID NOT NULL,
    "file_asset_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "homework_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."homework_submission_documents" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "homework_submission_id" UUID NOT NULL,
    "file_asset_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "homework_submission_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."homework_submissions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "homework_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "submitted_at" TIMESTAMPTZ(6),
    "submission_text" TEXT,
    "attachment_url" TEXT,
    "marks" DECIMAL(7,2),
    "feedback" TEXT,
    "status" VARCHAR(20) NOT NULL DEFAULT 'pending',

    CONSTRAINT "homework_submissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."invoice_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "invoice_id" UUID NOT NULL,
    "fee_head_id" UUID NOT NULL,
    "description" VARCHAR(180),
    "quantity" DECIMAL(10,2) NOT NULL DEFAULT 1,
    "unit_amount" DECIMAL(12,2) NOT NULL,
    "line_total" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "invoice_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."issued_certificates" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "template_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "certificate_no" VARCHAR(80) NOT NULL,
    "issue_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "is_locked" BOOLEAN NOT NULL DEFAULT false,
    "remarks" TEXT,
    "issued_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "issued_certificates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."library_authors" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "name" VARCHAR(180) NOT NULL,
    "country" VARCHAR(100),

    CONSTRAINT "library_authors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."library_book_authors" (
    "school_id" UUID NOT NULL,
    "book_id" UUID NOT NULL,
    "author_id" UUID NOT NULL,

    CONSTRAINT "library_book_authors_pkey" PRIMARY KEY ("school_id","book_id","author_id")
);

-- CreateTable
CREATE TABLE "school_erp"."library_book_copies" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "book_id" UUID NOT NULL,
    "barcode" VARCHAR(80) NOT NULL,
    "copy_status" VARCHAR(20) NOT NULL DEFAULT 'available',
    "acquired_on" DATE,
    "purchase_price" DECIMAL(12,2),
    "condition_notes" TEXT,

    CONSTRAINT "library_book_copies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."library_book_fines" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "issue_id" UUID NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "paid_amount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "status" VARCHAR(20) NOT NULL DEFAULT 'unpaid',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "library_book_fines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."library_book_issues" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "copy_id" UUID NOT NULL,
    "member_id" UUID NOT NULL,
    "issued_on" DATE NOT NULL DEFAULT CURRENT_DATE,
    "due_date" DATE NOT NULL,
    "returned_on" DATE,
    "status" VARCHAR(20) NOT NULL DEFAULT 'issued',

    CONSTRAINT "library_book_issues_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."library_book_orders" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "order_code" VARCHAR(60),
    "title" VARCHAR(220) NOT NULL,
    "author_name" VARCHAR(180),
    "supplier_name" VARCHAR(180) NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "unit_price" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "order_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "received_date" DATE,
    "status" VARCHAR(30) NOT NULL DEFAULT 'Ordered',
    "created_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "library_book_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."library_books" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "category_id" UUID,
    "publisher_id" UUID,
    "isbn" VARCHAR(30),
    "accession_code" VARCHAR(60) NOT NULL,
    "title" VARCHAR(240) NOT NULL,
    "edition" VARCHAR(60),
    "publication_year" SMALLINT,
    "language" VARCHAR(60),
    "shelf_location" VARCHAR(100),
    "description" TEXT,
    "status" VARCHAR(20) NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "library_books_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."library_categories" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "status" VARCHAR(20) NOT NULL DEFAULT 'active',

    CONSTRAINT "library_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."library_members" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "student_id" UUID,
    "staff_id" UUID,
    "member_code" VARCHAR(60) NOT NULL,
    "member_type" VARCHAR(20) NOT NULL,
    "joined_on" DATE NOT NULL DEFAULT CURRENT_DATE,
    "status" VARCHAR(20) NOT NULL DEFAULT 'active',

    CONSTRAINT "library_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."library_publishers" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "name" VARCHAR(180) NOT NULL,
    "email" VARCHAR(254),
    "phone" VARCHAR(30),
    "address" TEXT,

    CONSTRAINT "library_publishers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."library_settings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "library_name" VARCHAR(160) NOT NULL DEFAULT 'Central Library',
    "open_time" VARCHAR(20) NOT NULL DEFAULT '08:00',
    "close_time" VARCHAR(20) NOT NULL DEFAULT '16:00',
    "working_days" TEXT[] DEFAULT ARRAY['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']::TEXT[],
    "student_max_books" INTEGER NOT NULL DEFAULT 2,
    "student_loan_days" INTEGER NOT NULL DEFAULT 14,
    "student_max_renewals" INTEGER NOT NULL DEFAULT 1,
    "staff_max_books" INTEGER NOT NULL DEFAULT 5,
    "staff_loan_days" INTEGER NOT NULL DEFAULT 30,
    "staff_max_renewals" INTEGER NOT NULL DEFAULT 2,
    "fine_per_day" DECIMAL(10,2) NOT NULL DEFAULT 5,
    "grace_days" INTEGER NOT NULL DEFAULT 0,
    "max_fine" DECIMAL(10,2) NOT NULL DEFAULT 500,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "library_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."library_stock_verifications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "book_id" UUID NOT NULL,
    "system_copies" INTEGER NOT NULL,
    "physical_count" INTEGER,
    "difference" INTEGER NOT NULL DEFAULT 0,
    "status" VARCHAR(30) NOT NULL DEFAULT 'Not counted',
    "remarks" TEXT,
    "verified_by_user_id" UUID,
    "verified_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "library_stock_verifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."messages" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "sender_user_id" UUID NOT NULL,
    "receiver_user_id" UUID,
    "subject" VARCHAR(200),
    "body" TEXT NOT NULL,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "sent_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."notices" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "body" TEXT NOT NULL,
    "target_audience" VARCHAR(40) NOT NULL DEFAULT 'all',
    "notice_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "created_by_user" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."organization_memberships" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "access_role" VARCHAR(30) NOT NULL DEFAULT 'owner',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organization_memberships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."organizations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_code" VARCHAR(40) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."parents_guardians" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "user_id" UUID,
    "first_name" VARCHAR(100) NOT NULL,
    "last_name" VARCHAR(100),
    "relationship" VARCHAR(40),
    "phone" VARCHAR(30) NOT NULL,
    "alternate_phone" VARCHAR(30),
    "email" VARCHAR(254),
    "occupation" VARCHAR(120),
    "address" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "parents_guardians_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."password_reset_tokens" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "used_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "password_reset_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."payment_allocations" (
    "school_id" UUID NOT NULL,
    "payment_id" UUID NOT NULL,
    "invoice_id" UUID NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "student_id" UUID NOT NULL,

    CONSTRAINT "payment_allocations_pkey" PRIMARY KEY ("school_id","payment_id","invoice_id")
);

-- CreateTable
CREATE TABLE "school_erp"."payroll_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "payroll_run_id" UUID NOT NULL,
    "staff_id" UUID NOT NULL,
    "present_days" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "basic" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "allowances" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "deductions" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "gross_pay" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "net_pay" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "payment_status" VARCHAR(20) NOT NULL DEFAULT 'unpaid',

    CONSTRAINT "payroll_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."payroll_runs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "payroll_month" DATE NOT NULL,
    "working_days" INTEGER NOT NULL DEFAULT 0,
    "status" VARCHAR(20) NOT NULL DEFAULT 'draft',
    "generated_by_user_id" UUID,
    "approved_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payroll_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."permissions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "permission_code" VARCHAR(100) NOT NULL,
    "module" VARCHAR(60) NOT NULL,
    "description" TEXT,

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."role_permissions" (
    "school_id" UUID NOT NULL,
    "role_id" UUID NOT NULL,
    "permission_id" UUID NOT NULL,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("school_id","role_id","permission_id")
);

-- CreateTable
CREATE TABLE "school_erp"."roles" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "role_code" VARCHAR(50) NOT NULL,
    "role_name" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "is_system_role" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."salary_payments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "payroll_item_id" UUID NOT NULL,
    "payment_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "amount" DECIMAL(12,2) NOT NULL,
    "payment_mode" VARCHAR(30) NOT NULL,
    "transaction_reference" VARCHAR(120),
    "paid_by_user_id" UUID,
    "remarks" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "salary_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."schools" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "email" VARCHAR(254),
    "phone" VARCHAR(30),
    "address" TEXT,
    "logo_file_id" UUID,
    "status" VARCHAR(20) NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "legal_name" VARCHAR(200),
    "website" TEXT,
    "city" VARCHAR(100),
    "state" VARCHAR(100),
    "postal_code" VARCHAR(20),
    "country" VARCHAR(100) NOT NULL DEFAULT 'India',
    "timezone" VARCHAR(80) NOT NULL DEFAULT 'Asia/Kolkata',
    "currency" CHAR(3) NOT NULL DEFAULT 'INR',
    "logo_url" TEXT,
    "organization_id" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "schools_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."sections" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "class_id" UUID NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "capacity" INTEGER,
    "status" VARCHAR(20) NOT NULL DEFAULT 'active',
    "class_teacher_staff_id" UUID,

    CONSTRAINT "sections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."staff" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "campus_id" UUID,
    "staff_code" VARCHAR(60) NOT NULL,
    "first_name" VARCHAR(100) NOT NULL,
    "last_name" VARCHAR(100),
    "designation" VARCHAR(100),
    "photo_file_id" UUID,
    "status" VARCHAR(20) NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "user_id" UUID,
    "staff_type" VARCHAR(30) NOT NULL DEFAULT 'non_teaching',
    "department" VARCHAR(100),
    "email" VARCHAR(254),
    "phone" VARCHAR(30),
    "joining_date" DATE,
    "qualification" VARCHAR(200),
    "gender" VARCHAR(20),
    "date_of_birth" DATE,
    "address" TEXT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."staff_attendance" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "staff_id" UUID NOT NULL,
    "attendance_date" DATE NOT NULL,
    "status" VARCHAR(20) NOT NULL,
    "remarks" TEXT,

    CONSTRAINT "staff_attendance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."student_attendance" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "academic_year_id" UUID NOT NULL,
    "section_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "attendance_date" DATE NOT NULL,
    "status" VARCHAR(20) NOT NULL,
    "remarks" TEXT,

    CONSTRAINT "student_attendance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."student_documents" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "file_asset_id" UUID NOT NULL,
    "doc_type" VARCHAR(80),
    "title" VARCHAR(180),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."student_enrollments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "academic_year_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "class_id" UUID NOT NULL,
    "section_id" UUID,
    "roll_no" VARCHAR(30),
    "status" VARCHAR(20) NOT NULL DEFAULT 'active',

    CONSTRAINT "student_enrollments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."student_fee_assignment_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "assignment_id" UUID NOT NULL,
    "fee_head_id" UUID NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "fee_head_name" VARCHAR(100) NOT NULL,
    "is_optional" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "student_fee_assignment_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."student_fee_assignments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "fee_structure_id" UUID NOT NULL,
    "assigned_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "assigned_by_user_id" UUID,
    "status" VARCHAR(20) NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_fee_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."student_guardians" (
    "school_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "guardian_id" UUID NOT NULL,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "student_guardians_pkey" PRIMARY KEY ("school_id","student_id","guardian_id")
);

-- CreateTable
CREATE TABLE "school_erp"."student_invoices" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "academic_year_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "invoice_no" VARCHAR(60) NOT NULL,
    "invoice_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "due_date" DATE,
    "total_amount" DECIMAL(12,2) NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'unpaid',
    "assignment_id" UUID,
    "billing_cycle" INTEGER,
    "period_start" DATE,
    "period_end" DATE,
    "subtotal" DECIMAL(12,2),
    "discount_amount" DECIMAL(12,2),
    "fine_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "source_discount_id" UUID,
    "generated_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."students" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "campus_id" UUID,
    "admission_no" VARCHAR(60) NOT NULL,
    "first_name" VARCHAR(100) NOT NULL,
    "last_name" VARCHAR(100),
    "date_of_birth" DATE,
    "gender" VARCHAR(20),
    "photo_file_id" UUID,
    "status" VARCHAR(20) NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "user_id" UUID,

    CONSTRAINT "students_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."subjects" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "code" VARCHAR(40) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'active',
    "subject_type" VARCHAR(20) NOT NULL DEFAULT 'core',
    "description" TEXT,

    CONSTRAINT "subjects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."system_settings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "timezone" VARCHAR(80) NOT NULL DEFAULT 'Asia/Kolkata',
    "date_format" VARCHAR(30) NOT NULL DEFAULT 'DD/MM/YYYY',
    "term_start" DATE,
    "term_end" DATE,
    "email_notifications" BOOLEAN NOT NULL DEFAULT true,
    "sms_notifications" BOOLEAN NOT NULL DEFAULT false,
    "whatsapp_notifications" BOOLEAN NOT NULL DEFAULT false,
    "admission_prefix" VARCHAR(30) NOT NULL DEFAULT 'ADM',
    "receipt_prefix" VARCHAR(30) NOT NULL DEFAULT 'REC',
    "student_id_prefix" VARCHAR(30) NOT NULL DEFAULT 'STU',
    "session_timeout_mins" INTEGER NOT NULL DEFAULT 30,
    "require_strong_passwords" BOOLEAN NOT NULL DEFAULT true,
    "two_factor_for_admins" BOOLEAN NOT NULL DEFAULT false,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "system_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."teacher_profiles" (
    "school_id" UUID NOT NULL,
    "staff_id" UUID NOT NULL,
    "class_teacher_section_id" UUID,
    "teaching_experience_years" DECIMAL(5,2),
    "employment_notes" TEXT,

    CONSTRAINT "teacher_profiles_pkey" PRIMARY KEY ("school_id","staff_id")
);

-- CreateTable
CREATE TABLE "school_erp"."timetable_entries" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "academic_year_id" UUID NOT NULL,
    "section_id" UUID NOT NULL,
    "day_of_week" SMALLINT NOT NULL,
    "period_no" SMALLINT NOT NULL,
    "subject_id" UUID,
    "teacher_staff_id" UUID,
    "start_time" TIME(6),
    "end_time" TIME(6),
    "room_no" VARCHAR(60),
    "period_type" VARCHAR(30) NOT NULL DEFAULT 'lecture',
    "title" VARCHAR(120),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "timetable_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."user_notification_preferences" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "pref_key" VARCHAR(60) NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_notification_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."user_roles" (
    "school_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "role_id" UUID NOT NULL,
    "assigned_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_roles_pkey" PRIMARY KEY ("school_id","user_id","role_id")
);

-- CreateTable
CREATE TABLE "school_erp"."user_sessions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "revoked_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_erp"."users" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "school_id" UUID NOT NULL,
    "campus_id" UUID,
    "email" VARCHAR(254) NOT NULL,
    "phone" VARCHAR(30),
    "password_hash" TEXT NOT NULL,
    "full_name" VARCHAR(180) NOT NULL,
    "avatar_file_id" UUID,
    "status" VARCHAR(20) NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "username" VARCHAR(100) NOT NULL,
    "avatar_url" TEXT,
    "email_verified_at" TIMESTAMPTZ(6),
    "last_login_at" TIMESTAMPTZ(6),
    "password_changed_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "one_current_academic_year_per_school" ON "school_erp"."academic_years"("school_id") WHERE (is_current);

-- CreateIndex
CREATE UNIQUE INDEX "academic_years_school_id_id_key" ON "school_erp"."academic_years"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "academic_years_school_id_name_key" ON "school_erp"."academic_years"("school_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "admission_documents_school_id_id_key" ON "school_erp"."admission_documents"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "admissions_school_id_application_no_key" ON "school_erp"."admissions"("school_id", "application_no");

-- CreateIndex
CREATE UNIQUE INDEX "admissions_school_id_id_key" ON "school_erp"."admissions"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "announcements_school_id_id_key" ON "school_erp"."announcements"("school_id", "id");

-- CreateIndex
CREATE INDEX "audit_logs_school_id_created_at_idx" ON "school_erp"."audit_logs"("school_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "audit_logs_school_id_id_key" ON "school_erp"."audit_logs"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "campuses_school_id_campus_code_key" ON "school_erp"."campuses"("school_id", "campus_code");

-- CreateIndex
CREATE UNIQUE INDEX "campuses_school_id_id_key" ON "school_erp"."campuses"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "certificate_templates_school_id_code_key" ON "school_erp"."certificate_templates"("school_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "certificate_templates_school_id_id_key" ON "school_erp"."certificate_templates"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "class_subjects_school_id_class_id_subject_id_academic_year__key" ON "school_erp"."class_subjects"("school_id", "class_id", "subject_id", "academic_year_id");

-- CreateIndex
CREATE UNIQUE INDEX "class_subjects_school_id_id_key" ON "school_erp"."class_subjects"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "classes_school_id_campus_id_name_key" ON "school_erp"."classes"("school_id", "campus_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "classes_school_id_id_key" ON "school_erp"."classes"("school_id", "id");

-- CreateIndex
CREATE INDEX "exam_results_student_idx" ON "school_erp"."exam_results"("school_id", "student_id");

-- CreateIndex
CREATE UNIQUE INDEX "exam_results_school_id_exam_subject_id_student_id_key" ON "school_erp"."exam_results"("school_id", "exam_subject_id", "student_id");

-- CreateIndex
CREATE INDEX "exam_subjects_schedule_idx" ON "school_erp"."exam_subjects"("school_id", "exam_id", "section_id", "exam_date");

-- CreateIndex
CREATE UNIQUE INDEX "exam_subjects_school_id_id_key" ON "school_erp"."exam_subjects"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "exam_subjects_section_subject_key" ON "school_erp"."exam_subjects"("school_id", "exam_id", "section_id", "subject_id");

-- CreateIndex
CREATE INDEX "exams_school_year_status_idx" ON "school_erp"."exams"("school_id", "academic_year_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "exams_school_id_id_key" ON "school_erp"."exams"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "expenses_school_id_expense_no_key" ON "school_erp"."expenses"("school_id", "expense_no");

-- CreateIndex
CREATE INDEX "fee_discounts_assignment_idx" ON "school_erp"."fee_discounts"("school_id", "assignment_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "fee_discounts_active_assignment_key" ON "school_erp"."fee_discounts"("school_id", "assignment_id") WHERE ((assignment_id IS NOT NULL) AND ((status)::text = ANY ((ARRAY['pending'::character varying, 'approved'::character varying])::text[])));

-- CreateIndex
CREATE UNIQUE INDEX "fee_discounts_assignment_discount_key" ON "school_erp"."fee_discounts"("school_id", "student_id", "assignment_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "fee_heads_school_id_code_key" ON "school_erp"."fee_heads"("school_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "fee_heads_school_id_id_key" ON "school_erp"."fee_heads"("school_id", "id");

-- CreateIndex
CREATE INDEX "fee_payments_student_date_idx" ON "school_erp"."fee_payments"("school_id", "student_id", "payment_date");

-- CreateIndex
CREATE INDEX "fee_payments_collection_date_idx" ON "school_erp"."fee_payments"("school_id", "payment_date", "status");

-- CreateIndex
CREATE UNIQUE INDEX "fee_payments_school_id_id_key" ON "school_erp"."fee_payments"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "fee_payments_school_id_receipt_no_key" ON "school_erp"."fee_payments"("school_id", "receipt_no");

-- CreateIndex
CREATE UNIQUE INDEX "fee_payments_school_student_id_key" ON "school_erp"."fee_payments"("school_id", "student_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "fee_payments_idempotency_key" ON "school_erp"."fee_payments"("school_id", "idempotency_key");

-- CreateIndex
CREATE UNIQUE INDEX "fee_payments_mode_reference_key" ON "school_erp"."fee_payments"("school_id", "payment_mode", "transaction_reference");

-- CreateIndex
CREATE UNIQUE INDEX "fee_structure_items_school_id_fee_structure_id_fee_head_id_key" ON "school_erp"."fee_structure_items"("school_id", "fee_structure_id", "fee_head_id");

-- CreateIndex
CREATE INDEX "fee_structures_year_class_idx" ON "school_erp"."fee_structures"("school_id", "academic_year_id", "class_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "fee_structures_school_id_id_key" ON "school_erp"."fee_structures"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "file_assets_school_id_id_key" ON "school_erp"."file_assets"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "file_categories_school_id_code_key" ON "school_erp"."file_categories"("school_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "file_categories_school_id_id_key" ON "school_erp"."file_categories"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "grading_scale_items_grade_key" ON "school_erp"."grading_scale_items"("school_id", "grading_scale_id", "grade");

-- CreateIndex
CREATE UNIQUE INDEX "grading_scale_items_percentage_key" ON "school_erp"."grading_scale_items"("school_id", "grading_scale_id", "min_percentage");

-- CreateIndex
CREATE UNIQUE INDEX "grading_scale_items_school_id_key" ON "school_erp"."grading_scale_items"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "grading_scales_school_id_key" ON "school_erp"."grading_scales"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "grading_scales_school_name_key" ON "school_erp"."grading_scales"("school_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "guardian_documents_school_id_id_key" ON "school_erp"."guardian_documents"("school_id", "id");

-- CreateIndex
CREATE INDEX "holidays_school_year_date_idx" ON "school_erp"."holidays"("school_id", "academic_year_id", "holiday_date");

-- CreateIndex
CREATE UNIQUE INDEX "holidays_school_id_holiday_date_title_key" ON "school_erp"."holidays"("school_id", "holiday_date", "title");

-- CreateIndex
CREATE UNIQUE INDEX "holidays_school_id_id_key" ON "school_erp"."holidays"("school_id", "id");

-- CreateIndex
CREATE INDEX "homework_section_date_idx" ON "school_erp"."homework"("school_id", "academic_year_id", "section_id", "assigned_date");

-- CreateIndex
CREATE INDEX "homework_teacher_idx" ON "school_erp"."homework"("school_id", "teacher_staff_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "homework_school_id_id_key" ON "school_erp"."homework"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "homework_documents_school_id_id_key" ON "school_erp"."homework_documents"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "homework_submission_documents_school_id_id_key" ON "school_erp"."homework_submission_documents"("school_id", "id");

-- CreateIndex
CREATE INDEX "homework_submission_student_idx" ON "school_erp"."homework_submissions"("school_id", "student_id");

-- CreateIndex
CREATE UNIQUE INDEX "homework_submissions_school_id_homework_id_student_id_key" ON "school_erp"."homework_submissions"("school_id", "homework_id", "student_id");

-- CreateIndex
CREATE UNIQUE INDEX "homework_submissions_school_id_id_key" ON "school_erp"."homework_submissions"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "issued_certificates_school_id_certificate_no_key" ON "school_erp"."issued_certificates"("school_id", "certificate_no");

-- CreateIndex
CREATE UNIQUE INDEX "issued_certificates_school_id_id_key" ON "school_erp"."issued_certificates"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "library_authors_school_id_id_key" ON "school_erp"."library_authors"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "library_authors_school_id_name_key" ON "school_erp"."library_authors"("school_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "library_book_copies_school_id_barcode_key" ON "school_erp"."library_book_copies"("school_id", "barcode");

-- CreateIndex
CREATE UNIQUE INDEX "library_book_copies_school_id_id_key" ON "school_erp"."library_book_copies"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "library_book_fines_school_id_id_key" ON "school_erp"."library_book_fines"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "library_book_issues_school_id_id_key" ON "school_erp"."library_book_issues"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "library_book_orders_school_id_id_key" ON "school_erp"."library_book_orders"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "library_books_school_id_accession_code_key" ON "school_erp"."library_books"("school_id", "accession_code");

-- CreateIndex
CREATE UNIQUE INDEX "library_books_school_id_id_key" ON "school_erp"."library_books"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "library_categories_school_id_id_key" ON "school_erp"."library_categories"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "library_categories_school_id_name_key" ON "school_erp"."library_categories"("school_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "library_members_school_id_id_key" ON "school_erp"."library_members"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "library_members_school_id_member_code_key" ON "school_erp"."library_members"("school_id", "member_code");

-- CreateIndex
CREATE UNIQUE INDEX "library_publishers_school_id_id_key" ON "school_erp"."library_publishers"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "library_publishers_school_id_name_key" ON "school_erp"."library_publishers"("school_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "library_settings_school_id_key" ON "school_erp"."library_settings"("school_id");

-- CreateIndex
CREATE UNIQUE INDEX "library_settings_school_id_id_key" ON "school_erp"."library_settings"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "library_stock_verifications_school_id_id_key" ON "school_erp"."library_stock_verifications"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "messages_school_id_id_key" ON "school_erp"."messages"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "notices_school_id_id_key" ON "school_erp"."notices"("school_id", "id");

-- CreateIndex
CREATE INDEX "organization_memberships_school_id_user_id_idx" ON "school_erp"."organization_memberships"("school_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "organization_memberships_org_user_key" ON "school_erp"."organization_memberships"("organization_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "organizations_organization_code_key" ON "school_erp"."organizations"("organization_code");

-- CreateIndex
CREATE UNIQUE INDEX "parents_guardians_school_id_id_key" ON "school_erp"."parents_guardians"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "parents_guardians_school_id_user_id_key" ON "school_erp"."parents_guardians"("school_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "password_reset_tokens_token_hash_key" ON "school_erp"."password_reset_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "payment_allocations_invoice_idx" ON "school_erp"."payment_allocations"("school_id", "invoice_id");

-- CreateIndex
CREATE INDEX "payment_allocations_student_idx" ON "school_erp"."payment_allocations"("school_id", "student_id");

-- CreateIndex
CREATE UNIQUE INDEX "payroll_items_school_id_id_key" ON "school_erp"."payroll_items"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "payroll_items_school_id_payroll_run_id_staff_id_key" ON "school_erp"."payroll_items"("school_id", "payroll_run_id", "staff_id");

-- CreateIndex
CREATE UNIQUE INDEX "payroll_runs_school_id_id_key" ON "school_erp"."payroll_runs"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "payroll_runs_school_id_payroll_month_key" ON "school_erp"."payroll_runs"("school_id", "payroll_month");

-- CreateIndex
CREATE UNIQUE INDEX "permissions_permission_code_key" ON "school_erp"."permissions"("permission_code");

-- CreateIndex
CREATE UNIQUE INDEX "roles_school_id_id_key" ON "school_erp"."roles"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "roles_school_id_role_code_key" ON "school_erp"."roles"("school_id", "role_code");

-- CreateIndex
CREATE UNIQUE INDEX "salary_payments_school_id_id_key" ON "school_erp"."salary_payments"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "schools_school_code_key" ON "school_erp"."schools"("school_code");

-- CreateIndex
CREATE UNIQUE INDEX "schools_organization_id_id_key" ON "school_erp"."schools"("organization_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "sections_school_id_class_id_id_key" ON "school_erp"."sections"("school_id", "class_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "sections_school_id_class_id_name_key" ON "school_erp"."sections"("school_id", "class_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "sections_school_id_id_key" ON "school_erp"."sections"("school_id", "id");

-- CreateIndex
CREATE INDEX "staff_school_type_status_idx" ON "school_erp"."staff"("school_id", "staff_type", "status");

-- CreateIndex
CREATE UNIQUE INDEX "staff_school_id_id_key" ON "school_erp"."staff"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "staff_school_id_staff_code_key" ON "school_erp"."staff"("school_id", "staff_code");

-- CreateIndex
CREATE UNIQUE INDEX "staff_school_id_user_id_key" ON "school_erp"."staff"("school_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "staff_attendance_school_id_id_key" ON "school_erp"."staff_attendance"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "staff_attendance_school_id_staff_id_attendance_date_key" ON "school_erp"."staff_attendance"("school_id", "staff_id", "attendance_date");

-- CreateIndex
CREATE UNIQUE INDEX "student_attendance_school_id_id_key" ON "school_erp"."student_attendance"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "student_attendance_school_id_student_id_attendance_date_key" ON "school_erp"."student_attendance"("school_id", "student_id", "attendance_date");

-- CreateIndex
CREATE UNIQUE INDEX "student_documents_school_id_id_key" ON "school_erp"."student_documents"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "student_enrollments_school_id_academic_year_id_student_id_key" ON "school_erp"."student_enrollments"("school_id", "academic_year_id", "student_id");

-- CreateIndex
CREATE UNIQUE INDEX "student_enrollments_school_id_id_key" ON "school_erp"."student_enrollments"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "student_fee_assignment_items_unique_key" ON "school_erp"."student_fee_assignment_items"("school_id", "assignment_id", "fee_head_id");

-- CreateIndex
CREATE INDEX "student_fee_assignments_structure_idx" ON "school_erp"."student_fee_assignments"("school_id", "fee_structure_id", "status");

-- CreateIndex
CREATE INDEX "student_fee_assignments_student_idx" ON "school_erp"."student_fee_assignments"("school_id", "student_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "student_fee_assignments_active_key" ON "school_erp"."student_fee_assignments"("school_id", "student_id", "fee_structure_id") WHERE ((status)::text = 'active'::text);

-- CreateIndex
CREATE UNIQUE INDEX "student_fee_assignments_school_id_key" ON "school_erp"."student_fee_assignments"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "student_fee_assignments_student_id_key" ON "school_erp"."student_fee_assignments"("school_id", "student_id", "id");

-- CreateIndex
CREATE INDEX "student_invoices_student_idx" ON "school_erp"."student_invoices"("school_id", "student_id", "academic_year_id", "status");

-- CreateIndex
CREATE INDEX "student_invoices_assignment_idx" ON "school_erp"."student_invoices"("school_id", "assignment_id");

-- CreateIndex
CREATE INDEX "student_invoices_due_status_idx" ON "school_erp"."student_invoices"("school_id", "status", "due_date");

-- CreateIndex
CREATE UNIQUE INDEX "student_invoices_school_id_id_key" ON "school_erp"."student_invoices"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "student_invoices_school_id_invoice_no_key" ON "school_erp"."student_invoices"("school_id", "invoice_no");

-- CreateIndex
CREATE UNIQUE INDEX "student_invoices_school_student_id_key" ON "school_erp"."student_invoices"("school_id", "student_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "student_invoices_assignment_cycle_key" ON "school_erp"."student_invoices"("school_id", "assignment_id", "billing_cycle");

-- CreateIndex
CREATE UNIQUE INDEX "students_school_id_admission_no_key" ON "school_erp"."students"("school_id", "admission_no");

-- CreateIndex
CREATE UNIQUE INDEX "students_school_id_id_key" ON "school_erp"."students"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "students_school_id_user_id_key" ON "school_erp"."students"("school_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "subjects_school_id_code_key" ON "school_erp"."subjects"("school_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "subjects_school_id_id_key" ON "school_erp"."subjects"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "system_settings_school_id_key" ON "school_erp"."system_settings"("school_id");

-- CreateIndex
CREATE UNIQUE INDEX "system_settings_school_id_id_key" ON "school_erp"."system_settings"("school_id", "id");

-- CreateIndex
CREATE INDEX "timetable_teacher_schedule_idx" ON "school_erp"."timetable_entries"("school_id", "academic_year_id", "teacher_staff_id", "day_of_week");

-- CreateIndex
CREATE UNIQUE INDEX "timetable_entries_school_id_id_key" ON "school_erp"."timetable_entries"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "timetable_section_period_key" ON "school_erp"."timetable_entries"("school_id", "academic_year_id", "section_id", "day_of_week", "period_no");

-- CreateIndex
CREATE UNIQUE INDEX "user_notification_preferences_school_id_id_key" ON "school_erp"."user_notification_preferences"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "user_notification_preferences_school_id_user_id_pref_key_key" ON "school_erp"."user_notification_preferences"("school_id", "user_id", "pref_key");

-- CreateIndex
CREATE INDEX "user_roles_school_id_role_id_idx" ON "school_erp"."user_roles"("school_id", "role_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_sessions_token_hash_key" ON "school_erp"."user_sessions"("token_hash");

-- CreateIndex
CREATE INDEX "user_sessions_school_id_user_id_expires_at_idx" ON "school_erp"."user_sessions"("school_id", "user_id", "expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "users_school_id_email_key" ON "school_erp"."users"("school_id", "email");

-- CreateIndex
CREATE UNIQUE INDEX "users_school_id_id_key" ON "school_erp"."users"("school_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "users_school_id_username_key" ON "school_erp"."users"("school_id", "username");

-- AddForeignKey
ALTER TABLE "school_erp"."academic_years" ADD CONSTRAINT "academic_years_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."admission_documents" ADD CONSTRAINT "admission_documents_school_id_admission_id_fkey" FOREIGN KEY ("school_id", "admission_id") REFERENCES "school_erp"."admissions"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."admission_documents" ADD CONSTRAINT "admission_documents_school_id_file_asset_id_fkey" FOREIGN KEY ("school_id", "file_asset_id") REFERENCES "school_erp"."file_assets"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."admission_documents" ADD CONSTRAINT "admission_documents_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."admissions" ADD CONSTRAINT "admissions_school_id_academic_year_id_fkey" FOREIGN KEY ("school_id", "academic_year_id") REFERENCES "school_erp"."academic_years"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."admissions" ADD CONSTRAINT "admissions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."admissions" ADD CONSTRAINT "admissions_school_id_student_id_fkey" FOREIGN KEY ("school_id", "student_id") REFERENCES "school_erp"."students"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."announcements" ADD CONSTRAINT "announcements_school_id_created_by_user_fkey" FOREIGN KEY ("school_id", "created_by_user") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."announcements" ADD CONSTRAINT "announcements_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."audit_logs" ADD CONSTRAINT "audit_logs_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."audit_logs" ADD CONSTRAINT "audit_logs_school_id_user_id_fkey" FOREIGN KEY ("school_id", "user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."campuses" ADD CONSTRAINT "campuses_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."certificate_templates" ADD CONSTRAINT "certificate_templates_school_id_background_file_id_fkey" FOREIGN KEY ("school_id", "background_file_id") REFERENCES "school_erp"."file_assets"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."certificate_templates" ADD CONSTRAINT "certificate_templates_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."class_subjects" ADD CONSTRAINT "class_subjects_school_id_academic_year_id_fkey" FOREIGN KEY ("school_id", "academic_year_id") REFERENCES "school_erp"."academic_years"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."class_subjects" ADD CONSTRAINT "class_subjects_school_id_class_id_fkey" FOREIGN KEY ("school_id", "class_id") REFERENCES "school_erp"."classes"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."class_subjects" ADD CONSTRAINT "class_subjects_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."class_subjects" ADD CONSTRAINT "class_subjects_school_id_subject_id_fkey" FOREIGN KEY ("school_id", "subject_id") REFERENCES "school_erp"."subjects"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."class_subjects" ADD CONSTRAINT "class_subjects_school_id_teacher_staff_id_fkey" FOREIGN KEY ("school_id", "teacher_staff_id") REFERENCES "school_erp"."staff"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."classes" ADD CONSTRAINT "classes_school_id_campus_id_fkey" FOREIGN KEY ("school_id", "campus_id") REFERENCES "school_erp"."campuses"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."classes" ADD CONSTRAINT "classes_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."exam_results" ADD CONSTRAINT "exam_results_school_id_entered_by_staff_id_fkey" FOREIGN KEY ("school_id", "entered_by_staff_id") REFERENCES "school_erp"."staff"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."exam_results" ADD CONSTRAINT "exam_results_school_id_exam_subject_id_fkey" FOREIGN KEY ("school_id", "exam_subject_id") REFERENCES "school_erp"."exam_subjects"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."exam_results" ADD CONSTRAINT "exam_results_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."exam_results" ADD CONSTRAINT "exam_results_school_id_student_id_fkey" FOREIGN KEY ("school_id", "student_id") REFERENCES "school_erp"."students"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."exam_subjects" ADD CONSTRAINT "exam_subjects_school_id_exam_id_fkey" FOREIGN KEY ("school_id", "exam_id") REFERENCES "school_erp"."exams"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."exam_subjects" ADD CONSTRAINT "exam_subjects_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."exam_subjects" ADD CONSTRAINT "exam_subjects_school_id_section_id_fkey" FOREIGN KEY ("school_id", "section_id") REFERENCES "school_erp"."sections"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."exam_subjects" ADD CONSTRAINT "exam_subjects_school_id_subject_id_fkey" FOREIGN KEY ("school_id", "subject_id") REFERENCES "school_erp"."subjects"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."exams" ADD CONSTRAINT "exams_grading_scale_fkey" FOREIGN KEY ("school_id", "grading_scale_id") REFERENCES "school_erp"."grading_scales"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."exams" ADD CONSTRAINT "exams_school_id_academic_year_id_fkey" FOREIGN KEY ("school_id", "academic_year_id") REFERENCES "school_erp"."academic_years"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."exams" ADD CONSTRAINT "exams_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."expenses" ADD CONSTRAINT "expenses_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."expenses" ADD CONSTRAINT "expenses_school_id_recorded_by_user_id_fkey" FOREIGN KEY ("school_id", "recorded_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."fee_discounts" ADD CONSTRAINT "fee_discounts_assignment_fkey" FOREIGN KEY ("school_id", "student_id", "assignment_id") REFERENCES "school_erp"."student_fee_assignments"("school_id", "student_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."fee_discounts" ADD CONSTRAINT "fee_discounts_invoice_student_fkey" FOREIGN KEY ("school_id", "student_id", "invoice_id") REFERENCES "school_erp"."student_invoices"("school_id", "student_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."fee_discounts" ADD CONSTRAINT "fee_discounts_requester_fkey" FOREIGN KEY ("school_id", "requested_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."fee_discounts" ADD CONSTRAINT "fee_discounts_school_id_approved_by_user_id_fkey" FOREIGN KEY ("school_id", "approved_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."fee_discounts" ADD CONSTRAINT "fee_discounts_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."fee_discounts" ADD CONSTRAINT "fee_discounts_school_id_student_id_fkey" FOREIGN KEY ("school_id", "student_id") REFERENCES "school_erp"."students"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."fee_heads" ADD CONSTRAINT "fee_heads_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."fee_payments" ADD CONSTRAINT "fee_payments_school_id_collected_by_user_id_fkey" FOREIGN KEY ("school_id", "collected_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."fee_payments" ADD CONSTRAINT "fee_payments_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."fee_payments" ADD CONSTRAINT "fee_payments_school_id_student_id_fkey" FOREIGN KEY ("school_id", "student_id") REFERENCES "school_erp"."students"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."fee_structure_items" ADD CONSTRAINT "fee_structure_items_school_id_fee_head_id_fkey" FOREIGN KEY ("school_id", "fee_head_id") REFERENCES "school_erp"."fee_heads"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."fee_structure_items" ADD CONSTRAINT "fee_structure_items_school_id_fee_structure_id_fkey" FOREIGN KEY ("school_id", "fee_structure_id") REFERENCES "school_erp"."fee_structures"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."fee_structure_items" ADD CONSTRAINT "fee_structure_items_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."fee_structures" ADD CONSTRAINT "fee_structures_school_id_academic_year_id_fkey" FOREIGN KEY ("school_id", "academic_year_id") REFERENCES "school_erp"."academic_years"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."fee_structures" ADD CONSTRAINT "fee_structures_school_id_class_id_fkey" FOREIGN KEY ("school_id", "class_id") REFERENCES "school_erp"."classes"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."fee_structures" ADD CONSTRAINT "fee_structures_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."file_assets" ADD CONSTRAINT "file_assets_school_id_category_id_fkey" FOREIGN KEY ("school_id", "category_id") REFERENCES "school_erp"."file_categories"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."file_assets" ADD CONSTRAINT "file_assets_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."file_assets" ADD CONSTRAINT "file_assets_school_id_uploaded_by_user_id_fkey" FOREIGN KEY ("school_id", "uploaded_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."file_categories" ADD CONSTRAINT "file_categories_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."grading_scale_items" ADD CONSTRAINT "grading_scale_items_scale_fkey" FOREIGN KEY ("school_id", "grading_scale_id") REFERENCES "school_erp"."grading_scales"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."grading_scale_items" ADD CONSTRAINT "grading_scale_items_school_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."grading_scales" ADD CONSTRAINT "grading_scales_school_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."guardian_documents" ADD CONSTRAINT "guardian_documents_school_id_file_asset_id_fkey" FOREIGN KEY ("school_id", "file_asset_id") REFERENCES "school_erp"."file_assets"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."guardian_documents" ADD CONSTRAINT "guardian_documents_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."guardian_documents" ADD CONSTRAINT "guardian_documents_school_id_guardian_id_fkey" FOREIGN KEY ("school_id", "guardian_id") REFERENCES "school_erp"."parents_guardians"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."holidays" ADD CONSTRAINT "holidays_academic_year_fkey" FOREIGN KEY ("school_id", "academic_year_id") REFERENCES "school_erp"."academic_years"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."holidays" ADD CONSTRAINT "holidays_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."homework" ADD CONSTRAINT "homework_school_id_academic_year_id_fkey" FOREIGN KEY ("school_id", "academic_year_id") REFERENCES "school_erp"."academic_years"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."homework" ADD CONSTRAINT "homework_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."homework" ADD CONSTRAINT "homework_school_id_section_id_fkey" FOREIGN KEY ("school_id", "section_id") REFERENCES "school_erp"."sections"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."homework" ADD CONSTRAINT "homework_school_id_subject_id_fkey" FOREIGN KEY ("school_id", "subject_id") REFERENCES "school_erp"."subjects"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."homework" ADD CONSTRAINT "homework_school_id_teacher_staff_id_fkey" FOREIGN KEY ("school_id", "teacher_staff_id") REFERENCES "school_erp"."staff"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."homework_documents" ADD CONSTRAINT "homework_documents_school_id_file_asset_id_fkey" FOREIGN KEY ("school_id", "file_asset_id") REFERENCES "school_erp"."file_assets"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."homework_documents" ADD CONSTRAINT "homework_documents_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."homework_documents" ADD CONSTRAINT "homework_documents_school_id_homework_id_fkey" FOREIGN KEY ("school_id", "homework_id") REFERENCES "school_erp"."homework"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."homework_submission_documents" ADD CONSTRAINT "homework_submission_documents_school_id_file_asset_id_fkey" FOREIGN KEY ("school_id", "file_asset_id") REFERENCES "school_erp"."file_assets"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."homework_submission_documents" ADD CONSTRAINT "homework_submission_documents_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."homework_submission_documents" ADD CONSTRAINT "homework_submission_documents_school_id_homework_submissio_fkey" FOREIGN KEY ("school_id", "homework_submission_id") REFERENCES "school_erp"."homework_submissions"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."homework_submissions" ADD CONSTRAINT "homework_submissions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."homework_submissions" ADD CONSTRAINT "homework_submissions_school_id_homework_id_fkey" FOREIGN KEY ("school_id", "homework_id") REFERENCES "school_erp"."homework"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."homework_submissions" ADD CONSTRAINT "homework_submissions_school_id_student_id_fkey" FOREIGN KEY ("school_id", "student_id") REFERENCES "school_erp"."students"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."invoice_items" ADD CONSTRAINT "invoice_items_school_id_fee_head_id_fkey" FOREIGN KEY ("school_id", "fee_head_id") REFERENCES "school_erp"."fee_heads"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."invoice_items" ADD CONSTRAINT "invoice_items_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."invoice_items" ADD CONSTRAINT "invoice_items_school_id_invoice_id_fkey" FOREIGN KEY ("school_id", "invoice_id") REFERENCES "school_erp"."student_invoices"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."issued_certificates" ADD CONSTRAINT "issued_certificates_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."issued_certificates" ADD CONSTRAINT "issued_certificates_school_id_issued_by_user_id_fkey" FOREIGN KEY ("school_id", "issued_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."issued_certificates" ADD CONSTRAINT "issued_certificates_school_id_student_id_fkey" FOREIGN KEY ("school_id", "student_id") REFERENCES "school_erp"."students"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."issued_certificates" ADD CONSTRAINT "issued_certificates_school_id_template_id_fkey" FOREIGN KEY ("school_id", "template_id") REFERENCES "school_erp"."certificate_templates"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_authors" ADD CONSTRAINT "library_authors_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_book_authors" ADD CONSTRAINT "library_book_authors_school_id_author_id_fkey" FOREIGN KEY ("school_id", "author_id") REFERENCES "school_erp"."library_authors"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_book_authors" ADD CONSTRAINT "library_book_authors_school_id_book_id_fkey" FOREIGN KEY ("school_id", "book_id") REFERENCES "school_erp"."library_books"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_book_authors" ADD CONSTRAINT "library_book_authors_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_book_copies" ADD CONSTRAINT "library_book_copies_school_id_book_id_fkey" FOREIGN KEY ("school_id", "book_id") REFERENCES "school_erp"."library_books"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_book_copies" ADD CONSTRAINT "library_book_copies_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_book_fines" ADD CONSTRAINT "library_book_fines_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_book_fines" ADD CONSTRAINT "library_book_fines_school_id_issue_id_fkey" FOREIGN KEY ("school_id", "issue_id") REFERENCES "school_erp"."library_book_issues"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_book_issues" ADD CONSTRAINT "library_book_issues_school_id_copy_id_fkey" FOREIGN KEY ("school_id", "copy_id") REFERENCES "school_erp"."library_book_copies"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_book_issues" ADD CONSTRAINT "library_book_issues_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_book_issues" ADD CONSTRAINT "library_book_issues_school_id_member_id_fkey" FOREIGN KEY ("school_id", "member_id") REFERENCES "school_erp"."library_members"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_book_orders" ADD CONSTRAINT "library_book_orders_school_id_created_by_user_id_fkey" FOREIGN KEY ("school_id", "created_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_book_orders" ADD CONSTRAINT "library_book_orders_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_books" ADD CONSTRAINT "library_books_school_id_category_id_fkey" FOREIGN KEY ("school_id", "category_id") REFERENCES "school_erp"."library_categories"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_books" ADD CONSTRAINT "library_books_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_books" ADD CONSTRAINT "library_books_school_id_publisher_id_fkey" FOREIGN KEY ("school_id", "publisher_id") REFERENCES "school_erp"."library_publishers"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_categories" ADD CONSTRAINT "library_categories_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_members" ADD CONSTRAINT "library_members_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_members" ADD CONSTRAINT "library_members_school_id_staff_id_fkey" FOREIGN KEY ("school_id", "staff_id") REFERENCES "school_erp"."staff"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_members" ADD CONSTRAINT "library_members_school_id_student_id_fkey" FOREIGN KEY ("school_id", "student_id") REFERENCES "school_erp"."students"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_publishers" ADD CONSTRAINT "library_publishers_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_settings" ADD CONSTRAINT "library_settings_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_stock_verifications" ADD CONSTRAINT "library_stock_verifications_school_id_book_id_fkey" FOREIGN KEY ("school_id", "book_id") REFERENCES "school_erp"."library_books"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_stock_verifications" ADD CONSTRAINT "library_stock_verifications_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."library_stock_verifications" ADD CONSTRAINT "library_stock_verifications_school_id_verified_by_user_id_fkey" FOREIGN KEY ("school_id", "verified_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."messages" ADD CONSTRAINT "messages_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."messages" ADD CONSTRAINT "messages_school_id_receiver_user_id_fkey" FOREIGN KEY ("school_id", "receiver_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."messages" ADD CONSTRAINT "messages_school_id_sender_user_id_fkey" FOREIGN KEY ("school_id", "sender_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."notices" ADD CONSTRAINT "notices_school_id_created_by_user_fkey" FOREIGN KEY ("school_id", "created_by_user") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."notices" ADD CONSTRAINT "notices_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."organization_memberships" ADD CONSTRAINT "organization_memberships_home_org_fkey" FOREIGN KEY ("organization_id", "school_id") REFERENCES "school_erp"."schools"("organization_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."organization_memberships" ADD CONSTRAINT "organization_memberships_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "school_erp"."organizations"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."organization_memberships" ADD CONSTRAINT "organization_memberships_school_id_user_id_fkey" FOREIGN KEY ("school_id", "user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."parents_guardians" ADD CONSTRAINT "parents_guardians_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."parents_guardians" ADD CONSTRAINT "parents_guardians_school_id_user_id_fkey" FOREIGN KEY ("school_id", "user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_school_id_user_id_fkey" FOREIGN KEY ("school_id", "user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."payment_allocations" ADD CONSTRAINT "payment_allocations_invoice_student_fkey" FOREIGN KEY ("school_id", "student_id", "invoice_id") REFERENCES "school_erp"."student_invoices"("school_id", "student_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."payment_allocations" ADD CONSTRAINT "payment_allocations_payment_student_fkey" FOREIGN KEY ("school_id", "student_id", "payment_id") REFERENCES "school_erp"."fee_payments"("school_id", "student_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."payment_allocations" ADD CONSTRAINT "payment_allocations_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."payroll_items" ADD CONSTRAINT "payroll_items_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."payroll_items" ADD CONSTRAINT "payroll_items_school_id_payroll_run_id_fkey" FOREIGN KEY ("school_id", "payroll_run_id") REFERENCES "school_erp"."payroll_runs"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."payroll_items" ADD CONSTRAINT "payroll_items_school_id_staff_id_fkey" FOREIGN KEY ("school_id", "staff_id") REFERENCES "school_erp"."staff"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."payroll_runs" ADD CONSTRAINT "payroll_runs_school_id_approved_by_user_id_fkey" FOREIGN KEY ("school_id", "approved_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."payroll_runs" ADD CONSTRAINT "payroll_runs_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."payroll_runs" ADD CONSTRAINT "payroll_runs_school_id_generated_by_user_id_fkey" FOREIGN KEY ("school_id", "generated_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."role_permissions" ADD CONSTRAINT "role_permissions_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "school_erp"."permissions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."role_permissions" ADD CONSTRAINT "role_permissions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."role_permissions" ADD CONSTRAINT "role_permissions_school_id_role_id_fkey" FOREIGN KEY ("school_id", "role_id") REFERENCES "school_erp"."roles"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."roles" ADD CONSTRAINT "roles_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."salary_payments" ADD CONSTRAINT "salary_payments_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."salary_payments" ADD CONSTRAINT "salary_payments_school_id_paid_by_user_id_fkey" FOREIGN KEY ("school_id", "paid_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."salary_payments" ADD CONSTRAINT "salary_payments_school_id_payroll_item_id_fkey" FOREIGN KEY ("school_id", "payroll_item_id") REFERENCES "school_erp"."payroll_items"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."schools" ADD CONSTRAINT "schools_logo_file_id_fkey" FOREIGN KEY ("logo_file_id") REFERENCES "school_erp"."file_assets"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."schools" ADD CONSTRAINT "schools_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "school_erp"."organizations"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."sections" ADD CONSTRAINT "sections_school_id_class_id_fkey" FOREIGN KEY ("school_id", "class_id") REFERENCES "school_erp"."classes"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."sections" ADD CONSTRAINT "sections_school_id_class_teacher_staff_id_fkey" FOREIGN KEY ("school_id", "class_teacher_staff_id") REFERENCES "school_erp"."staff"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."sections" ADD CONSTRAINT "sections_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."staff" ADD CONSTRAINT "staff_school_id_campus_id_fkey" FOREIGN KEY ("school_id", "campus_id") REFERENCES "school_erp"."campuses"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."staff" ADD CONSTRAINT "staff_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."staff" ADD CONSTRAINT "staff_school_id_photo_file_id_fkey" FOREIGN KEY ("school_id", "photo_file_id") REFERENCES "school_erp"."file_assets"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."staff" ADD CONSTRAINT "staff_school_id_user_id_fkey" FOREIGN KEY ("school_id", "user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."staff_attendance" ADD CONSTRAINT "staff_attendance_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."staff_attendance" ADD CONSTRAINT "staff_attendance_school_id_staff_id_fkey" FOREIGN KEY ("school_id", "staff_id") REFERENCES "school_erp"."staff"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."student_attendance" ADD CONSTRAINT "student_attendance_school_id_academic_year_id_fkey" FOREIGN KEY ("school_id", "academic_year_id") REFERENCES "school_erp"."academic_years"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."student_attendance" ADD CONSTRAINT "student_attendance_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."student_attendance" ADD CONSTRAINT "student_attendance_school_id_section_id_fkey" FOREIGN KEY ("school_id", "section_id") REFERENCES "school_erp"."sections"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."student_attendance" ADD CONSTRAINT "student_attendance_school_id_student_id_fkey" FOREIGN KEY ("school_id", "student_id") REFERENCES "school_erp"."students"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."student_documents" ADD CONSTRAINT "student_documents_school_id_file_asset_id_fkey" FOREIGN KEY ("school_id", "file_asset_id") REFERENCES "school_erp"."file_assets"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."student_documents" ADD CONSTRAINT "student_documents_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."student_documents" ADD CONSTRAINT "student_documents_school_id_student_id_fkey" FOREIGN KEY ("school_id", "student_id") REFERENCES "school_erp"."students"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."student_enrollments" ADD CONSTRAINT "student_enrollments_school_id_academic_year_id_fkey" FOREIGN KEY ("school_id", "academic_year_id") REFERENCES "school_erp"."academic_years"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."student_enrollments" ADD CONSTRAINT "student_enrollments_school_id_class_id_fkey" FOREIGN KEY ("school_id", "class_id") REFERENCES "school_erp"."classes"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."student_enrollments" ADD CONSTRAINT "student_enrollments_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."student_enrollments" ADD CONSTRAINT "student_enrollments_school_id_section_id_fkey" FOREIGN KEY ("school_id", "section_id") REFERENCES "school_erp"."sections"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."student_enrollments" ADD CONSTRAINT "student_enrollments_school_id_student_id_fkey" FOREIGN KEY ("school_id", "student_id") REFERENCES "school_erp"."students"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."student_fee_assignment_items" ADD CONSTRAINT "student_fee_assignment_items_assignment_fkey" FOREIGN KEY ("school_id", "assignment_id") REFERENCES "school_erp"."student_fee_assignments"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."student_fee_assignment_items" ADD CONSTRAINT "student_fee_assignment_items_head_fkey" FOREIGN KEY ("school_id", "fee_head_id") REFERENCES "school_erp"."fee_heads"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."student_fee_assignment_items" ADD CONSTRAINT "student_fee_assignment_items_school_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."student_fee_assignments" ADD CONSTRAINT "student_fee_assignments_school_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."student_fee_assignments" ADD CONSTRAINT "student_fee_assignments_structure_fkey" FOREIGN KEY ("school_id", "fee_structure_id") REFERENCES "school_erp"."fee_structures"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."student_fee_assignments" ADD CONSTRAINT "student_fee_assignments_student_fkey" FOREIGN KEY ("school_id", "student_id") REFERENCES "school_erp"."students"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."student_fee_assignments" ADD CONSTRAINT "student_fee_assignments_user_fkey" FOREIGN KEY ("school_id", "assigned_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."student_guardians" ADD CONSTRAINT "student_guardians_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."student_guardians" ADD CONSTRAINT "student_guardians_school_id_guardian_id_fkey" FOREIGN KEY ("school_id", "guardian_id") REFERENCES "school_erp"."parents_guardians"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."student_guardians" ADD CONSTRAINT "student_guardians_school_id_student_id_fkey" FOREIGN KEY ("school_id", "student_id") REFERENCES "school_erp"."students"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."student_invoices" ADD CONSTRAINT "student_invoices_assignment_fkey" FOREIGN KEY ("school_id", "student_id", "assignment_id") REFERENCES "school_erp"."student_fee_assignments"("school_id", "student_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."student_invoices" ADD CONSTRAINT "student_invoices_generated_by_fkey" FOREIGN KEY ("school_id", "generated_by_user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."student_invoices" ADD CONSTRAINT "student_invoices_school_id_academic_year_id_fkey" FOREIGN KEY ("school_id", "academic_year_id") REFERENCES "school_erp"."academic_years"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."student_invoices" ADD CONSTRAINT "student_invoices_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."student_invoices" ADD CONSTRAINT "student_invoices_school_id_student_id_fkey" FOREIGN KEY ("school_id", "student_id") REFERENCES "school_erp"."students"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."student_invoices" ADD CONSTRAINT "student_invoices_source_discount_fkey" FOREIGN KEY ("school_id", "student_id", "assignment_id", "source_discount_id") REFERENCES "school_erp"."fee_discounts"("school_id", "student_id", "assignment_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."students" ADD CONSTRAINT "students_school_id_campus_id_fkey" FOREIGN KEY ("school_id", "campus_id") REFERENCES "school_erp"."campuses"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."students" ADD CONSTRAINT "students_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."students" ADD CONSTRAINT "students_school_id_photo_file_id_fkey" FOREIGN KEY ("school_id", "photo_file_id") REFERENCES "school_erp"."file_assets"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."students" ADD CONSTRAINT "students_school_id_user_id_fkey" FOREIGN KEY ("school_id", "user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."subjects" ADD CONSTRAINT "subjects_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."system_settings" ADD CONSTRAINT "system_settings_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."teacher_profiles" ADD CONSTRAINT "teacher_profiles_class_teacher_section_fk" FOREIGN KEY ("school_id", "class_teacher_section_id") REFERENCES "school_erp"."sections"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."teacher_profiles" ADD CONSTRAINT "teacher_profiles_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."teacher_profiles" ADD CONSTRAINT "teacher_profiles_school_id_staff_id_fkey" FOREIGN KEY ("school_id", "staff_id") REFERENCES "school_erp"."staff"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."timetable_entries" ADD CONSTRAINT "timetable_entries_school_id_academic_year_id_fkey" FOREIGN KEY ("school_id", "academic_year_id") REFERENCES "school_erp"."academic_years"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."timetable_entries" ADD CONSTRAINT "timetable_entries_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."timetable_entries" ADD CONSTRAINT "timetable_entries_school_id_section_id_fkey" FOREIGN KEY ("school_id", "section_id") REFERENCES "school_erp"."sections"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."timetable_entries" ADD CONSTRAINT "timetable_entries_school_id_subject_id_fkey" FOREIGN KEY ("school_id", "subject_id") REFERENCES "school_erp"."subjects"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."timetable_entries" ADD CONSTRAINT "timetable_teacher_staff_fkey" FOREIGN KEY ("school_id", "teacher_staff_id") REFERENCES "school_erp"."staff"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."user_notification_preferences" ADD CONSTRAINT "user_notification_preferences_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."user_notification_preferences" ADD CONSTRAINT "user_notification_preferences_school_id_user_id_fkey" FOREIGN KEY ("school_id", "user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."user_roles" ADD CONSTRAINT "user_roles_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."user_roles" ADD CONSTRAINT "user_roles_school_id_role_id_fkey" FOREIGN KEY ("school_id", "role_id") REFERENCES "school_erp"."roles"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."user_roles" ADD CONSTRAINT "user_roles_school_id_user_id_fkey" FOREIGN KEY ("school_id", "user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."user_sessions" ADD CONSTRAINT "user_sessions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."user_sessions" ADD CONSTRAINT "user_sessions_school_id_user_id_fkey" FOREIGN KEY ("school_id", "user_id") REFERENCES "school_erp"."users"("school_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."users" ADD CONSTRAINT "users_school_id_avatar_file_id_fkey" FOREIGN KEY ("school_id", "avatar_file_id") REFERENCES "school_erp"."file_assets"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."users" ADD CONSTRAINT "users_school_id_campus_id_fkey" FOREIGN KEY ("school_id", "campus_id") REFERENCES "school_erp"."campuses"("school_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "school_erp"."users" ADD CONSTRAINT "users_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "school_erp"."schools"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
