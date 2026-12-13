-- 010_role_uniqueness.sql
-- Race-condition guards (Part 4):
--   1. a user can hold only ONE active role at a time
--   2. a district can have only ONE active district_leader
-- MySQL has no partial unique index, so we use generated columns that are
-- NULL unless the row is active (and, for the leader rule, the right role).

ALTER TABLE role_assignments
  ADD COLUMN one_active_role_per_user CHAR(40)
    GENERATED ALWAYS AS (CASE WHEN status = 'active' THEN CONCAT('u:', user_id) END) STORED,
  ADD UNIQUE KEY uq_one_active_role_per_user (one_active_role_per_user),
  ADD COLUMN one_leader_per_district CHAR(80)
    GENERATED ALWAYS AS (CASE WHEN status = 'active' AND role = 'district_leader' THEN CONCAT('d:', scope_id) END) STORED,
  ADD UNIQUE KEY uq_one_leader_per_district (one_leader_per_district);
