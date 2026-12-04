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
