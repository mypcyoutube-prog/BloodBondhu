-- 003_roles.sql
-- Hierarchical moderation: super_admin > district_leader > district_assistant
-- > upazila_mod > union_mod. One row per (user, role, scope). History preserved:
-- pending -> active -> removed. Nothing is ever hard-deleted here.

CREATE TABLE role_assignments (
  id                BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id           BIGINT UNSIGNED NOT NULL,
  role              ENUM('super_admin','district_leader','district_assistant','upazila_mod','union_mod') NOT NULL,
  scope_type        ENUM('country','district','upazila','union') NOT NULL,
  scope_id          INT UNSIGNED NULL,
  status            ENUM('pending','active','rejected','removed') NOT NULL DEFAULT 'pending',
  proposed_by       BIGINT UNSIGNED NULL,
  approved_by       BIGINT UNSIGNED NULL,
  removal_requested TINYINT(1) NOT NULL DEFAULT 0,
  reason            VARCHAR(500) NULL,
  review_reason     VARCHAR(500) NULL,
  reviewed_at       DATETIME NULL,
  created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_assignments_user_status (user_id, status),
  KEY idx_assignments_scope_status (scope_type, scope_id, status),
  KEY idx_assignments_role_status (role, status),
  KEY idx_assignments_proposed_by (proposed_by, status),
  CONSTRAINT fk_assignments_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_assignments_proposer
    FOREIGN KEY (proposed_by) REFERENCES users (id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_assignments_approver
    FOREIGN KEY (approved_by) REFERENCES users (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Business rules enforced by application logic + transactions (Part 4):
--   1. one ACTIVE role per user (v1)
--   2. one ACTIVE district_leader per district
--   3. max 3 active district_assistant per district (config)
--   4. max 2 active union_mod per union, max 3 active upazila_mod per upazila (config)
--   5. appointments by non-super_admin start as status='pending'
-- Part 4 adds a generated-column unique index for the one-leader-per-district race guard.
