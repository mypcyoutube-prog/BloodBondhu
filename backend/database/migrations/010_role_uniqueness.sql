-- 010_role_uniqueness.sql
-- Race-condition guards (Part 4):
--   1. a user can hold only ONE active role at a time
--   2. a district can have only ONE active district_leader
-- MySQL has no partial unique index. A stored generated column may NOT
-- reference a foreign-key column (user_id), so the flags are derived from
-- `status`/`role` only; the FK column is part of the UNIQUE key itself.
-- UNIQUE keys ignore rows where any column is NULL, which gives the
-- "only enforce when active" behaviour.

ALTER TABLE role_assignments
  ADD COLUMN active_flag CHAR(1)
    GENERATED ALWAYS AS (CASE WHEN status = 'active' THEN 'Y' END) STORED,
  ADD UNIQUE KEY uq_one_active_role_per_user (user_id, active_flag),
  ADD COLUMN leader_flag CHAR(1)
    GENERATED ALWAYS AS (CASE WHEN status = 'active' AND role = 'district_leader' THEN 'Y' END) STORED,
  ADD UNIQUE KEY uq_one_leader_per_district (scope_type, scope_id, leader_flag);
