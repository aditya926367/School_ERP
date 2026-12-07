CREATE SEQUENCE school_erp.school_code_seq
    START WITH 1
    INCREMENT BY 1
    NO CYCLE;

SELECT setval(
    'school_erp.school_code_seq',
    COALESCE(
        MAX(
            SUBSTRING(school_code FROM 3)::integer
        ),
        0
    ) + 1,
    false
)
FROM school_erp.schools
WHERE school_code ~* '^SC[0-9]{3}$';