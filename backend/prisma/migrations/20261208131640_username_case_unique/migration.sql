CREATE UNIQUE INDEX users_school_id_username_lower_idx
ON school_erp.users (school_id, LOWER(username));
