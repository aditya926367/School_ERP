--
-- PostgreSQL database dump
--

\restrict Wuds2OosYg549zsLZKJgq8ep7C7xjVrJgIXCBXgLeeCdL05UPyAvQrXG18KoPv2

-- Dumped from database version 18.3
-- Dumped by pg_dump version 18.6

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: school_erp; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA school_erp;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: _prisma_migrations; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp._prisma_migrations (
    id character varying(36) NOT NULL,
    checksum character varying(64) NOT NULL,
    finished_at timestamp with time zone,
    migration_name character varying(255) NOT NULL,
    logs text,
    rolled_back_at timestamp with time zone,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    applied_steps_count integer DEFAULT 0 NOT NULL
);


--
-- Name: academic_years; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.academic_years (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    name character varying(40) NOT NULL,
    start_date date NOT NULL,
    end_date date NOT NULL,
    is_current boolean DEFAULT false NOT NULL,
    status character varying(20) DEFAULT 'planned'::character varying NOT NULL,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: admission_documents; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.admission_documents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    admission_id uuid NOT NULL,
    file_asset_id uuid NOT NULL,
    doc_type character varying(80),
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: admissions; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.admissions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    application_no character varying(60) NOT NULL,
    academic_year_id uuid,
    applicant_name character varying(200) NOT NULL,
    date_of_birth date,
    applying_for_class character varying(80),
    parent_name character varying(180),
    parent_phone character varying(30),
    parent_email character varying(254),
    application_date date DEFAULT CURRENT_DATE NOT NULL,
    status character varying(30) DEFAULT 'submitted'::character varying NOT NULL,
    remarks text,
    student_id uuid,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: announcements; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.announcements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    title character varying(200) NOT NULL,
    content text NOT NULL,
    target_audience character varying(40) DEFAULT 'all'::character varying NOT NULL,
    published_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    expires_at timestamp(6) with time zone,
    created_by_user uuid,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: audit_logs; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.audit_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    user_id uuid,
    actor_name character varying(180),
    role_name character varying(80),
    action character varying(30) NOT NULL,
    module character varying(100) NOT NULL,
    description text NOT NULL,
    ip_address character varying(64),
    status character varying(20) DEFAULT 'Success'::character varying NOT NULL,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: campuses; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.campuses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    campus_code character varying(40) NOT NULL,
    name character varying(160) NOT NULL,
    address text,
    phone character varying(30),
    is_main boolean DEFAULT false NOT NULL,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: certificate_templates; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.certificate_templates (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    code character varying(60) NOT NULL,
    title character varying(160) NOT NULL,
    certificate_type character varying(40) NOT NULL,
    body_template text NOT NULL,
    background_file_id uuid,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: class_subjects; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.class_subjects (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    class_id uuid NOT NULL,
    subject_id uuid NOT NULL,
    teacher_staff_id uuid,
    academic_year_id uuid NOT NULL
);


--
-- Name: classes; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.classes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    campus_id uuid,
    name character varying(80) NOT NULL,
    sort_order integer,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL
);


--
-- Name: exam_results; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.exam_results (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    exam_subject_id uuid NOT NULL,
    student_id uuid NOT NULL,
    marks_obtained numeric(7,2),
    grade character varying(10),
    remarks text,
    entered_by_staff_id uuid,
    published_at timestamp(6) with time zone
);


--
-- Name: exam_subjects; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.exam_subjects (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    exam_id uuid NOT NULL,
    section_id uuid NOT NULL,
    subject_id uuid NOT NULL,
    max_marks numeric(7,2) NOT NULL,
    pass_marks numeric(7,2) DEFAULT 0 NOT NULL,
    exam_date date
);


--
-- Name: exams; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.exams (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    academic_year_id uuid NOT NULL,
    name character varying(160) NOT NULL,
    exam_type character varying(60),
    start_date date,
    end_date date,
    status character varying(20) DEFAULT 'planned'::character varying NOT NULL
);


--
-- Name: expenses; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.expenses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    expense_no character varying(60) NOT NULL,
    expense_date date DEFAULT CURRENT_DATE NOT NULL,
    category character varying(100) NOT NULL,
    payee character varying(180),
    description text,
    amount numeric(12,2) NOT NULL,
    payment_mode character varying(30),
    reference_no character varying(120),
    recorded_by_user_id uuid,
    status character varying(20) DEFAULT 'paid'::character varying NOT NULL
);


--
-- Name: fee_discounts; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.fee_discounts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    student_id uuid NOT NULL,
    invoice_id uuid,
    discount_type character varying(20) NOT NULL,
    value numeric(12,2) NOT NULL,
    reason text,
    approved_by_user_id uuid,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: fee_heads; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.fee_heads (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    name character varying(100) NOT NULL,
    code character varying(40) NOT NULL,
    description text,
    is_optional boolean DEFAULT false NOT NULL,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL
);


--
-- Name: fee_payments; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.fee_payments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    student_id uuid NOT NULL,
    receipt_no character varying(60) NOT NULL,
    payment_date date DEFAULT CURRENT_DATE NOT NULL,
    amount numeric(12,2) NOT NULL,
    payment_mode character varying(30) NOT NULL,
    transaccgfgggion_reference character varying(120),
    collected_by_user_id uuid,
    remarks text,
    status character varying(20) DEFAULT 'success'::character varying NOT NULL,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: fee_structure_items; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.fee_structure_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    fee_structure_id uuid NOT NULL,
    fee_head_id uuid NOT NULL,
    amount numeric(12,2) NOT NULL
);


--
-- Name: fee_structures; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.fee_structures (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    academic_year_id uuid NOT NULL,
    class_id uuid NOT NULL,
    name character varying(140) NOT NULL,
    frequency character varying(20) NOT NULL,
    due_day smallint,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: file_assets; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.file_assets (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    category_id uuid,
    uploaded_by_user_id uuid,
    file_name character varying(255) NOT NULL,
    mime_type character varying(120) NOT NULL,
    file_size integer NOT NULL,
    file_data bytea NOT NULL,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: file_categories; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.file_categories (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    code character varying(60) NOT NULL,
    name character varying(120) NOT NULL,
    description text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: guardian_documents; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.guardian_documents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    guardian_id uuid NOT NULL,
    file_asset_id uuid NOT NULL,
    doc_type character varying(80),
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: holidays; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.holidays (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    title character varying(160) NOT NULL,
    holiday_date date NOT NULL,
    holiday_type character varying(40) DEFAULT 'public'::character varying NOT NULL,
    description text,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: homework; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.homework (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    academic_year_id uuid NOT NULL,
    section_id uuid NOT NULL,
    subject_id uuid NOT NULL,
    teacher_staff_id uuid NOT NULL,
    title character varying(180) NOT NULL,
    instructions text,
    assigned_date date DEFAULT CURRENT_DATE NOT NULL,
    due_date date,
    attachment_url text,
    status character varying(20) DEFAULT 'published'::character varying NOT NULL
);


--
-- Name: homework_documents; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.homework_documents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    homework_id uuid NOT NULL,
    file_asset_id uuid NOT NULL,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: homework_submission_documents; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.homework_submission_documents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    homework_submission_id uuid NOT NULL,
    file_asset_id uuid NOT NULL,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: homework_submissions; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.homework_submissions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    homework_id uuid NOT NULL,
    student_id uuid NOT NULL,
    submitted_at timestamp(6) with time zone,
    submission_text text,
    attachment_url text,
    marks numeric(7,2),
    feedback text,
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL
);


--
-- Name: invoice_items; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.invoice_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    invoice_id uuid NOT NULL,
    fee_head_id uuid NOT NULL,
    description character varying(180),
    quantity numeric(10,2) DEFAULT 1 NOT NULL,
    unit_amount numeric(12,2) NOT NULL,
    line_total numeric(12,2) NOT NULL
);


--
-- Name: issued_certificates; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.issued_certificates (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    template_id uuid NOT NULL,
    student_id uuid NOT NULL,
    certificate_no character varying(80) NOT NULL,
    issue_date date DEFAULT CURRENT_DATE NOT NULL,
    is_locked boolean DEFAULT false NOT NULL,
    remarks text,
    issued_by_user_id uuid,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: library_authors; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.library_authors (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    name character varying(180) NOT NULL,
    country character varying(100)
);


--
-- Name: library_book_authors; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.library_book_authors (
    school_id uuid NOT NULL,
    book_id uuid NOT NULL,
    author_id uuid NOT NULL
);


--
-- Name: library_book_copies; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.library_book_copies (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    book_id uuid NOT NULL,
    barcode character varying(80) NOT NULL,
    copy_status character varying(20) DEFAULT 'available'::character varying NOT NULL,
    acquired_on date,
    purchase_price numeric(12,2),
    condition_notes text
);


--
-- Name: library_book_fines; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.library_book_fines (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    issue_id uuid NOT NULL,
    amount numeric(10,2) NOT NULL,
    paid_amount numeric(10,2) DEFAULT 0 NOT NULL,
    status character varying(20) DEFAULT 'unpaid'::character varying NOT NULL,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: library_book_issues; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.library_book_issues (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    copy_id uuid NOT NULL,
    member_id uuid NOT NULL,
    issued_on date DEFAULT CURRENT_DATE NOT NULL,
    due_date date NOT NULL,
    returned_on date,
    status character varying(20) DEFAULT 'issued'::character varying NOT NULL
);


--
-- Name: library_book_orders; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.library_book_orders (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    order_code character varying(60),
    title character varying(220) NOT NULL,
    author_name character varying(180),
    supplier_name character varying(180) NOT NULL,
    quantity integer DEFAULT 1 NOT NULL,
    unit_price numeric(10,2) DEFAULT 0 NOT NULL,
    order_date date DEFAULT CURRENT_DATE NOT NULL,
    received_date date,
    status character varying(30) DEFAULT 'Ordered'::character varying NOT NULL,
    created_by_user_id uuid,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: library_books; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.library_books (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    category_id uuid,
    publisher_id uuid,
    isbn character varying(30),
    accession_code character varying(60) NOT NULL,
    title character varying(240) NOT NULL,
    edition character varying(60),
    publication_year smallint,
    language character varying(60),
    shelf_location character varying(100),
    description text,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: library_categories; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.library_categories (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    name character varying(100) NOT NULL,
    description text,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL
);


--
-- Name: library_members; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.library_members (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    student_id uuid,
    staff_id uuid,
    member_code character varying(60) NOT NULL,
    member_type character varying(20) NOT NULL,
    joined_on date DEFAULT CURRENT_DATE NOT NULL,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL
);


--
-- Name: library_publishers; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.library_publishers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    name character varying(180) NOT NULL,
    email character varying(254),
    phone character varying(30),
    address text
);


--
-- Name: library_settings; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.library_settings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    library_name character varying(160) DEFAULT 'Central Library'::character varying NOT NULL,
    open_time character varying(20) DEFAULT '08:00'::character varying NOT NULL,
    close_time character varying(20) DEFAULT '16:00'::character varying NOT NULL,
    working_days text[] DEFAULT ARRAY['Mon'::text, 'Tue'::text, 'Wed'::text, 'Thu'::text, 'Fri'::text, 'Sat'::text],
    student_max_books integer DEFAULT 2 NOT NULL,
    student_loan_days integer DEFAULT 14 NOT NULL,
    student_max_renewals integer DEFAULT 1 NOT NULL,
    staff_max_books integer DEFAULT 5 NOT NULL,
    staff_loan_days integer DEFAULT 30 NOT NULL,
    staff_max_renewals integer DEFAULT 2 NOT NULL,
    fine_per_day numeric(10,2) DEFAULT 5 NOT NULL,
    grace_days integer DEFAULT 0 NOT NULL,
    max_fine numeric(10,2) DEFAULT 500 NOT NULL,
    updated_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: library_stock_verifications; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.library_stock_verifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    book_id uuid NOT NULL,
    system_copies integer NOT NULL,
    physical_count integer,
    difference integer DEFAULT 0 NOT NULL,
    status character varying(30) DEFAULT 'Not counted'::character varying NOT NULL,
    remarks text,
    verified_by_user_id uuid,
    verified_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: messages; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.messages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    sender_user_id uuid NOT NULL,
    receiver_user_id uuid,
    subject character varying(200),
    body text NOT NULL,
    is_read boolean DEFAULT false NOT NULL,
    sent_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: notices; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.notices (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    title character varying(200) NOT NULL,
    body text NOT NULL,
    target_audience character varying(40) DEFAULT 'all'::character varying NOT NULL,
    notice_date date DEFAULT CURRENT_DATE NOT NULL,
    created_by_user uuid,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: parents_guardians; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.parents_guardians (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    user_id uuid,
    first_name character varying(100) NOT NULL,
    last_name character varying(100),
    relationship character varying(40),
    phone character varying(30) NOT NULL,
    alternate_phone character varying(30),
    email character varying(254),
    occupation character varying(120),
    address text,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: password_reset_tokens; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.password_reset_tokens (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    user_id uuid NOT NULL,
    token_hash text NOT NULL,
    expires_at timestamp(6) with time zone NOT NULL,
    used_at timestamp(6) with time zone,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: payment_allocations; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.payment_allocations (
    school_id uuid NOT NULL,
    payment_id uuid NOT NULL,
    invoice_id uuid NOT NULL,
    amount numeric(12,2) NOT NULL
);


--
-- Name: payroll_items; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.payroll_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    payroll_run_id uuid NOT NULL,
    staff_id uuid NOT NULL,
    present_days numeric(5,2) DEFAULT 0 NOT NULL,
    basic numeric(12,2) DEFAULT 0 NOT NULL,
    allowances numeric(12,2) DEFAULT 0 NOT NULL,
    deductions numeric(12,2) DEFAULT 0 NOT NULL,
    gross_pay numeric(12,2) DEFAULT 0 NOT NULL,
    net_pay numeric(12,2) DEFAULT 0 NOT NULL,
    payment_status character varying(20) DEFAULT 'unpaid'::character varying NOT NULL
);


--
-- Name: payroll_runs; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.payroll_runs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    payroll_month date NOT NULL,
    working_days integer DEFAULT 0 NOT NULL,
    status character varying(20) DEFAULT 'draft'::character varying NOT NULL,
    generated_by_user_id uuid,
    approved_by_user_id uuid,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: permissions; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.permissions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    permission_code character varying(100) NOT NULL,
    module character varying(60) NOT NULL,
    description text
);


--
-- Name: role_permissions; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.role_permissions (
    school_id uuid NOT NULL,
    role_id uuid NOT NULL,
    permission_id uuid NOT NULL
);


--
-- Name: roles; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.roles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    role_code character varying(50) NOT NULL,
    role_name character varying(100) NOT NULL,
    description text,
    is_system_role boolean DEFAULT false NOT NULL,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: salary_payments; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.salary_payments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    payroll_item_id uuid NOT NULL,
    payment_date date DEFAULT CURRENT_DATE NOT NULL,
    amount numeric(12,2) NOT NULL,
    payment_mode character varying(30) NOT NULL,
    transaction_reference character varying(120),
    paid_by_user_id uuid,
    remarks text,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: schools; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.schools (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_code character varying(50) NOT NULL,
    name character varying(200) NOT NULL,
    email character varying(254),
    phone character varying(30),
    address text,
    logo_file_id uuid,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: sections; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.sections (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    class_id uuid NOT NULL,
    name character varying(60) NOT NULL,
    capacity integer,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL
);


--
-- Name: staff; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.staff (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    campus_id uuid,
    staff_code character varying(60) NOT NULL,
    first_name character varying(100) NOT NULL,
    last_name character varying(100),
    designation character varying(100),
    photo_file_id uuid,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: staff_attendance; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.staff_attendance (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    staff_id uuid NOT NULL,
    attendance_date date NOT NULL,
    status character varying(20) NOT NULL,
    remarks text
);


--
-- Name: student_attendance; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.student_attendance (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    academic_year_id uuid NOT NULL,
    section_id uuid NOT NULL,
    student_id uuid NOT NULL,
    attendance_date date NOT NULL,
    status character varying(20) NOT NULL,
    remarks text
);


--
-- Name: student_documents; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.student_documents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    student_id uuid NOT NULL,
    file_asset_id uuid NOT NULL,
    doc_type character varying(80),
    title character varying(180),
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: student_enrollments; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.student_enrollments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    academic_year_id uuid NOT NULL,
    student_id uuid NOT NULL,
    class_id uuid NOT NULL,
    section_id uuid,
    roll_no character varying(30),
    status character varying(20) DEFAULT 'active'::character varying NOT NULL
);


--
-- Name: student_guardians; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.student_guardians (
    school_id uuid NOT NULL,
    student_id uuid NOT NULL,
    guardian_id uuid NOT NULL,
    is_primary boolean DEFAULT false NOT NULL
);


--
-- Name: student_invoices; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.student_invoices (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    academic_year_id uuid NOT NULL,
    student_id uuid NOT NULL,
    invoice_no character varying(60) NOT NULL,
    invoice_date date DEFAULT CURRENT_DATE NOT NULL,
    due_date date,
    total_amount numeric(12,2) NOT NULL,
    status character varying(20) DEFAULT 'unpaid'::character varying NOT NULL
);


--
-- Name: students; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.students (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    campus_id uuid,
    admission_no character varying(60) NOT NULL,
    first_name character varying(100) NOT NULL,
    last_name character varying(100),
    date_of_birth date,
    gender character varying(20),
    photo_file_id uuid,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: subjects; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.subjects (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    code character varying(40) NOT NULL,
    name character varying(120) NOT NULL,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL
);


--
-- Name: system_settings; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.system_settings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    timezone character varying(80) DEFAULT 'Asia/Kolkata'::character varying NOT NULL,
    date_format character varying(30) DEFAULT 'DD/MM/YYYY'::character varying NOT NULL,
    term_start date,
    term_end date,
    email_notifications boolean DEFAULT true NOT NULL,
    sms_notifications boolean DEFAULT false NOT NULL,
    whatsapp_notifications boolean DEFAULT false NOT NULL,
    admission_prefix character varying(30) DEFAULT 'ADM'::character varying NOT NULL,
    receipt_prefix character varying(30) DEFAULT 'REC'::character varying NOT NULL,
    student_id_prefix character varying(30) DEFAULT 'STU'::character varying NOT NULL,
    session_timeout_mins integer DEFAULT 30 NOT NULL,
    require_strong_passwords boolean DEFAULT true NOT NULL,
    two_factor_for_admins boolean DEFAULT false NOT NULL,
    updated_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: timetable_entries; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.timetable_entries (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    academic_year_id uuid NOT NULL,
    section_id uuid NOT NULL,
    day_of_week smallint NOT NULL,
    period_no smallint NOT NULL,
    subject_id uuid
);


--
-- Name: user_notification_preferences; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.user_notification_preferences (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    user_id uuid NOT NULL,
    pref_key character varying(60) NOT NULL,
    enabled boolean DEFAULT true NOT NULL,
    updated_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: user_roles; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.user_roles (
    school_id uuid NOT NULL,
    user_id uuid NOT NULL,
    role_id uuid NOT NULL
);


--
-- Name: users; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.users (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    campus_id uuid,
    email character varying(254) NOT NULL,
    phone character varying(30),
    password_hash text NOT NULL,
    full_name character varying(180) NOT NULL,
    avatar_file_id uuid,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: _prisma_migrations _prisma_migrations_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp._prisma_migrations
    ADD CONSTRAINT _prisma_migrations_pkey PRIMARY KEY (id);


--
-- Name: academic_years academic_years_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.academic_years
    ADD CONSTRAINT academic_years_pkey PRIMARY KEY (id);


--
-- Name: admission_documents admission_documents_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.admission_documents
    ADD CONSTRAINT admission_documents_pkey PRIMARY KEY (id);


--
-- Name: admissions admissions_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.admissions
    ADD CONSTRAINT admissions_pkey PRIMARY KEY (id);


--
-- Name: announcements announcements_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.announcements
    ADD CONSTRAINT announcements_pkey PRIMARY KEY (id);


--
-- Name: audit_logs audit_logs_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.audit_logs
    ADD CONSTRAINT audit_logs_pkey PRIMARY KEY (id);


--
-- Name: campuses campuses_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.campuses
    ADD CONSTRAINT campuses_pkey PRIMARY KEY (id);


--
-- Name: certificate_templates certificate_templates_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.certificate_templates
    ADD CONSTRAINT certificate_templates_pkey PRIMARY KEY (id);


--
-- Name: class_subjects class_subjects_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.class_subjects
    ADD CONSTRAINT class_subjects_pkey PRIMARY KEY (id);


--
-- Name: classes classes_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.classes
    ADD CONSTRAINT classes_pkey PRIMARY KEY (id);


--
-- Name: exam_results exam_results_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.exam_results
    ADD CONSTRAINT exam_results_pkey PRIMARY KEY (id);


--
-- Name: exam_subjects exam_subjects_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.exam_subjects
    ADD CONSTRAINT exam_subjects_pkey PRIMARY KEY (id);


--
-- Name: exams exams_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.exams
    ADD CONSTRAINT exams_pkey PRIMARY KEY (id);


--
-- Name: expenses expenses_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.expenses
    ADD CONSTRAINT expenses_pkey PRIMARY KEY (id);


--
-- Name: fee_discounts fee_discounts_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.fee_discounts
    ADD CONSTRAINT fee_discounts_pkey PRIMARY KEY (id);


--
-- Name: fee_heads fee_heads_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.fee_heads
    ADD CONSTRAINT fee_heads_pkey PRIMARY KEY (id);


--
-- Name: fee_payments fee_payments_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.fee_payments
    ADD CONSTRAINT fee_payments_pkey PRIMARY KEY (id);


--
-- Name: fee_structure_items fee_structure_items_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.fee_structure_items
    ADD CONSTRAINT fee_structure_items_pkey PRIMARY KEY (id);


--
-- Name: fee_structures fee_structures_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.fee_structures
    ADD CONSTRAINT fee_structures_pkey PRIMARY KEY (id);


--
-- Name: file_assets file_assets_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.file_assets
    ADD CONSTRAINT file_assets_pkey PRIMARY KEY (id);


--
-- Name: file_categories file_categories_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.file_categories
    ADD CONSTRAINT file_categories_pkey PRIMARY KEY (id);


--
-- Name: guardian_documents guardian_documents_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.guardian_documents
    ADD CONSTRAINT guardian_documents_pkey PRIMARY KEY (id);


--
-- Name: holidays holidays_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.holidays
    ADD CONSTRAINT holidays_pkey PRIMARY KEY (id);


--
-- Name: homework_documents homework_documents_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.homework_documents
    ADD CONSTRAINT homework_documents_pkey PRIMARY KEY (id);


--
-- Name: homework homework_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.homework
    ADD CONSTRAINT homework_pkey PRIMARY KEY (id);


--
-- Name: homework_submission_documents homework_submission_documents_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.homework_submission_documents
    ADD CONSTRAINT homework_submission_documents_pkey PRIMARY KEY (id);


--
-- Name: homework_submissions homework_submissions_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.homework_submissions
    ADD CONSTRAINT homework_submissions_pkey PRIMARY KEY (id);


--
-- Name: invoice_items invoice_items_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.invoice_items
    ADD CONSTRAINT invoice_items_pkey PRIMARY KEY (id);


--
-- Name: issued_certificates issued_certificates_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.issued_certificates
    ADD CONSTRAINT issued_certificates_pkey PRIMARY KEY (id);


--
-- Name: library_authors library_authors_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_authors
    ADD CONSTRAINT library_authors_pkey PRIMARY KEY (id);


--
-- Name: library_book_authors library_book_authors_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_book_authors
    ADD CONSTRAINT library_book_authors_pkey PRIMARY KEY (school_id, book_id, author_id);


--
-- Name: library_book_copies library_book_copies_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_book_copies
    ADD CONSTRAINT library_book_copies_pkey PRIMARY KEY (id);


--
-- Name: library_book_fines library_book_fines_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_book_fines
    ADD CONSTRAINT library_book_fines_pkey PRIMARY KEY (id);


--
-- Name: library_book_issues library_book_issues_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_book_issues
    ADD CONSTRAINT library_book_issues_pkey PRIMARY KEY (id);


--
-- Name: library_book_orders library_book_orders_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_book_orders
    ADD CONSTRAINT library_book_orders_pkey PRIMARY KEY (id);


--
-- Name: library_books library_books_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_books
    ADD CONSTRAINT library_books_pkey PRIMARY KEY (id);


--
-- Name: library_categories library_categories_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_categories
    ADD CONSTRAINT library_categories_pkey PRIMARY KEY (id);


--
-- Name: library_members library_members_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_members
    ADD CONSTRAINT library_members_pkey PRIMARY KEY (id);


--
-- Name: library_publishers library_publishers_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_publishers
    ADD CONSTRAINT library_publishers_pkey PRIMARY KEY (id);


--
-- Name: library_settings library_settings_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_settings
    ADD CONSTRAINT library_settings_pkey PRIMARY KEY (id);


--
-- Name: library_stock_verifications library_stock_verifications_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_stock_verifications
    ADD CONSTRAINT library_stock_verifications_pkey PRIMARY KEY (id);


--
-- Name: messages messages_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.messages
    ADD CONSTRAINT messages_pkey PRIMARY KEY (id);


--
-- Name: notices notices_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.notices
    ADD CONSTRAINT notices_pkey PRIMARY KEY (id);


--
-- Name: parents_guardians parents_guardians_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.parents_guardians
    ADD CONSTRAINT parents_guardians_pkey PRIMARY KEY (id);


--
-- Name: password_reset_tokens password_reset_tokens_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.password_reset_tokens
    ADD CONSTRAINT password_reset_tokens_pkey PRIMARY KEY (id);


--
-- Name: payment_allocations payment_allocations_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.payment_allocations
    ADD CONSTRAINT payment_allocations_pkey PRIMARY KEY (school_id, payment_id, invoice_id);


--
-- Name: payroll_items payroll_items_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.payroll_items
    ADD CONSTRAINT payroll_items_pkey PRIMARY KEY (id);


--
-- Name: payroll_runs payroll_runs_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.payroll_runs
    ADD CONSTRAINT payroll_runs_pkey PRIMARY KEY (id);


--
-- Name: permissions permissions_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.permissions
    ADD CONSTRAINT permissions_pkey PRIMARY KEY (id);


--
-- Name: role_permissions role_permissions_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.role_permissions
    ADD CONSTRAINT role_permissions_pkey PRIMARY KEY (school_id, role_id, permission_id);


--
-- Name: roles roles_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.roles
    ADD CONSTRAINT roles_pkey PRIMARY KEY (id);


--
-- Name: salary_payments salary_payments_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.salary_payments
    ADD CONSTRAINT salary_payments_pkey PRIMARY KEY (id);


--
-- Name: schools schools_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.schools
    ADD CONSTRAINT schools_pkey PRIMARY KEY (id);


--
-- Name: sections sections_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.sections
    ADD CONSTRAINT sections_pkey PRIMARY KEY (id);


--
-- Name: staff_attendance staff_attendance_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.staff_attendance
    ADD CONSTRAINT staff_attendance_pkey PRIMARY KEY (id);


--
-- Name: staff staff_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.staff
    ADD CONSTRAINT staff_pkey PRIMARY KEY (id);


--
-- Name: student_attendance student_attendance_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.student_attendance
    ADD CONSTRAINT student_attendance_pkey PRIMARY KEY (id);


--
-- Name: student_documents student_documents_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.student_documents
    ADD CONSTRAINT student_documents_pkey PRIMARY KEY (id);


--
-- Name: student_enrollments student_enrollments_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.student_enrollments
    ADD CONSTRAINT student_enrollments_pkey PRIMARY KEY (id);


--
-- Name: student_guardians student_guardians_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.student_guardians
    ADD CONSTRAINT student_guardians_pkey PRIMARY KEY (school_id, student_id, guardian_id);


--
-- Name: student_invoices student_invoices_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.student_invoices
    ADD CONSTRAINT student_invoices_pkey PRIMARY KEY (id);


--
-- Name: students students_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.students
    ADD CONSTRAINT students_pkey PRIMARY KEY (id);


--
-- Name: subjects subjects_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.subjects
    ADD CONSTRAINT subjects_pkey PRIMARY KEY (id);


--
-- Name: system_settings system_settings_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.system_settings
    ADD CONSTRAINT system_settings_pkey PRIMARY KEY (id);


--
-- Name: timetable_entries timetable_entries_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.timetable_entries
    ADD CONSTRAINT timetable_entries_pkey PRIMARY KEY (id);


--
-- Name: user_notification_preferences user_notification_preferences_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.user_notification_preferences
    ADD CONSTRAINT user_notification_preferences_pkey PRIMARY KEY (id);


--
-- Name: user_roles user_roles_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.user_roles
    ADD CONSTRAINT user_roles_pkey PRIMARY KEY (school_id, user_id, role_id);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: academic_years_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX academic_years_school_id_id_key ON school_erp.academic_years USING btree (school_id, id);


--
-- Name: academic_years_school_id_name_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX academic_years_school_id_name_key ON school_erp.academic_years USING btree (school_id, name);


--
-- Name: admission_documents_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX admission_documents_school_id_id_key ON school_erp.admission_documents USING btree (school_id, id);


--
-- Name: admissions_school_id_application_no_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX admissions_school_id_application_no_key ON school_erp.admissions USING btree (school_id, application_no);


--
-- Name: admissions_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX admissions_school_id_id_key ON school_erp.admissions USING btree (school_id, id);


--
-- Name: announcements_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX announcements_school_id_id_key ON school_erp.announcements USING btree (school_id, id);


--
-- Name: audit_logs_school_id_created_at_idx; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE INDEX audit_logs_school_id_created_at_idx ON school_erp.audit_logs USING btree (school_id, created_at);


--
-- Name: audit_logs_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX audit_logs_school_id_id_key ON school_erp.audit_logs USING btree (school_id, id);


--
-- Name: campuses_school_id_campus_code_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX campuses_school_id_campus_code_key ON school_erp.campuses USING btree (school_id, campus_code);


--
-- Name: campuses_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX campuses_school_id_id_key ON school_erp.campuses USING btree (school_id, id);


--
-- Name: certificate_templates_school_id_code_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX certificate_templates_school_id_code_key ON school_erp.certificate_templates USING btree (school_id, code);


--
-- Name: certificate_templates_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX certificate_templates_school_id_id_key ON school_erp.certificate_templates USING btree (school_id, id);


--
-- Name: class_subjects_school_id_class_id_subject_id_academic_year__key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX class_subjects_school_id_class_id_subject_id_academic_year__key ON school_erp.class_subjects USING btree (school_id, class_id, subject_id, academic_year_id);


--
-- Name: class_subjects_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX class_subjects_school_id_id_key ON school_erp.class_subjects USING btree (school_id, id);


--
-- Name: classes_school_id_campus_id_name_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX classes_school_id_campus_id_name_key ON school_erp.classes USING btree (school_id, campus_id, name);


--
-- Name: classes_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX classes_school_id_id_key ON school_erp.classes USING btree (school_id, id);


--
-- Name: exam_results_school_id_exam_subject_id_student_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX exam_results_school_id_exam_subject_id_student_id_key ON school_erp.exam_results USING btree (school_id, exam_subject_id, student_id);


--
-- Name: exam_subjects_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX exam_subjects_school_id_id_key ON school_erp.exam_subjects USING btree (school_id, id);


--
-- Name: exams_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX exams_school_id_id_key ON school_erp.exams USING btree (school_id, id);


--
-- Name: expenses_school_id_expense_no_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX expenses_school_id_expense_no_key ON school_erp.expenses USING btree (school_id, expense_no);


--
-- Name: fee_heads_school_id_code_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX fee_heads_school_id_code_key ON school_erp.fee_heads USING btree (school_id, code);


--
-- Name: fee_heads_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX fee_heads_school_id_id_key ON school_erp.fee_heads USING btree (school_id, id);


--
-- Name: fee_payments_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX fee_payments_school_id_id_key ON school_erp.fee_payments USING btree (school_id, id);


--
-- Name: fee_payments_school_id_receipt_no_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX fee_payments_school_id_receipt_no_key ON school_erp.fee_payments USING btree (school_id, receipt_no);


--
-- Name: fee_structure_items_school_id_fee_structure_id_fee_head_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX fee_structure_items_school_id_fee_structure_id_fee_head_id_key ON school_erp.fee_structure_items USING btree (school_id, fee_structure_id, fee_head_id);


--
-- Name: fee_structures_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX fee_structures_school_id_id_key ON school_erp.fee_structures USING btree (school_id, id);


--
-- Name: file_assets_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX file_assets_school_id_id_key ON school_erp.file_assets USING btree (school_id, id);


--
-- Name: file_categories_school_id_code_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX file_categories_school_id_code_key ON school_erp.file_categories USING btree (school_id, code);


--
-- Name: file_categories_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX file_categories_school_id_id_key ON school_erp.file_categories USING btree (school_id, id);


--
-- Name: guardian_documents_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX guardian_documents_school_id_id_key ON school_erp.guardian_documents USING btree (school_id, id);


--
-- Name: holidays_school_id_holiday_date_title_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX holidays_school_id_holiday_date_title_key ON school_erp.holidays USING btree (school_id, holiday_date, title);


--
-- Name: holidays_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX holidays_school_id_id_key ON school_erp.holidays USING btree (school_id, id);


--
-- Name: homework_documents_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX homework_documents_school_id_id_key ON school_erp.homework_documents USING btree (school_id, id);


--
-- Name: homework_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX homework_school_id_id_key ON school_erp.homework USING btree (school_id, id);


--
-- Name: homework_submission_documents_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX homework_submission_documents_school_id_id_key ON school_erp.homework_submission_documents USING btree (school_id, id);


--
-- Name: homework_submissions_school_id_homework_id_student_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX homework_submissions_school_id_homework_id_student_id_key ON school_erp.homework_submissions USING btree (school_id, homework_id, student_id);


--
-- Name: homework_submissions_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX homework_submissions_school_id_id_key ON school_erp.homework_submissions USING btree (school_id, id);


--
-- Name: issued_certificates_school_id_certificate_no_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX issued_certificates_school_id_certificate_no_key ON school_erp.issued_certificates USING btree (school_id, certificate_no);


--
-- Name: issued_certificates_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX issued_certificates_school_id_id_key ON school_erp.issued_certificates USING btree (school_id, id);


--
-- Name: library_authors_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX library_authors_school_id_id_key ON school_erp.library_authors USING btree (school_id, id);


--
-- Name: library_authors_school_id_name_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX library_authors_school_id_name_key ON school_erp.library_authors USING btree (school_id, name);


--
-- Name: library_book_copies_school_id_barcode_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX library_book_copies_school_id_barcode_key ON school_erp.library_book_copies USING btree (school_id, barcode);


--
-- Name: library_book_copies_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX library_book_copies_school_id_id_key ON school_erp.library_book_copies USING btree (school_id, id);


--
-- Name: library_book_fines_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX library_book_fines_school_id_id_key ON school_erp.library_book_fines USING btree (school_id, id);


--
-- Name: library_book_issues_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX library_book_issues_school_id_id_key ON school_erp.library_book_issues USING btree (school_id, id);


--
-- Name: library_book_orders_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX library_book_orders_school_id_id_key ON school_erp.library_book_orders USING btree (school_id, id);


--
-- Name: library_books_school_id_accession_code_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX library_books_school_id_accession_code_key ON school_erp.library_books USING btree (school_id, accession_code);


--
-- Name: library_books_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX library_books_school_id_id_key ON school_erp.library_books USING btree (school_id, id);


--
-- Name: library_categories_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX library_categories_school_id_id_key ON school_erp.library_categories USING btree (school_id, id);


--
-- Name: library_categories_school_id_name_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX library_categories_school_id_name_key ON school_erp.library_categories USING btree (school_id, name);


--
-- Name: library_members_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX library_members_school_id_id_key ON school_erp.library_members USING btree (school_id, id);


--
-- Name: library_members_school_id_member_code_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX library_members_school_id_member_code_key ON school_erp.library_members USING btree (school_id, member_code);


--
-- Name: library_publishers_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX library_publishers_school_id_id_key ON school_erp.library_publishers USING btree (school_id, id);


--
-- Name: library_publishers_school_id_name_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX library_publishers_school_id_name_key ON school_erp.library_publishers USING btree (school_id, name);


--
-- Name: library_settings_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX library_settings_school_id_id_key ON school_erp.library_settings USING btree (school_id, id);


--
-- Name: library_settings_school_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX library_settings_school_id_key ON school_erp.library_settings USING btree (school_id);


--
-- Name: library_stock_verifications_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX library_stock_verifications_school_id_id_key ON school_erp.library_stock_verifications USING btree (school_id, id);


--
-- Name: messages_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX messages_school_id_id_key ON school_erp.messages USING btree (school_id, id);


--
-- Name: notices_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX notices_school_id_id_key ON school_erp.notices USING btree (school_id, id);


--
-- Name: one_current_academic_year_per_school; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX one_current_academic_year_per_school ON school_erp.academic_years USING btree (school_id) WHERE is_current;


--
-- Name: parents_guardians_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX parents_guardians_school_id_id_key ON school_erp.parents_guardians USING btree (school_id, id);


--
-- Name: parents_guardians_school_id_user_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX parents_guardians_school_id_user_id_key ON school_erp.parents_guardians USING btree (school_id, user_id);


--
-- Name: password_reset_tokens_token_hash_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX password_reset_tokens_token_hash_key ON school_erp.password_reset_tokens USING btree (token_hash);


--
-- Name: payroll_items_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX payroll_items_school_id_id_key ON school_erp.payroll_items USING btree (school_id, id);


--
-- Name: payroll_items_school_id_payroll_run_id_staff_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX payroll_items_school_id_payroll_run_id_staff_id_key ON school_erp.payroll_items USING btree (school_id, payroll_run_id, staff_id);


--
-- Name: payroll_runs_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX payroll_runs_school_id_id_key ON school_erp.payroll_runs USING btree (school_id, id);


--
-- Name: payroll_runs_school_id_payroll_month_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX payroll_runs_school_id_payroll_month_key ON school_erp.payroll_runs USING btree (school_id, payroll_month);


--
-- Name: permissions_permission_code_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX permissions_permission_code_key ON school_erp.permissions USING btree (permission_code);


--
-- Name: roles_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX roles_school_id_id_key ON school_erp.roles USING btree (school_id, id);


--
-- Name: roles_school_id_role_code_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX roles_school_id_role_code_key ON school_erp.roles USING btree (school_id, role_code);


--
-- Name: salary_payments_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX salary_payments_school_id_id_key ON school_erp.salary_payments USING btree (school_id, id);


--
-- Name: schools_school_code_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX schools_school_code_key ON school_erp.schools USING btree (school_code);


--
-- Name: sections_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX sections_school_id_id_key ON school_erp.sections USING btree (school_id, id);


--
-- Name: staff_attendance_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX staff_attendance_school_id_id_key ON school_erp.staff_attendance USING btree (school_id, id);


--
-- Name: staff_attendance_school_id_staff_id_attendance_date_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX staff_attendance_school_id_staff_id_attendance_date_key ON school_erp.staff_attendance USING btree (school_id, staff_id, attendance_date);


--
-- Name: staff_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX staff_school_id_id_key ON school_erp.staff USING btree (school_id, id);


--
-- Name: staff_school_id_staff_code_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX staff_school_id_staff_code_key ON school_erp.staff USING btree (school_id, staff_code);


--
-- Name: student_attendance_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX student_attendance_school_id_id_key ON school_erp.student_attendance USING btree (school_id, id);


--
-- Name: student_attendance_school_id_student_id_attendance_date_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX student_attendance_school_id_student_id_attendance_date_key ON school_erp.student_attendance USING btree (school_id, student_id, attendance_date);


--
-- Name: student_documents_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX student_documents_school_id_id_key ON school_erp.student_documents USING btree (school_id, id);


--
-- Name: student_enrollments_school_id_academic_year_id_student_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX student_enrollments_school_id_academic_year_id_student_id_key ON school_erp.student_enrollments USING btree (school_id, academic_year_id, student_id);


--
-- Name: student_enrollments_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX student_enrollments_school_id_id_key ON school_erp.student_enrollments USING btree (school_id, id);


--
-- Name: student_invoices_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX student_invoices_school_id_id_key ON school_erp.student_invoices USING btree (school_id, id);


--
-- Name: student_invoices_school_id_invoice_no_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX student_invoices_school_id_invoice_no_key ON school_erp.student_invoices USING btree (school_id, invoice_no);


--
-- Name: students_school_id_admission_no_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX students_school_id_admission_no_key ON school_erp.students USING btree (school_id, admission_no);


--
-- Name: students_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX students_school_id_id_key ON school_erp.students USING btree (school_id, id);


--
-- Name: subjects_school_id_code_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX subjects_school_id_code_key ON school_erp.subjects USING btree (school_id, code);


--
-- Name: subjects_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX subjects_school_id_id_key ON school_erp.subjects USING btree (school_id, id);


--
-- Name: system_settings_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX system_settings_school_id_id_key ON school_erp.system_settings USING btree (school_id, id);


--
-- Name: system_settings_school_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX system_settings_school_id_key ON school_erp.system_settings USING btree (school_id);


--
-- Name: timetable_entries_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX timetable_entries_school_id_id_key ON school_erp.timetable_entries USING btree (school_id, id);


--
-- Name: user_notification_preferences_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX user_notification_preferences_school_id_id_key ON school_erp.user_notification_preferences USING btree (school_id, id);


--
-- Name: user_notification_preferences_school_id_user_id_pref_key_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX user_notification_preferences_school_id_user_id_pref_key_key ON school_erp.user_notification_preferences USING btree (school_id, user_id, pref_key);


--
-- Name: users_school_id_email_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX users_school_id_email_key ON school_erp.users USING btree (school_id, email);


--
-- Name: users_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX users_school_id_id_key ON school_erp.users USING btree (school_id, id);


--
-- Name: academic_years academic_years_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.academic_years
    ADD CONSTRAINT academic_years_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: admission_documents admission_documents_school_id_admission_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.admission_documents
    ADD CONSTRAINT admission_documents_school_id_admission_id_fkey FOREIGN KEY (school_id, admission_id) REFERENCES school_erp.admissions(school_id, id) ON DELETE CASCADE;


--
-- Name: admission_documents admission_documents_school_id_file_asset_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.admission_documents
    ADD CONSTRAINT admission_documents_school_id_file_asset_id_fkey FOREIGN KEY (school_id, file_asset_id) REFERENCES school_erp.file_assets(school_id, id) ON DELETE CASCADE;


--
-- Name: admission_documents admission_documents_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.admission_documents
    ADD CONSTRAINT admission_documents_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: admissions admissions_school_id_academic_year_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.admissions
    ADD CONSTRAINT admissions_school_id_academic_year_id_fkey FOREIGN KEY (school_id, academic_year_id) REFERENCES school_erp.academic_years(school_id, id);


--
-- Name: admissions admissions_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.admissions
    ADD CONSTRAINT admissions_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: admissions admissions_school_id_student_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.admissions
    ADD CONSTRAINT admissions_school_id_student_id_fkey FOREIGN KEY (school_id, student_id) REFERENCES school_erp.students(school_id, id);


--
-- Name: announcements announcements_school_id_created_by_user_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.announcements
    ADD CONSTRAINT announcements_school_id_created_by_user_fkey FOREIGN KEY (school_id, created_by_user) REFERENCES school_erp.users(school_id, id);


--
-- Name: announcements announcements_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.announcements
    ADD CONSTRAINT announcements_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: audit_logs audit_logs_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.audit_logs
    ADD CONSTRAINT audit_logs_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: audit_logs audit_logs_school_id_user_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.audit_logs
    ADD CONSTRAINT audit_logs_school_id_user_id_fkey FOREIGN KEY (school_id, user_id) REFERENCES school_erp.users(school_id, id);


--
-- Name: campuses campuses_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.campuses
    ADD CONSTRAINT campuses_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: certificate_templates certificate_templates_school_id_background_file_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.certificate_templates
    ADD CONSTRAINT certificate_templates_school_id_background_file_id_fkey FOREIGN KEY (school_id, background_file_id) REFERENCES school_erp.file_assets(school_id, id);


--
-- Name: certificate_templates certificate_templates_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.certificate_templates
    ADD CONSTRAINT certificate_templates_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: class_subjects class_subjects_school_id_academic_year_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.class_subjects
    ADD CONSTRAINT class_subjects_school_id_academic_year_id_fkey FOREIGN KEY (school_id, academic_year_id) REFERENCES school_erp.academic_years(school_id, id);


--
-- Name: class_subjects class_subjects_school_id_class_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.class_subjects
    ADD CONSTRAINT class_subjects_school_id_class_id_fkey FOREIGN KEY (school_id, class_id) REFERENCES school_erp.classes(school_id, id) ON DELETE CASCADE;


--
-- Name: class_subjects class_subjects_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.class_subjects
    ADD CONSTRAINT class_subjects_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: class_subjects class_subjects_school_id_subject_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.class_subjects
    ADD CONSTRAINT class_subjects_school_id_subject_id_fkey FOREIGN KEY (school_id, subject_id) REFERENCES school_erp.subjects(school_id, id);


--
-- Name: class_subjects class_subjects_school_id_teacher_staff_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.class_subjects
    ADD CONSTRAINT class_subjects_school_id_teacher_staff_id_fkey FOREIGN KEY (school_id, teacher_staff_id) REFERENCES school_erp.staff(school_id, id);


--
-- Name: classes classes_school_id_campus_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.classes
    ADD CONSTRAINT classes_school_id_campus_id_fkey FOREIGN KEY (school_id, campus_id) REFERENCES school_erp.campuses(school_id, id);


--
-- Name: classes classes_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.classes
    ADD CONSTRAINT classes_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: exam_results exam_results_school_id_entered_by_staff_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.exam_results
    ADD CONSTRAINT exam_results_school_id_entered_by_staff_id_fkey FOREIGN KEY (school_id, entered_by_staff_id) REFERENCES school_erp.staff(school_id, id);


--
-- Name: exam_results exam_results_school_id_exam_subject_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.exam_results
    ADD CONSTRAINT exam_results_school_id_exam_subject_id_fkey FOREIGN KEY (school_id, exam_subject_id) REFERENCES school_erp.exam_subjects(school_id, id) ON DELETE CASCADE;


--
-- Name: exam_results exam_results_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.exam_results
    ADD CONSTRAINT exam_results_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: exam_results exam_results_school_id_student_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.exam_results
    ADD CONSTRAINT exam_results_school_id_student_id_fkey FOREIGN KEY (school_id, student_id) REFERENCES school_erp.students(school_id, id);


--
-- Name: exam_subjects exam_subjects_school_id_exam_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.exam_subjects
    ADD CONSTRAINT exam_subjects_school_id_exam_id_fkey FOREIGN KEY (school_id, exam_id) REFERENCES school_erp.exams(school_id, id) ON DELETE CASCADE;


--
-- Name: exam_subjects exam_subjects_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.exam_subjects
    ADD CONSTRAINT exam_subjects_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: exam_subjects exam_subjects_school_id_section_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.exam_subjects
    ADD CONSTRAINT exam_subjects_school_id_section_id_fkey FOREIGN KEY (school_id, section_id) REFERENCES school_erp.sections(school_id, id);


--
-- Name: exam_subjects exam_subjects_school_id_subject_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.exam_subjects
    ADD CONSTRAINT exam_subjects_school_id_subject_id_fkey FOREIGN KEY (school_id, subject_id) REFERENCES school_erp.subjects(school_id, id);


--
-- Name: exams exams_school_id_academic_year_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.exams
    ADD CONSTRAINT exams_school_id_academic_year_id_fkey FOREIGN KEY (school_id, academic_year_id) REFERENCES school_erp.academic_years(school_id, id);


--
-- Name: exams exams_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.exams
    ADD CONSTRAINT exams_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: expenses expenses_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.expenses
    ADD CONSTRAINT expenses_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: expenses expenses_school_id_recorded_by_user_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.expenses
    ADD CONSTRAINT expenses_school_id_recorded_by_user_id_fkey FOREIGN KEY (school_id, recorded_by_user_id) REFERENCES school_erp.users(school_id, id);


--
-- Name: fee_discounts fee_discounts_school_id_approved_by_user_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.fee_discounts
    ADD CONSTRAINT fee_discounts_school_id_approved_by_user_id_fkey FOREIGN KEY (school_id, approved_by_user_id) REFERENCES school_erp.users(school_id, id);


--
-- Name: fee_discounts fee_discounts_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.fee_discounts
    ADD CONSTRAINT fee_discounts_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: fee_discounts fee_discounts_school_id_invoice_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.fee_discounts
    ADD CONSTRAINT fee_discounts_school_id_invoice_id_fkey FOREIGN KEY (school_id, invoice_id) REFERENCES school_erp.student_invoices(school_id, id);


--
-- Name: fee_discounts fee_discounts_school_id_student_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.fee_discounts
    ADD CONSTRAINT fee_discounts_school_id_student_id_fkey FOREIGN KEY (school_id, student_id) REFERENCES school_erp.students(school_id, id);


--
-- Name: fee_heads fee_heads_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.fee_heads
    ADD CONSTRAINT fee_heads_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: fee_payments fee_payments_school_id_collected_by_user_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.fee_payments
    ADD CONSTRAINT fee_payments_school_id_collected_by_user_id_fkey FOREIGN KEY (school_id, collected_by_user_id) REFERENCES school_erp.users(school_id, id);


--
-- Name: fee_payments fee_payments_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.fee_payments
    ADD CONSTRAINT fee_payments_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: fee_payments fee_payments_school_id_student_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.fee_payments
    ADD CONSTRAINT fee_payments_school_id_student_id_fkey FOREIGN KEY (school_id, student_id) REFERENCES school_erp.students(school_id, id);


--
-- Name: fee_structure_items fee_structure_items_school_id_fee_head_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.fee_structure_items
    ADD CONSTRAINT fee_structure_items_school_id_fee_head_id_fkey FOREIGN KEY (school_id, fee_head_id) REFERENCES school_erp.fee_heads(school_id, id);


--
-- Name: fee_structure_items fee_structure_items_school_id_fee_structure_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.fee_structure_items
    ADD CONSTRAINT fee_structure_items_school_id_fee_structure_id_fkey FOREIGN KEY (school_id, fee_structure_id) REFERENCES school_erp.fee_structures(school_id, id) ON DELETE CASCADE;


--
-- Name: fee_structure_items fee_structure_items_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.fee_structure_items
    ADD CONSTRAINT fee_structure_items_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: fee_structures fee_structures_school_id_academic_year_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.fee_structures
    ADD CONSTRAINT fee_structures_school_id_academic_year_id_fkey FOREIGN KEY (school_id, academic_year_id) REFERENCES school_erp.academic_years(school_id, id);


--
-- Name: fee_structures fee_structures_school_id_class_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.fee_structures
    ADD CONSTRAINT fee_structures_school_id_class_id_fkey FOREIGN KEY (school_id, class_id) REFERENCES school_erp.classes(school_id, id);


--
-- Name: fee_structures fee_structures_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.fee_structures
    ADD CONSTRAINT fee_structures_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: file_assets file_assets_school_id_category_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.file_assets
    ADD CONSTRAINT file_assets_school_id_category_id_fkey FOREIGN KEY (school_id, category_id) REFERENCES school_erp.file_categories(school_id, id);


--
-- Name: file_assets file_assets_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.file_assets
    ADD CONSTRAINT file_assets_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: file_assets file_assets_school_id_uploaded_by_user_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.file_assets
    ADD CONSTRAINT file_assets_school_id_uploaded_by_user_id_fkey FOREIGN KEY (school_id, uploaded_by_user_id) REFERENCES school_erp.users(school_id, id);


--
-- Name: file_categories file_categories_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.file_categories
    ADD CONSTRAINT file_categories_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: guardian_documents guardian_documents_school_id_file_asset_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.guardian_documents
    ADD CONSTRAINT guardian_documents_school_id_file_asset_id_fkey FOREIGN KEY (school_id, file_asset_id) REFERENCES school_erp.file_assets(school_id, id) ON DELETE CASCADE;


--
-- Name: guardian_documents guardian_documents_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.guardian_documents
    ADD CONSTRAINT guardian_documents_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: guardian_documents guardian_documents_school_id_guardian_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.guardian_documents
    ADD CONSTRAINT guardian_documents_school_id_guardian_id_fkey FOREIGN KEY (school_id, guardian_id) REFERENCES school_erp.parents_guardians(school_id, id) ON DELETE CASCADE;


--
-- Name: holidays holidays_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.holidays
    ADD CONSTRAINT holidays_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: homework_documents homework_documents_school_id_file_asset_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.homework_documents
    ADD CONSTRAINT homework_documents_school_id_file_asset_id_fkey FOREIGN KEY (school_id, file_asset_id) REFERENCES school_erp.file_assets(school_id, id) ON DELETE CASCADE;


--
-- Name: homework_documents homework_documents_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.homework_documents
    ADD CONSTRAINT homework_documents_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: homework_documents homework_documents_school_id_homework_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.homework_documents
    ADD CONSTRAINT homework_documents_school_id_homework_id_fkey FOREIGN KEY (school_id, homework_id) REFERENCES school_erp.homework(school_id, id) ON DELETE CASCADE;


--
-- Name: homework homework_school_id_academic_year_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.homework
    ADD CONSTRAINT homework_school_id_academic_year_id_fkey FOREIGN KEY (school_id, academic_year_id) REFERENCES school_erp.academic_years(school_id, id);


--
-- Name: homework homework_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.homework
    ADD CONSTRAINT homework_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: homework homework_school_id_section_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.homework
    ADD CONSTRAINT homework_school_id_section_id_fkey FOREIGN KEY (school_id, section_id) REFERENCES school_erp.sections(school_id, id);


--
-- Name: homework homework_school_id_subject_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.homework
    ADD CONSTRAINT homework_school_id_subject_id_fkey FOREIGN KEY (school_id, subject_id) REFERENCES school_erp.subjects(school_id, id);


--
-- Name: homework homework_school_id_teacher_staff_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.homework
    ADD CONSTRAINT homework_school_id_teacher_staff_id_fkey FOREIGN KEY (school_id, teacher_staff_id) REFERENCES school_erp.staff(school_id, id);


--
-- Name: homework_submission_documents homework_submission_documents_school_id_file_asset_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.homework_submission_documents
    ADD CONSTRAINT homework_submission_documents_school_id_file_asset_id_fkey FOREIGN KEY (school_id, file_asset_id) REFERENCES school_erp.file_assets(school_id, id) ON DELETE CASCADE;


--
-- Name: homework_submission_documents homework_submission_documents_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.homework_submission_documents
    ADD CONSTRAINT homework_submission_documents_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: homework_submission_documents homework_submission_documents_school_id_homework_submissio_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.homework_submission_documents
    ADD CONSTRAINT homework_submission_documents_school_id_homework_submissio_fkey FOREIGN KEY (school_id, homework_submission_id) REFERENCES school_erp.homework_submissions(school_id, id) ON DELETE CASCADE;


--
-- Name: homework_submissions homework_submissions_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.homework_submissions
    ADD CONSTRAINT homework_submissions_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: homework_submissions homework_submissions_school_id_homework_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.homework_submissions
    ADD CONSTRAINT homework_submissions_school_id_homework_id_fkey FOREIGN KEY (school_id, homework_id) REFERENCES school_erp.homework(school_id, id) ON DELETE CASCADE;


--
-- Name: homework_submissions homework_submissions_school_id_student_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.homework_submissions
    ADD CONSTRAINT homework_submissions_school_id_student_id_fkey FOREIGN KEY (school_id, student_id) REFERENCES school_erp.students(school_id, id);


--
-- Name: invoice_items invoice_items_school_id_fee_head_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.invoice_items
    ADD CONSTRAINT invoice_items_school_id_fee_head_id_fkey FOREIGN KEY (school_id, fee_head_id) REFERENCES school_erp.fee_heads(school_id, id);


--
-- Name: invoice_items invoice_items_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.invoice_items
    ADD CONSTRAINT invoice_items_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: invoice_items invoice_items_school_id_invoice_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.invoice_items
    ADD CONSTRAINT invoice_items_school_id_invoice_id_fkey FOREIGN KEY (school_id, invoice_id) REFERENCES school_erp.student_invoices(school_id, id) ON DELETE CASCADE;


--
-- Name: issued_certificates issued_certificates_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.issued_certificates
    ADD CONSTRAINT issued_certificates_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: issued_certificates issued_certificates_school_id_issued_by_user_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.issued_certificates
    ADD CONSTRAINT issued_certificates_school_id_issued_by_user_id_fkey FOREIGN KEY (school_id, issued_by_user_id) REFERENCES school_erp.users(school_id, id);


--
-- Name: issued_certificates issued_certificates_school_id_student_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.issued_certificates
    ADD CONSTRAINT issued_certificates_school_id_student_id_fkey FOREIGN KEY (school_id, student_id) REFERENCES school_erp.students(school_id, id) ON DELETE CASCADE;


--
-- Name: issued_certificates issued_certificates_school_id_template_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.issued_certificates
    ADD CONSTRAINT issued_certificates_school_id_template_id_fkey FOREIGN KEY (school_id, template_id) REFERENCES school_erp.certificate_templates(school_id, id);


--
-- Name: library_authors library_authors_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_authors
    ADD CONSTRAINT library_authors_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: library_book_authors library_book_authors_school_id_author_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_book_authors
    ADD CONSTRAINT library_book_authors_school_id_author_id_fkey FOREIGN KEY (school_id, author_id) REFERENCES school_erp.library_authors(school_id, id);


--
-- Name: library_book_authors library_book_authors_school_id_book_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_book_authors
    ADD CONSTRAINT library_book_authors_school_id_book_id_fkey FOREIGN KEY (school_id, book_id) REFERENCES school_erp.library_books(school_id, id) ON DELETE CASCADE;


--
-- Name: library_book_authors library_book_authors_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_book_authors
    ADD CONSTRAINT library_book_authors_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: library_book_copies library_book_copies_school_id_book_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_book_copies
    ADD CONSTRAINT library_book_copies_school_id_book_id_fkey FOREIGN KEY (school_id, book_id) REFERENCES school_erp.library_books(school_id, id);


--
-- Name: library_book_copies library_book_copies_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_book_copies
    ADD CONSTRAINT library_book_copies_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: library_book_fines library_book_fines_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_book_fines
    ADD CONSTRAINT library_book_fines_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: library_book_fines library_book_fines_school_id_issue_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_book_fines
    ADD CONSTRAINT library_book_fines_school_id_issue_id_fkey FOREIGN KEY (school_id, issue_id) REFERENCES school_erp.library_book_issues(school_id, id) ON DELETE CASCADE;


--
-- Name: library_book_issues library_book_issues_school_id_copy_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_book_issues
    ADD CONSTRAINT library_book_issues_school_id_copy_id_fkey FOREIGN KEY (school_id, copy_id) REFERENCES school_erp.library_book_copies(school_id, id);


--
-- Name: library_book_issues library_book_issues_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_book_issues
    ADD CONSTRAINT library_book_issues_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: library_book_issues library_book_issues_school_id_member_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_book_issues
    ADD CONSTRAINT library_book_issues_school_id_member_id_fkey FOREIGN KEY (school_id, member_id) REFERENCES school_erp.library_members(school_id, id);


--
-- Name: library_book_orders library_book_orders_school_id_created_by_user_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_book_orders
    ADD CONSTRAINT library_book_orders_school_id_created_by_user_id_fkey FOREIGN KEY (school_id, created_by_user_id) REFERENCES school_erp.users(school_id, id);


--
-- Name: library_book_orders library_book_orders_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_book_orders
    ADD CONSTRAINT library_book_orders_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: library_books library_books_school_id_category_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_books
    ADD CONSTRAINT library_books_school_id_category_id_fkey FOREIGN KEY (school_id, category_id) REFERENCES school_erp.library_categories(school_id, id);


--
-- Name: library_books library_books_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_books
    ADD CONSTRAINT library_books_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: library_books library_books_school_id_publisher_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_books
    ADD CONSTRAINT library_books_school_id_publisher_id_fkey FOREIGN KEY (school_id, publisher_id) REFERENCES school_erp.library_publishers(school_id, id);


--
-- Name: library_categories library_categories_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_categories
    ADD CONSTRAINT library_categories_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: library_members library_members_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_members
    ADD CONSTRAINT library_members_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: library_members library_members_school_id_staff_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_members
    ADD CONSTRAINT library_members_school_id_staff_id_fkey FOREIGN KEY (school_id, staff_id) REFERENCES school_erp.staff(school_id, id) ON DELETE CASCADE;


--
-- Name: library_members library_members_school_id_student_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_members
    ADD CONSTRAINT library_members_school_id_student_id_fkey FOREIGN KEY (school_id, student_id) REFERENCES school_erp.students(school_id, id) ON DELETE CASCADE;


--
-- Name: library_publishers library_publishers_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_publishers
    ADD CONSTRAINT library_publishers_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: library_settings library_settings_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_settings
    ADD CONSTRAINT library_settings_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: library_stock_verifications library_stock_verifications_school_id_book_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_stock_verifications
    ADD CONSTRAINT library_stock_verifications_school_id_book_id_fkey FOREIGN KEY (school_id, book_id) REFERENCES school_erp.library_books(school_id, id) ON DELETE CASCADE;


--
-- Name: library_stock_verifications library_stock_verifications_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_stock_verifications
    ADD CONSTRAINT library_stock_verifications_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: library_stock_verifications library_stock_verifications_school_id_verified_by_user_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_stock_verifications
    ADD CONSTRAINT library_stock_verifications_school_id_verified_by_user_id_fkey FOREIGN KEY (school_id, verified_by_user_id) REFERENCES school_erp.users(school_id, id);


--
-- Name: messages messages_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.messages
    ADD CONSTRAINT messages_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: messages messages_school_id_receiver_user_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.messages
    ADD CONSTRAINT messages_school_id_receiver_user_id_fkey FOREIGN KEY (school_id, receiver_user_id) REFERENCES school_erp.users(school_id, id);


--
-- Name: messages messages_school_id_sender_user_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.messages
    ADD CONSTRAINT messages_school_id_sender_user_id_fkey FOREIGN KEY (school_id, sender_user_id) REFERENCES school_erp.users(school_id, id) ON DELETE CASCADE;


--
-- Name: notices notices_school_id_created_by_user_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.notices
    ADD CONSTRAINT notices_school_id_created_by_user_fkey FOREIGN KEY (school_id, created_by_user) REFERENCES school_erp.users(school_id, id);


--
-- Name: notices notices_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.notices
    ADD CONSTRAINT notices_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: parents_guardians parents_guardians_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.parents_guardians
    ADD CONSTRAINT parents_guardians_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: parents_guardians parents_guardians_school_id_user_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.parents_guardians
    ADD CONSTRAINT parents_guardians_school_id_user_id_fkey FOREIGN KEY (school_id, user_id) REFERENCES school_erp.users(school_id, id);


--
-- Name: password_reset_tokens password_reset_tokens_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.password_reset_tokens
    ADD CONSTRAINT password_reset_tokens_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: password_reset_tokens password_reset_tokens_school_id_user_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.password_reset_tokens
    ADD CONSTRAINT password_reset_tokens_school_id_user_id_fkey FOREIGN KEY (school_id, user_id) REFERENCES school_erp.users(school_id, id) ON DELETE CASCADE;


--
-- Name: payment_allocations payment_allocations_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.payment_allocations
    ADD CONSTRAINT payment_allocations_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: payment_allocations payment_allocations_school_id_invoice_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.payment_allocations
    ADD CONSTRAINT payment_allocations_school_id_invoice_id_fkey FOREIGN KEY (school_id, invoice_id) REFERENCES school_erp.student_invoices(school_id, id);


--
-- Name: payment_allocations payment_allocations_school_id_payment_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.payment_allocations
    ADD CONSTRAINT payment_allocations_school_id_payment_id_fkey FOREIGN KEY (school_id, payment_id) REFERENCES school_erp.fee_payments(school_id, id) ON DELETE CASCADE;


--
-- Name: payroll_items payroll_items_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.payroll_items
    ADD CONSTRAINT payroll_items_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: payroll_items payroll_items_school_id_payroll_run_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.payroll_items
    ADD CONSTRAINT payroll_items_school_id_payroll_run_id_fkey FOREIGN KEY (school_id, payroll_run_id) REFERENCES school_erp.payroll_runs(school_id, id) ON DELETE CASCADE;


--
-- Name: payroll_items payroll_items_school_id_staff_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.payroll_items
    ADD CONSTRAINT payroll_items_school_id_staff_id_fkey FOREIGN KEY (school_id, staff_id) REFERENCES school_erp.staff(school_id, id);


--
-- Name: payroll_runs payroll_runs_school_id_approved_by_user_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.payroll_runs
    ADD CONSTRAINT payroll_runs_school_id_approved_by_user_id_fkey FOREIGN KEY (school_id, approved_by_user_id) REFERENCES school_erp.users(school_id, id);


--
-- Name: payroll_runs payroll_runs_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.payroll_runs
    ADD CONSTRAINT payroll_runs_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: payroll_runs payroll_runs_school_id_generated_by_user_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.payroll_runs
    ADD CONSTRAINT payroll_runs_school_id_generated_by_user_id_fkey FOREIGN KEY (school_id, generated_by_user_id) REFERENCES school_erp.users(school_id, id);


--
-- Name: role_permissions role_permissions_permission_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.role_permissions
    ADD CONSTRAINT role_permissions_permission_id_fkey FOREIGN KEY (permission_id) REFERENCES school_erp.permissions(id) ON DELETE CASCADE;


--
-- Name: role_permissions role_permissions_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.role_permissions
    ADD CONSTRAINT role_permissions_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: role_permissions role_permissions_school_id_role_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.role_permissions
    ADD CONSTRAINT role_permissions_school_id_role_id_fkey FOREIGN KEY (school_id, role_id) REFERENCES school_erp.roles(school_id, id) ON DELETE CASCADE;


--
-- Name: roles roles_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.roles
    ADD CONSTRAINT roles_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: salary_payments salary_payments_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.salary_payments
    ADD CONSTRAINT salary_payments_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: salary_payments salary_payments_school_id_paid_by_user_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.salary_payments
    ADD CONSTRAINT salary_payments_school_id_paid_by_user_id_fkey FOREIGN KEY (school_id, paid_by_user_id) REFERENCES school_erp.users(school_id, id);


--
-- Name: salary_payments salary_payments_school_id_payroll_item_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.salary_payments
    ADD CONSTRAINT salary_payments_school_id_payroll_item_id_fkey FOREIGN KEY (school_id, payroll_item_id) REFERENCES school_erp.payroll_items(school_id, id) ON DELETE CASCADE;


--
-- Name: schools schools_logo_file_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.schools
    ADD CONSTRAINT schools_logo_file_id_fkey FOREIGN KEY (logo_file_id) REFERENCES school_erp.file_assets(id) ON DELETE SET NULL;


--
-- Name: sections sections_school_id_class_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.sections
    ADD CONSTRAINT sections_school_id_class_id_fkey FOREIGN KEY (school_id, class_id) REFERENCES school_erp.classes(school_id, id) ON DELETE CASCADE;


--
-- Name: sections sections_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.sections
    ADD CONSTRAINT sections_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: staff_attendance staff_attendance_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.staff_attendance
    ADD CONSTRAINT staff_attendance_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: staff_attendance staff_attendance_school_id_staff_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.staff_attendance
    ADD CONSTRAINT staff_attendance_school_id_staff_id_fkey FOREIGN KEY (school_id, staff_id) REFERENCES school_erp.staff(school_id, id) ON DELETE CASCADE;


--
-- Name: staff staff_school_id_campus_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.staff
    ADD CONSTRAINT staff_school_id_campus_id_fkey FOREIGN KEY (school_id, campus_id) REFERENCES school_erp.campuses(school_id, id);


--
-- Name: staff staff_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.staff
    ADD CONSTRAINT staff_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: staff staff_school_id_photo_file_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.staff
    ADD CONSTRAINT staff_school_id_photo_file_id_fkey FOREIGN KEY (school_id, photo_file_id) REFERENCES school_erp.file_assets(school_id, id);


--
-- Name: student_attendance student_attendance_school_id_academic_year_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.student_attendance
    ADD CONSTRAINT student_attendance_school_id_academic_year_id_fkey FOREIGN KEY (school_id, academic_year_id) REFERENCES school_erp.academic_years(school_id, id);


--
-- Name: student_attendance student_attendance_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.student_attendance
    ADD CONSTRAINT student_attendance_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: student_attendance student_attendance_school_id_section_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.student_attendance
    ADD CONSTRAINT student_attendance_school_id_section_id_fkey FOREIGN KEY (school_id, section_id) REFERENCES school_erp.sections(school_id, id);


--
-- Name: student_attendance student_attendance_school_id_student_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.student_attendance
    ADD CONSTRAINT student_attendance_school_id_student_id_fkey FOREIGN KEY (school_id, student_id) REFERENCES school_erp.students(school_id, id);


--
-- Name: student_documents student_documents_school_id_file_asset_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.student_documents
    ADD CONSTRAINT student_documents_school_id_file_asset_id_fkey FOREIGN KEY (school_id, file_asset_id) REFERENCES school_erp.file_assets(school_id, id) ON DELETE CASCADE;


--
-- Name: student_documents student_documents_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.student_documents
    ADD CONSTRAINT student_documents_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: student_documents student_documents_school_id_student_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.student_documents
    ADD CONSTRAINT student_documents_school_id_student_id_fkey FOREIGN KEY (school_id, student_id) REFERENCES school_erp.students(school_id, id) ON DELETE CASCADE;


--
-- Name: student_enrollments student_enrollments_school_id_academic_year_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.student_enrollments
    ADD CONSTRAINT student_enrollments_school_id_academic_year_id_fkey FOREIGN KEY (school_id, academic_year_id) REFERENCES school_erp.academic_years(school_id, id);


--
-- Name: student_enrollments student_enrollments_school_id_class_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.student_enrollments
    ADD CONSTRAINT student_enrollments_school_id_class_id_fkey FOREIGN KEY (school_id, class_id) REFERENCES school_erp.classes(school_id, id);


--
-- Name: student_enrollments student_enrollments_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.student_enrollments
    ADD CONSTRAINT student_enrollments_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: student_enrollments student_enrollments_school_id_section_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.student_enrollments
    ADD CONSTRAINT student_enrollments_school_id_section_id_fkey FOREIGN KEY (school_id, section_id) REFERENCES school_erp.sections(school_id, id);


--
-- Name: student_enrollments student_enrollments_school_id_student_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.student_enrollments
    ADD CONSTRAINT student_enrollments_school_id_student_id_fkey FOREIGN KEY (school_id, student_id) REFERENCES school_erp.students(school_id, id);


--
-- Name: student_guardians student_guardians_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.student_guardians
    ADD CONSTRAINT student_guardians_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: student_guardians student_guardians_school_id_guardian_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.student_guardians
    ADD CONSTRAINT student_guardians_school_id_guardian_id_fkey FOREIGN KEY (school_id, guardian_id) REFERENCES school_erp.parents_guardians(school_id, id) ON DELETE CASCADE;


--
-- Name: student_guardians student_guardians_school_id_student_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.student_guardians
    ADD CONSTRAINT student_guardians_school_id_student_id_fkey FOREIGN KEY (school_id, student_id) REFERENCES school_erp.students(school_id, id) ON DELETE CASCADE;


--
-- Name: student_invoices student_invoices_school_id_academic_year_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.student_invoices
    ADD CONSTRAINT student_invoices_school_id_academic_year_id_fkey FOREIGN KEY (school_id, academic_year_id) REFERENCES school_erp.academic_years(school_id, id);


--
-- Name: student_invoices student_invoices_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.student_invoices
    ADD CONSTRAINT student_invoices_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: student_invoices student_invoices_school_id_student_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.student_invoices
    ADD CONSTRAINT student_invoices_school_id_student_id_fkey FOREIGN KEY (school_id, student_id) REFERENCES school_erp.students(school_id, id);


--
-- Name: students students_school_id_campus_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.students
    ADD CONSTRAINT students_school_id_campus_id_fkey FOREIGN KEY (school_id, campus_id) REFERENCES school_erp.campuses(school_id, id);


--
-- Name: students students_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.students
    ADD CONSTRAINT students_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: students students_school_id_photo_file_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.students
    ADD CONSTRAINT students_school_id_photo_file_id_fkey FOREIGN KEY (school_id, photo_file_id) REFERENCES school_erp.file_assets(school_id, id);


--
-- Name: subjects subjects_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.subjects
    ADD CONSTRAINT subjects_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: system_settings system_settings_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.system_settings
    ADD CONSTRAINT system_settings_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: timetable_entries timetable_entries_school_id_academic_year_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.timetable_entries
    ADD CONSTRAINT timetable_entries_school_id_academic_year_id_fkey FOREIGN KEY (school_id, academic_year_id) REFERENCES school_erp.academic_years(school_id, id);


--
-- Name: timetable_entries timetable_entries_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.timetable_entries
    ADD CONSTRAINT timetable_entries_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: timetable_entries timetable_entries_school_id_section_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.timetable_entries
    ADD CONSTRAINT timetable_entries_school_id_section_id_fkey FOREIGN KEY (school_id, section_id) REFERENCES school_erp.sections(school_id, id) ON DELETE CASCADE;


--
-- Name: timetable_entries timetable_entries_school_id_subject_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.timetable_entries
    ADD CONSTRAINT timetable_entries_school_id_subject_id_fkey FOREIGN KEY (school_id, subject_id) REFERENCES school_erp.subjects(school_id, id);


--
-- Name: user_notification_preferences user_notification_preferences_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.user_notification_preferences
    ADD CONSTRAINT user_notification_preferences_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: user_notification_preferences user_notification_preferences_school_id_user_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.user_notification_preferences
    ADD CONSTRAINT user_notification_preferences_school_id_user_id_fkey FOREIGN KEY (school_id, user_id) REFERENCES school_erp.users(school_id, id) ON DELETE CASCADE;


--
-- Name: user_roles user_roles_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.user_roles
    ADD CONSTRAINT user_roles_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: user_roles user_roles_school_id_role_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.user_roles
    ADD CONSTRAINT user_roles_school_id_role_id_fkey FOREIGN KEY (school_id, role_id) REFERENCES school_erp.roles(school_id, id) ON DELETE CASCADE;


--
-- Name: user_roles user_roles_school_id_user_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.user_roles
    ADD CONSTRAINT user_roles_school_id_user_id_fkey FOREIGN KEY (school_id, user_id) REFERENCES school_erp.users(school_id, id) ON DELETE CASCADE;


--
-- Name: users users_school_id_avatar_file_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.users
    ADD CONSTRAINT users_school_id_avatar_file_id_fkey FOREIGN KEY (school_id, avatar_file_id) REFERENCES school_erp.file_assets(school_id, id);


--
-- Name: users users_school_id_campus_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.users
    ADD CONSTRAINT users_school_id_campus_id_fkey FOREIGN KEY (school_id, campus_id) REFERENCES school_erp.campuses(school_id, id);


--
-- Name: users users_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.users
    ADD CONSTRAINT users_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--

\unrestrict Wuds2OosYg549zsLZKJgq8ep7C7xjVrJgIXCBXgLeeCdL05UPyAvQrXG18KoPv2

