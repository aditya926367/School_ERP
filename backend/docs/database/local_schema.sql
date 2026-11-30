--
-- PostgreSQL database dump
--

\restrict 9yiDxOG7wby1ZgIZuRAdDfmcjnoYzmp6fBadwWJ6ItadvrqBrYoUyhVqpZaLZCP

-- Dumped from database version 18.6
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


--
-- Name: touch_updated_at(); Type: FUNCTION; Schema: school_erp; Owner: -
--

CREATE FUNCTION school_erp.touch_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  NEW.updated_at := CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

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
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT academic_years_business_check CHECK ((end_date > start_date))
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
    created_by_user_id uuid,
    title character varying(200) NOT NULL,
    body text NOT NULL,
    published_at timestamp(6) with time zone,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: audit_logs; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.audit_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    user_id uuid,
    action character varying(100) NOT NULL,
    entity_type character varying(80) NOT NULL,
    entity_id uuid,
    details jsonb,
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
    status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    CONSTRAINT classes_business_check CHECK (((sort_order IS NULL) OR (sort_order >= 0)))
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
    published_at timestamp(6) with time zone,
    CONSTRAINT exam_results_business_check CHECK (((marks_obtained IS NULL) OR (marks_obtained >= (0)::numeric)))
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
    exam_date date,
    CONSTRAINT exam_subjects_business_check CHECK (((max_marks > (0)::numeric) AND (pass_marks >= (0)::numeric) AND (pass_marks <= max_marks)))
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
    status character varying(20) DEFAULT 'planned'::character varying NOT NULL,
    CONSTRAINT exams_business_check CHECK (((end_date IS NULL) OR (start_date IS NULL) OR (end_date >= start_date)))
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
    status character varying(20) DEFAULT 'paid'::character varying NOT NULL,
    CONSTRAINT expenses_business_check CHECK ((amount >= (0)::numeric))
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
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT fee_discounts_business_check CHECK ((value >= (0)::numeric))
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
    transaction_reference character varying(120),
    collected_by_user_id uuid,
    remarks text,
    status character varying(20) DEFAULT 'success'::character varying NOT NULL,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT fee_payments_business_check CHECK ((amount > (0)::numeric))
);


--
-- Name: fee_structure_items; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.fee_structure_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    fee_structure_id uuid NOT NULL,
    fee_head_id uuid NOT NULL,
    amount numeric(12,2) NOT NULL,
    CONSTRAINT fee_structure_items_business_check CHECK ((amount >= (0)::numeric))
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
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT fee_structures_business_check CHECK (((due_day IS NULL) OR ((due_day >= 1) AND (due_day <= 31))))
);


--
-- Name: holiday_calendar; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.holiday_calendar (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    academic_year_id uuid NOT NULL,
    title character varying(180) NOT NULL,
    start_date date NOT NULL,
    end_date date NOT NULL,
    description text,
    CONSTRAINT holiday_dates_check CHECK ((end_date >= start_date))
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
    status character varying(20) DEFAULT 'published'::character varying NOT NULL,
    CONSTRAINT homework_business_check CHECK (((due_date IS NULL) OR (due_date >= assigned_date)))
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
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    CONSTRAINT homework_submissions_business_check CHECK (((marks IS NULL) OR (marks >= (0)::numeric)))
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
    line_total numeric(12,2) NOT NULL,
    CONSTRAINT invoice_items_business_check CHECK (((quantity > (0)::numeric) AND (unit_amount >= (0)::numeric) AND (line_total >= (0)::numeric)))
);


--
-- Name: leave_requests; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.leave_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    staff_id uuid NOT NULL,
    start_date date NOT NULL,
    end_date date NOT NULL,
    reason text,
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT leave_dates_check CHECK ((end_date >= start_date))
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
    condition_notes text,
    CONSTRAINT library_book_copies_business_check CHECK (((purchase_price IS NULL) OR (purchase_price >= (0)::numeric)))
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
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT library_books_business_check CHECK (((publication_year IS NULL) OR (publication_year > 0)))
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
-- Name: library_fines; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.library_fines (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    loan_id uuid NOT NULL,
    amount numeric(12,2) NOT NULL,
    status character varying(20) DEFAULT 'unpaid'::character varying NOT NULL,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT library_fine_amount_check CHECK ((amount >= (0)::numeric))
);


--
-- Name: library_loans; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.library_loans (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    copy_id uuid NOT NULL,
    member_id uuid NOT NULL,
    issued_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    due_at timestamp(6) with time zone NOT NULL,
    returned_at timestamp(6) with time zone,
    status character varying(20) DEFAULT 'issued'::character varying NOT NULL,
    CONSTRAINT loan_dates_check CHECK (((due_at >= issued_at) AND ((returned_at IS NULL) OR (returned_at >= issued_at))))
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
    status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    CONSTRAINT library_members_business_check CHECK ((((student_id IS NOT NULL) AND (staff_id IS NULL) AND ((member_type)::text = 'student'::text)) OR ((student_id IS NULL) AND (staff_id IS NOT NULL) AND ((member_type)::text = 'staff'::text))))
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
-- Name: library_reservations; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.library_reservations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    book_id uuid NOT NULL,
    member_id uuid NOT NULL,
    reserved_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL
);


--
-- Name: notifications; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.notifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    user_id uuid NOT NULL,
    title character varying(200) NOT NULL,
    body text NOT NULL,
    read_at timestamp(6) with time zone,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: organization_memberships; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.organization_memberships (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_id uuid NOT NULL,
    school_id uuid NOT NULL,
    user_id uuid NOT NULL,
    access_role character varying(30) DEFAULT 'owner'::character varying NOT NULL,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: organizations; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.organizations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    organization_code character varying(40) NOT NULL,
    name character varying(200) NOT NULL,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL,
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
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT password_reset_tokens_business_check CHECK (((expires_at > created_at) AND ((used_at IS NULL) OR (used_at >= created_at))))
);


--
-- Name: payment_allocations; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.payment_allocations (
    student_id uuid NOT NULL,
    school_id uuid NOT NULL,
    payment_id uuid NOT NULL,
    invoice_id uuid NOT NULL,
    amount numeric(12,2) NOT NULL,
    CONSTRAINT payment_allocations_business_check CHECK ((amount > (0)::numeric))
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
    payment_status character varying(20) DEFAULT 'unpaid'::character varying NOT NULL,
    CONSTRAINT payroll_items_business_check CHECK (((present_days >= (0)::numeric) AND (basic >= (0)::numeric) AND (allowances >= (0)::numeric) AND (deductions >= (0)::numeric) AND (gross_pay >= (0)::numeric) AND (net_pay >= (0)::numeric)))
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
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT payroll_runs_business_check CHECK ((working_days >= 0))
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
    CONSTRAINT salary_payments_business_check CHECK ((amount > (0)::numeric))
);


--
-- Name: salary_structures; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.salary_structures (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    staff_id uuid NOT NULL,
    effective_from date NOT NULL,
    basic numeric(12,2) DEFAULT 0 NOT NULL,
    hra numeric(12,2) DEFAULT 0 NOT NULL,
    da numeric(12,2) DEFAULT 0 NOT NULL,
    other_allowances numeric(12,2) DEFAULT 0 NOT NULL,
    pf_deduction numeric(12,2) DEFAULT 0 NOT NULL,
    tax_deduction numeric(12,2) DEFAULT 0 NOT NULL,
    other_deductions numeric(12,2) DEFAULT 0 NOT NULL,
    CONSTRAINT salary_structures_business_check CHECK (((basic >= (0)::numeric) AND (hra >= (0)::numeric) AND (da >= (0)::numeric) AND (other_allowances >= (0)::numeric) AND (pf_deduction >= (0)::numeric) AND (tax_deduction >= (0)::numeric) AND (other_deductions >= (0)::numeric)))
);


--
-- Name: schools; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.schools (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_code character varying(40) NOT NULL,
    name character varying(200) NOT NULL,
    legal_name character varying(200),
    email character varying(254),
    phone character varying(30),
    website text,
    address text,
    city character varying(100),
    state character varying(100),
    postal_code character varying(20),
    country character varying(100) DEFAULT 'India'::character varying NOT NULL,
    timezone character varying(80) DEFAULT 'Asia/Kolkata'::character varying NOT NULL,
    currency character(3) DEFAULT 'INR'::bpchar NOT NULL,
    logo_url text,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    organization_id uuid
);


--
-- Name: sections; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.sections (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    class_id uuid NOT NULL,
    name character varying(40) NOT NULL,
    capacity integer,
    class_teacher_staff_id uuid,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    CONSTRAINT sections_business_check CHECK (((capacity IS NULL) OR (capacity > 0)))
);


--
-- Name: staff; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.staff (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    campus_id uuid,
    user_id uuid,
    employee_code character varying(50) NOT NULL,
    first_name character varying(100) NOT NULL,
    last_name character varying(100),
    gender character varying(20),
    date_of_birth date,
    blood_group character varying(5),
    phone character varying(30),
    email character varying(254),
    address text,
    city character varying(100),
    state character varying(100),
    postal_code character varying(20),
    emergency_contact_name character varying(160),
    emergency_contact_phone character varying(30),
    designation character varying(120),
    department character varying(120),
    qualification text,
    experience_years numeric(5,2),
    joining_date date,
    employment_type character varying(30),
    staff_role character varying(30) NOT NULL,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    photo_url text,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT staff_business_check CHECK (((experience_years IS NULL) OR (experience_years >= (0)::numeric)))
);


--
-- Name: staff_attendance; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.staff_attendance (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    staff_id uuid NOT NULL,
    attendance_date date NOT NULL,
    check_in time(6) without time zone,
    check_out time(6) without time zone,
    status character varying(20) NOT NULL,
    remarks text,
    marked_by_user_id uuid
);


--
-- Name: student_attendance; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.student_attendance (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    academic_year_id uuid NOT NULL,
    student_id uuid NOT NULL,
    attendance_date date NOT NULL,
    status character varying(20) NOT NULL,
    remarks text,
    marked_by_user_id uuid,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: student_enrollments; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.student_enrollments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    student_id uuid NOT NULL,
    academic_year_id uuid NOT NULL,
    class_id uuid NOT NULL,
    section_id uuid NOT NULL,
    roll_number character varying(30),
    enrolled_on date DEFAULT CURRENT_DATE NOT NULL,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL
);


--
-- Name: student_guardians; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.student_guardians (
    school_id uuid NOT NULL,
    student_id uuid NOT NULL,
    guardian_id uuid NOT NULL,
    is_primary boolean DEFAULT false NOT NULL,
    can_pickup boolean DEFAULT false NOT NULL,
    receives_notifications boolean DEFAULT true NOT NULL
);


--
-- Name: student_invoices; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.student_invoices (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    student_id uuid NOT NULL,
    academic_year_id uuid NOT NULL,
    invoice_no character varying(60) NOT NULL,
    issue_date date DEFAULT CURRENT_DATE NOT NULL,
    due_date date NOT NULL,
    period_start date,
    period_end date,
    subtotal numeric(12,2) DEFAULT 0 NOT NULL,
    discount_amount numeric(12,2) DEFAULT 0 NOT NULL,
    fine_amount numeric(12,2) DEFAULT 0 NOT NULL,
    total_amount numeric(12,2) DEFAULT 0 NOT NULL,
    status character varying(20) DEFAULT 'unpaid'::character varying NOT NULL,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT student_invoices_business_check CHECK (((due_date >= issue_date) AND ((period_end IS NULL) OR (period_start IS NULL) OR (period_end >= period_start)) AND (subtotal >= (0)::numeric) AND (discount_amount >= (0)::numeric) AND (fine_amount >= (0)::numeric) AND (total_amount >= (0)::numeric)))
);


--
-- Name: students; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.students (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    campus_id uuid,
    user_id uuid,
    admission_no character varying(60) NOT NULL,
    first_name character varying(100) NOT NULL,
    middle_name character varying(100),
    last_name character varying(100),
    date_of_birth date,
    gender character varying(20),
    blood_group character varying(5),
    phone character varying(30),
    email character varying(254),
    address text,
    city character varying(100),
    state character varying(100),
    postal_code character varying(20),
    admission_date date NOT NULL,
    previous_school text,
    previous_result text,
    previous_percentage numeric(5,2),
    photo_url text,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT students_business_check CHECK (((previous_percentage IS NULL) OR ((previous_percentage >= (0)::numeric) AND (previous_percentage <= (100)::numeric))))
);


--
-- Name: subjects; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.subjects (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    name character varying(120) NOT NULL,
    code character varying(40) NOT NULL,
    subject_type character varying(20) DEFAULT 'core'::character varying NOT NULL,
    description text,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL
);


--
-- Name: teacher_profiles; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.teacher_profiles (
    school_id uuid NOT NULL,
    staff_id uuid NOT NULL,
    class_teacher_section_id uuid,
    teaching_experience_years numeric(5,2),
    employment_notes text
);


--
-- Name: timetable_entries; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.timetable_entries (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    academic_year_id uuid NOT NULL,
    section_id uuid NOT NULL,
    subject_id uuid NOT NULL,
    teacher_staff_id uuid,
    day_of_week smallint NOT NULL,
    period_number smallint NOT NULL,
    starts_at time(6) without time zone NOT NULL,
    ends_at time(6) without time zone NOT NULL,
    room character varying(60),
    CONSTRAINT timetable_entries_business_check CHECK ((((day_of_week >= 1) AND (day_of_week <= 7)) AND (period_number > 0) AND (ends_at > starts_at)))
);


--
-- Name: user_roles; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.user_roles (
    school_id uuid NOT NULL,
    user_id uuid NOT NULL,
    role_id uuid NOT NULL,
    assigned_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: user_sessions; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.user_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    user_id uuid NOT NULL,
    token_hash text NOT NULL,
    expires_at timestamp(6) with time zone NOT NULL,
    revoked_at timestamp(6) with time zone,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT session_expiry_check CHECK ((expires_at > created_at))
);


--
-- Name: users; Type: TABLE; Schema: school_erp; Owner: -
--

CREATE TABLE school_erp.users (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    school_id uuid NOT NULL,
    campus_id uuid,
    username character varying(100) NOT NULL,
    email character varying(254),
    phone character varying(30),
    password_hash text NOT NULL,
    full_name character varying(180) NOT NULL,
    avatar_url text,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    email_verified_at timestamp(6) with time zone,
    last_login_at timestamp(6) with time zone,
    password_changed_at timestamp(6) with time zone,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT users_business_check CHECK (((length(btrim((username)::text)) > 0) AND (length(password_hash) > 0)))
);


--
-- Name: academic_years academic_years_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.academic_years
    ADD CONSTRAINT academic_years_pkey PRIMARY KEY (id);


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
-- Name: holiday_calendar holiday_calendar_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.holiday_calendar
    ADD CONSTRAINT holiday_calendar_pkey PRIMARY KEY (id);


--
-- Name: homework homework_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.homework
    ADD CONSTRAINT homework_pkey PRIMARY KEY (id);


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
-- Name: leave_requests leave_requests_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.leave_requests
    ADD CONSTRAINT leave_requests_pkey PRIMARY KEY (id);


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
-- Name: library_fines library_fines_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_fines
    ADD CONSTRAINT library_fines_pkey PRIMARY KEY (id);


--
-- Name: library_loans library_loans_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_loans
    ADD CONSTRAINT library_loans_pkey PRIMARY KEY (id);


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
-- Name: library_reservations library_reservations_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_reservations
    ADD CONSTRAINT library_reservations_pkey PRIMARY KEY (id);


--
-- Name: notifications notifications_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);


--
-- Name: organization_memberships organization_memberships_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.organization_memberships
    ADD CONSTRAINT organization_memberships_pkey PRIMARY KEY (id);


--
-- Name: organizations organizations_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.organizations
    ADD CONSTRAINT organizations_pkey PRIMARY KEY (id);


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
-- Name: salary_structures salary_structures_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.salary_structures
    ADD CONSTRAINT salary_structures_pkey PRIMARY KEY (id);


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
-- Name: teacher_profiles teacher_profiles_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.teacher_profiles
    ADD CONSTRAINT teacher_profiles_pkey PRIMARY KEY (school_id, staff_id);


--
-- Name: timetable_entries timetable_entries_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.timetable_entries
    ADD CONSTRAINT timetable_entries_pkey PRIMARY KEY (id);


--
-- Name: user_roles user_roles_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.user_roles
    ADD CONSTRAINT user_roles_pkey PRIMARY KEY (school_id, user_id, role_id);


--
-- Name: user_sessions user_sessions_pkey; Type: CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.user_sessions
    ADD CONSTRAINT user_sessions_pkey PRIMARY KEY (id);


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
-- Name: admissions_school_id_application_no_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX admissions_school_id_application_no_key ON school_erp.admissions USING btree (school_id, application_no);


--
-- Name: admissions_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX admissions_school_id_id_key ON school_erp.admissions USING btree (school_id, id);


--
-- Name: announcements_school_id_published_at_idx; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE INDEX announcements_school_id_published_at_idx ON school_erp.announcements USING btree (school_id, published_at);


--
-- Name: audit_logs_school_id_created_at_idx; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE INDEX audit_logs_school_id_created_at_idx ON school_erp.audit_logs USING btree (school_id, created_at);


--
-- Name: campuses_one_main_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX campuses_one_main_key ON school_erp.campuses USING btree (school_id) WHERE is_main;


--
-- Name: campuses_school_id_campus_code_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX campuses_school_id_campus_code_key ON school_erp.campuses USING btree (school_id, campus_code);


--
-- Name: campuses_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX campuses_school_id_id_key ON school_erp.campuses USING btree (school_id, id);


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
-- Name: classes_school_no_campus_name_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX classes_school_no_campus_name_key ON school_erp.classes USING btree (school_id, name) WHERE (campus_id IS NULL);


--
-- Name: exam_results_school_id_exam_subject_id_student_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX exam_results_school_id_exam_subject_id_student_id_key ON school_erp.exam_results USING btree (school_id, exam_subject_id, student_id);


--
-- Name: exam_subjects_school_id_exam_id_section_id_subject_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX exam_subjects_school_id_exam_id_section_id_subject_id_key ON school_erp.exam_subjects USING btree (school_id, exam_id, section_id, subject_id);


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
-- Name: fee_payments_school_id_student_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX fee_payments_school_id_student_id_id_key ON school_erp.fee_payments USING btree (school_id, student_id, id);


--
-- Name: fee_structure_items_school_id_fee_structure_id_fee_head_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX fee_structure_items_school_id_fee_structure_id_fee_head_id_key ON school_erp.fee_structure_items USING btree (school_id, fee_structure_id, fee_head_id);


--
-- Name: fee_structures_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX fee_structures_school_id_id_key ON school_erp.fee_structures USING btree (school_id, id);


--
-- Name: holiday_calendar_school_id_academic_year_id_start_date_idx; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE INDEX holiday_calendar_school_id_academic_year_id_start_date_idx ON school_erp.holiday_calendar USING btree (school_id, academic_year_id, start_date);


--
-- Name: homework_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX homework_school_id_id_key ON school_erp.homework USING btree (school_id, id);


--
-- Name: homework_submissions_school_id_homework_id_student_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX homework_submissions_school_id_homework_id_student_id_key ON school_erp.homework_submissions USING btree (school_id, homework_id, student_id);


--
-- Name: leave_requests_school_id_staff_id_status_idx; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE INDEX leave_requests_school_id_staff_id_status_idx ON school_erp.leave_requests USING btree (school_id, staff_id, status);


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
-- Name: library_fines_school_id_loan_id_idx; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE INDEX library_fines_school_id_loan_id_idx ON school_erp.library_fines USING btree (school_id, loan_id);


--
-- Name: library_loans_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX library_loans_school_id_id_key ON school_erp.library_loans USING btree (school_id, id);


--
-- Name: library_loans_school_id_member_id_status_idx; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE INDEX library_loans_school_id_member_id_status_idx ON school_erp.library_loans USING btree (school_id, member_id, status);


--
-- Name: library_members_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX library_members_school_id_id_key ON school_erp.library_members USING btree (school_id, id);


--
-- Name: library_members_school_id_member_code_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX library_members_school_id_member_code_key ON school_erp.library_members USING btree (school_id, member_code);


--
-- Name: library_one_open_loan_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX library_one_open_loan_key ON school_erp.library_loans USING btree (school_id, copy_id) WHERE (returned_at IS NULL);


--
-- Name: library_publishers_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX library_publishers_school_id_id_key ON school_erp.library_publishers USING btree (school_id, id);


--
-- Name: library_publishers_school_id_name_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX library_publishers_school_id_name_key ON school_erp.library_publishers USING btree (school_id, name);


--
-- Name: library_reservations_school_id_book_id_status_idx; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE INDEX library_reservations_school_id_book_id_status_idx ON school_erp.library_reservations USING btree (school_id, book_id, status);


--
-- Name: notifications_school_id_user_id_read_at_idx; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE INDEX notifications_school_id_user_id_read_at_idx ON school_erp.notifications USING btree (school_id, user_id, read_at);


--
-- Name: one_current_academic_year_per_school; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX one_current_academic_year_per_school ON school_erp.academic_years USING btree (school_id) WHERE is_current;


--
-- Name: organization_memberships_organization_id_user_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX organization_memberships_organization_id_user_id_key ON school_erp.organization_memberships USING btree (organization_id, user_id);


--
-- Name: organization_memberships_school_id_user_id_idx; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE INDEX organization_memberships_school_id_user_id_idx ON school_erp.organization_memberships USING btree (school_id, user_id);


--
-- Name: organizations_organization_code_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX organizations_organization_code_key ON school_erp.organizations USING btree (organization_code);


--
-- Name: parents_guardians_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX parents_guardians_school_id_id_key ON school_erp.parents_guardians USING btree (school_id, id);


--
-- Name: parents_guardians_school_id_user_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX parents_guardians_school_id_user_id_key ON school_erp.parents_guardians USING btree (school_id, user_id);


--
-- Name: password_reset_tokens_school_id_user_id_expires_at_idx; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE INDEX password_reset_tokens_school_id_user_id_expires_at_idx ON school_erp.password_reset_tokens USING btree (school_id, user_id, expires_at);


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
-- Name: salary_structures_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX salary_structures_school_id_id_key ON school_erp.salary_structures USING btree (school_id, id);


--
-- Name: salary_structures_school_id_staff_id_effective_from_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX salary_structures_school_id_staff_id_effective_from_key ON school_erp.salary_structures USING btree (school_id, staff_id, effective_from);


--
-- Name: schools_organization_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX schools_organization_id_id_key ON school_erp.schools USING btree (organization_id, id);


--
-- Name: schools_school_code_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX schools_school_code_key ON school_erp.schools USING btree (school_code);


--
-- Name: sections_school_id_class_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX sections_school_id_class_id_id_key ON school_erp.sections USING btree (school_id, class_id, id);


--
-- Name: sections_school_id_class_id_name_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX sections_school_id_class_id_name_key ON school_erp.sections USING btree (school_id, class_id, name);


--
-- Name: sections_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX sections_school_id_id_key ON school_erp.sections USING btree (school_id, id);


--
-- Name: staff_attendance_school_id_staff_id_attendance_date_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX staff_attendance_school_id_staff_id_attendance_date_key ON school_erp.staff_attendance USING btree (school_id, staff_id, attendance_date);


--
-- Name: staff_school_id_employee_code_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX staff_school_id_employee_code_key ON school_erp.staff USING btree (school_id, employee_code);


--
-- Name: staff_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX staff_school_id_id_key ON school_erp.staff USING btree (school_id, id);


--
-- Name: staff_school_id_user_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX staff_school_id_user_id_key ON school_erp.staff USING btree (school_id, user_id);


--
-- Name: student_attendance_school_id_academic_year_id_attendan_1ab02993; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE INDEX student_attendance_school_id_academic_year_id_attendan_1ab02993 ON school_erp.student_attendance USING btree (school_id, academic_year_id, attendance_date);


--
-- Name: student_attendance_school_id_student_id_attendance_date_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX student_attendance_school_id_student_id_attendance_date_key ON school_erp.student_attendance USING btree (school_id, student_id, attendance_date);


--
-- Name: student_enrollments_school_id_academic_year_id_section_cba911c7; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX student_enrollments_school_id_academic_year_id_section_cba911c7 ON school_erp.student_enrollments USING btree (school_id, academic_year_id, section_id, roll_number);


--
-- Name: student_enrollments_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX student_enrollments_school_id_id_key ON school_erp.student_enrollments USING btree (school_id, id);


--
-- Name: student_enrollments_school_id_student_id_academic_year_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX student_enrollments_school_id_student_id_academic_year_id_key ON school_erp.student_enrollments USING btree (school_id, student_id, academic_year_id);


--
-- Name: student_invoices_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX student_invoices_school_id_id_key ON school_erp.student_invoices USING btree (school_id, id);


--
-- Name: student_invoices_school_id_invoice_no_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX student_invoices_school_id_invoice_no_key ON school_erp.student_invoices USING btree (school_id, invoice_no);


--
-- Name: student_invoices_school_id_student_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX student_invoices_school_id_student_id_id_key ON school_erp.student_invoices USING btree (school_id, student_id, id);


--
-- Name: student_invoices_school_id_student_id_status_idx; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE INDEX student_invoices_school_id_student_id_status_idx ON school_erp.student_invoices USING btree (school_id, student_id, status);


--
-- Name: students_school_id_admission_no_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX students_school_id_admission_no_key ON school_erp.students USING btree (school_id, admission_no);


--
-- Name: students_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX students_school_id_id_key ON school_erp.students USING btree (school_id, id);


--
-- Name: students_school_id_user_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX students_school_id_user_id_key ON school_erp.students USING btree (school_id, user_id);


--
-- Name: subjects_school_id_code_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX subjects_school_id_code_key ON school_erp.subjects USING btree (school_id, code);


--
-- Name: subjects_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX subjects_school_id_id_key ON school_erp.subjects USING btree (school_id, id);


--
-- Name: timetable_entries_schedule_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX timetable_entries_schedule_key ON school_erp.timetable_entries USING btree (school_id, academic_year_id, section_id, day_of_week, period_number);


--
-- Name: timetable_teacher_period_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX timetable_teacher_period_key ON school_erp.timetable_entries USING btree (school_id, academic_year_id, teacher_staff_id, day_of_week, period_number) WHERE (teacher_staff_id IS NOT NULL);


--
-- Name: user_roles_school_id_role_id_idx; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE INDEX user_roles_school_id_role_id_idx ON school_erp.user_roles USING btree (school_id, role_id);


--
-- Name: user_sessions_school_id_user_id_expires_at_idx; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE INDEX user_sessions_school_id_user_id_expires_at_idx ON school_erp.user_sessions USING btree (school_id, user_id, expires_at);


--
-- Name: user_sessions_token_hash_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX user_sessions_token_hash_key ON school_erp.user_sessions USING btree (token_hash);


--
-- Name: users_email_ci_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX users_email_ci_key ON school_erp.users USING btree (school_id, lower((email)::text)) WHERE (email IS NOT NULL);


--
-- Name: users_school_id_email_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX users_school_id_email_key ON school_erp.users USING btree (school_id, email);


--
-- Name: users_school_id_id_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX users_school_id_id_key ON school_erp.users USING btree (school_id, id);


--
-- Name: users_school_id_username_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX users_school_id_username_key ON school_erp.users USING btree (school_id, username);


--
-- Name: users_username_ci_key; Type: INDEX; Schema: school_erp; Owner: -
--

CREATE UNIQUE INDEX users_username_ci_key ON school_erp.users USING btree (school_id, lower((username)::text));


--
-- Name: schools schools_touch_updated_at; Type: TRIGGER; Schema: school_erp; Owner: -
--

CREATE TRIGGER schools_touch_updated_at BEFORE UPDATE ON school_erp.schools FOR EACH ROW EXECUTE FUNCTION school_erp.touch_updated_at();


--
-- Name: staff staff_touch_updated_at; Type: TRIGGER; Schema: school_erp; Owner: -
--

CREATE TRIGGER staff_touch_updated_at BEFORE UPDATE ON school_erp.staff FOR EACH ROW EXECUTE FUNCTION school_erp.touch_updated_at();


--
-- Name: students students_touch_updated_at; Type: TRIGGER; Schema: school_erp; Owner: -
--

CREATE TRIGGER students_touch_updated_at BEFORE UPDATE ON school_erp.students FOR EACH ROW EXECUTE FUNCTION school_erp.touch_updated_at();


--
-- Name: users users_touch_updated_at; Type: TRIGGER; Schema: school_erp; Owner: -
--

CREATE TRIGGER users_touch_updated_at BEFORE UPDATE ON school_erp.users FOR EACH ROW EXECUTE FUNCTION school_erp.touch_updated_at();


--
-- Name: academic_years academic_years_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.academic_years
    ADD CONSTRAINT academic_years_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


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
-- Name: announcements announcements_school_id_created_by_user_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.announcements
    ADD CONSTRAINT announcements_school_id_created_by_user_id_fkey FOREIGN KEY (school_id, created_by_user_id) REFERENCES school_erp.users(school_id, id);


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
    ADD CONSTRAINT fee_discounts_school_id_invoice_id_fkey FOREIGN KEY (school_id, student_id, invoice_id) REFERENCES school_erp.student_invoices(school_id, student_id, id);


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
-- Name: holiday_calendar holiday_calendar_school_id_academic_year_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.holiday_calendar
    ADD CONSTRAINT holiday_calendar_school_id_academic_year_id_fkey FOREIGN KEY (school_id, academic_year_id) REFERENCES school_erp.academic_years(school_id, id);


--
-- Name: holiday_calendar holiday_calendar_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.holiday_calendar
    ADD CONSTRAINT holiday_calendar_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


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
-- Name: leave_requests leave_requests_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.leave_requests
    ADD CONSTRAINT leave_requests_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: leave_requests leave_requests_school_id_staff_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.leave_requests
    ADD CONSTRAINT leave_requests_school_id_staff_id_fkey FOREIGN KEY (school_id, staff_id) REFERENCES school_erp.staff(school_id, id);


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
-- Name: library_fines library_fines_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_fines
    ADD CONSTRAINT library_fines_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: library_fines library_fines_school_id_loan_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_fines
    ADD CONSTRAINT library_fines_school_id_loan_id_fkey FOREIGN KEY (school_id, loan_id) REFERENCES school_erp.library_loans(school_id, id);


--
-- Name: library_loans library_loans_school_id_copy_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_loans
    ADD CONSTRAINT library_loans_school_id_copy_id_fkey FOREIGN KEY (school_id, copy_id) REFERENCES school_erp.library_book_copies(school_id, id);


--
-- Name: library_loans library_loans_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_loans
    ADD CONSTRAINT library_loans_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: library_loans library_loans_school_id_member_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_loans
    ADD CONSTRAINT library_loans_school_id_member_id_fkey FOREIGN KEY (school_id, member_id) REFERENCES school_erp.library_members(school_id, id);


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
-- Name: library_reservations library_reservations_school_id_book_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_reservations
    ADD CONSTRAINT library_reservations_school_id_book_id_fkey FOREIGN KEY (school_id, book_id) REFERENCES school_erp.library_books(school_id, id);


--
-- Name: library_reservations library_reservations_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_reservations
    ADD CONSTRAINT library_reservations_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: library_reservations library_reservations_school_id_member_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.library_reservations
    ADD CONSTRAINT library_reservations_school_id_member_id_fkey FOREIGN KEY (school_id, member_id) REFERENCES school_erp.library_members(school_id, id);


--
-- Name: notifications notifications_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.notifications
    ADD CONSTRAINT notifications_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: notifications notifications_school_id_user_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.notifications
    ADD CONSTRAINT notifications_school_id_user_id_fkey FOREIGN KEY (school_id, user_id) REFERENCES school_erp.users(school_id, id) ON DELETE CASCADE;


--
-- Name: organization_memberships organization_memberships_home_org_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.organization_memberships
    ADD CONSTRAINT organization_memberships_home_org_fkey FOREIGN KEY (organization_id, school_id) REFERENCES school_erp.schools(organization_id, id) ON DELETE CASCADE;


--
-- Name: organization_memberships organization_memberships_organization_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.organization_memberships
    ADD CONSTRAINT organization_memberships_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES school_erp.organizations(id);


--
-- Name: organization_memberships organization_memberships_school_id_user_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.organization_memberships
    ADD CONSTRAINT organization_memberships_school_id_user_id_fkey FOREIGN KEY (school_id, user_id) REFERENCES school_erp.users(school_id, id) ON DELETE CASCADE;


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
    ADD CONSTRAINT payment_allocations_school_id_invoice_id_fkey FOREIGN KEY (school_id, student_id, invoice_id) REFERENCES school_erp.student_invoices(school_id, student_id, id);


--
-- Name: payment_allocations payment_allocations_school_id_payment_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.payment_allocations
    ADD CONSTRAINT payment_allocations_school_id_payment_id_fkey FOREIGN KEY (school_id, student_id, payment_id) REFERENCES school_erp.fee_payments(school_id, student_id, id) ON DELETE CASCADE;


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
    ADD CONSTRAINT salary_payments_school_id_payroll_item_id_fkey FOREIGN KEY (school_id, payroll_item_id) REFERENCES school_erp.payroll_items(school_id, id);


--
-- Name: salary_structures salary_structures_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.salary_structures
    ADD CONSTRAINT salary_structures_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: salary_structures salary_structures_school_id_staff_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.salary_structures
    ADD CONSTRAINT salary_structures_school_id_staff_id_fkey FOREIGN KEY (school_id, staff_id) REFERENCES school_erp.staff(school_id, id);


--
-- Name: schools schools_organization_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.schools
    ADD CONSTRAINT schools_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES school_erp.organizations(id);


--
-- Name: sections sections_school_id_class_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.sections
    ADD CONSTRAINT sections_school_id_class_id_fkey FOREIGN KEY (school_id, class_id) REFERENCES school_erp.classes(school_id, id) ON DELETE CASCADE;


--
-- Name: sections sections_school_id_class_teacher_staff_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.sections
    ADD CONSTRAINT sections_school_id_class_teacher_staff_id_fkey FOREIGN KEY (school_id, class_teacher_staff_id) REFERENCES school_erp.staff(school_id, id);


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
-- Name: staff_attendance staff_attendance_school_id_marked_by_user_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.staff_attendance
    ADD CONSTRAINT staff_attendance_school_id_marked_by_user_id_fkey FOREIGN KEY (school_id, marked_by_user_id) REFERENCES school_erp.users(school_id, id);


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
-- Name: staff staff_school_id_user_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.staff
    ADD CONSTRAINT staff_school_id_user_id_fkey FOREIGN KEY (school_id, user_id) REFERENCES school_erp.users(school_id, id);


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
-- Name: student_attendance student_attendance_school_id_marked_by_user_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.student_attendance
    ADD CONSTRAINT student_attendance_school_id_marked_by_user_id_fkey FOREIGN KEY (school_id, marked_by_user_id) REFERENCES school_erp.users(school_id, id);


--
-- Name: student_attendance student_attendance_school_id_student_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.student_attendance
    ADD CONSTRAINT student_attendance_school_id_student_id_fkey FOREIGN KEY (school_id, student_id) REFERENCES school_erp.students(school_id, id);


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
    ADD CONSTRAINT student_enrollments_school_id_section_id_fkey FOREIGN KEY (school_id, class_id, section_id) REFERENCES school_erp.sections(school_id, class_id, id);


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
-- Name: students students_school_id_user_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.students
    ADD CONSTRAINT students_school_id_user_id_fkey FOREIGN KEY (school_id, user_id) REFERENCES school_erp.users(school_id, id);


--
-- Name: subjects subjects_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.subjects
    ADD CONSTRAINT subjects_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: teacher_profiles teacher_profiles_class_teacher_section_fk; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.teacher_profiles
    ADD CONSTRAINT teacher_profiles_class_teacher_section_fk FOREIGN KEY (school_id, class_teacher_section_id) REFERENCES school_erp.sections(school_id, id);


--
-- Name: teacher_profiles teacher_profiles_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.teacher_profiles
    ADD CONSTRAINT teacher_profiles_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: teacher_profiles teacher_profiles_school_id_staff_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.teacher_profiles
    ADD CONSTRAINT teacher_profiles_school_id_staff_id_fkey FOREIGN KEY (school_id, staff_id) REFERENCES school_erp.staff(school_id, id) ON DELETE CASCADE;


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
    ADD CONSTRAINT timetable_entries_school_id_section_id_fkey FOREIGN KEY (school_id, section_id) REFERENCES school_erp.sections(school_id, id);


--
-- Name: timetable_entries timetable_entries_school_id_subject_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.timetable_entries
    ADD CONSTRAINT timetable_entries_school_id_subject_id_fkey FOREIGN KEY (school_id, subject_id) REFERENCES school_erp.subjects(school_id, id);


--
-- Name: timetable_entries timetable_entries_school_id_teacher_staff_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.timetable_entries
    ADD CONSTRAINT timetable_entries_school_id_teacher_staff_id_fkey FOREIGN KEY (school_id, teacher_staff_id) REFERENCES school_erp.staff(school_id, id);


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
-- Name: user_sessions user_sessions_school_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.user_sessions
    ADD CONSTRAINT user_sessions_school_id_fkey FOREIGN KEY (school_id) REFERENCES school_erp.schools(id) ON DELETE CASCADE;


--
-- Name: user_sessions user_sessions_school_id_user_id_fkey; Type: FK CONSTRAINT; Schema: school_erp; Owner: -
--

ALTER TABLE ONLY school_erp.user_sessions
    ADD CONSTRAINT user_sessions_school_id_user_id_fkey FOREIGN KEY (school_id, user_id) REFERENCES school_erp.users(school_id, id) ON DELETE CASCADE;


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

\unrestrict 9yiDxOG7wby1ZgIZuRAdDfmcjnoYzmp6fBadwWJ6ItadvrqBrYoUyhVqpZaLZCP

