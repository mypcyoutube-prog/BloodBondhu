-- queries.sql
-- Reference SQL for the core features. All values are placeholders (:name style);
-- the API always binds them as parameterized mysql2 `?` placeholders.

-- ---------------------------------------------------------------------------
-- 1. Donor search
--    Filters: blood group (required), district (required), optional upazila,
--    optional union, sadar toggle, available + eligible (>= 90 days since last
--    donation), verified donors first, paginated.
--    Uses composite index idx_donor_search (blood_group, district_id,
--    upazila_id, union_id, is_available) for the main equality columns.
-- ---------------------------------------------------------------------------
SELECT
  u.id,
  u.name,
  u.blood_group,
  u.upazila_id,
  u.union_id,
  u.is_verified,
  u.last_donation_date,
  u.last_active_at
FROM users u
WHERE u.deleted_at IS NULL
  AND u.status = 'active'
  AND u.consent_donor_listing = 1
  AND u.is_available = 1
  AND u.blood_group = ?                        -- :blood_group
  AND u.district_id = ?                        -- :district_id
  AND (? IS NULL OR u.upazila_id = ?)          -- :upazila_id
  AND (? IS NULL OR u.union_id = ?)            -- :union_id
  AND (
        ? = 0                                  -- :sadar_district_only (0/1)
        OR u.upazila_id IN (
          SELECT id FROM upazilas
          WHERE district_id = ? AND is_district_sadar = 1
        )
      )
  AND (
        ? = 0                                  -- :sadar_upazila_only (0/1)
        OR u.union_id IN (
          SELECT id FROM unions
          WHERE upazila_id = ? AND is_pourashava = 1
        )
      )
  AND (u.last_donation_date IS NULL
       OR u.last_donation_date <= DATE_SUB(CURDATE(), INTERVAL 90 DAY))
ORDER BY
  u.union_id <=> ?,          -- exact union matches first (when provided)
  u.upazila_id <=> ?,        -- then exact upazila matches
  u.is_verified DESC,
  u.last_active_at DESC
LIMIT ? OFFSET ?;              -- :limit, :offset

-- ---------------------------------------------------------------------------
-- 2. Auto-widening search fallback (union -> upazila -> district)
--    Strategy (implemented in the API, not one giant query):
--    Step A: run query 1 with union_id set. If COUNT >= MIN_RESULTS (5), done
--            (searched_level = 'union').
--    Step B: otherwise re-run WITHOUT union_id (upazila scope). If >= 5,
--            done (searched_level = 'upazila', widened = true).
--    Step C: otherwise re-run WITHOUT union_id and upazila_id (district scope).
--            searched_level = 'district', widened = true.
--    The count probe uses the same WHERE clause:
-- ---------------------------------------------------------------------------
SELECT COUNT(*) AS total
FROM users u
WHERE u.deleted_at IS NULL
  AND u.status = 'active'
  AND u.consent_donor_listing = 1
  AND u.is_available = 1
  AND u.blood_group = ?
  AND u.district_id = ?
  AND (? IS NULL OR u.upazila_id = ?)
  AND (? IS NULL OR u.union_id = ?)
  AND (u.last_donation_date IS NULL
       OR u.last_donation_date <= DATE_SUB(CURDATE(), INTERVAL 90 DAY));

-- ---------------------------------------------------------------------------
-- 3. Requests visible to a moderator, given (scope_type, scope_id).
--    Moderators never see items deleted (soft) — they see hidden and
--    delete_requested items inside their scope; the public feed does not.
-- ---------------------------------------------------------------------------
SELECT br.*
FROM blood_requests br
WHERE br.deleted_at IS NULL
  AND (
        :scope_type = 'country'
        OR (:scope_type = 'district' AND br.district_id = :scope_id)
        OR (:scope_type = 'upazila'  AND br.upazila_id  = :scope_id)
        OR (:scope_type = 'union'    AND br.union_id    = :scope_id)
      )
  AND (:status IS NULL OR br.status = :status)
ORDER BY br.created_at DESC
LIMIT :limit OFFSET :offset;

-- ---------------------------------------------------------------------------
-- 4. Pending role approvals for super_admin (appointment inbox).
-- ---------------------------------------------------------------------------
SELECT
  ra.id,
  ra.role,
  ra.scope_type,
  ra.scope_id,
  ra.created_at,
  candidate.id   AS candidate_id,
  candidate.name AS candidate_name,
  candidate.phone AS candidate_phone,
  proposer.id    AS proposer_id,
  proposer.name  AS proposer_name,
  d.name_bn  AS district_bn,  d.name_en  AS district_en,
  up.name_bn AS upazila_bn,   up.name_en AS upazila_en,
  un.name_bn AS union_bn,     un.name_en AS union_en
FROM role_assignments ra
JOIN users candidate ON candidate.id = ra.user_id
LEFT JOIN users proposer ON proposer.id = ra.proposed_by
LEFT JOIN districts d  ON ra.scope_type = 'district' AND d.id  = ra.scope_id
LEFT JOIN upazilas up  ON ra.scope_type = 'upazila'  AND up.id = ra.scope_id
LEFT JOIN unions un    ON ra.scope_type = 'union'    AND un.id = ra.scope_id
WHERE ra.status = 'pending'
ORDER BY ra.created_at ASC
LIMIT :limit OFFSET :offset;

-- ---------------------------------------------------------------------------
-- 5. Counts per district: donors, open requests, fulfilled requests.
-- ---------------------------------------------------------------------------
SELECT
  d.id,
  d.name_bn,
  d.name_en,
  (SELECT COUNT(*) FROM users u
    WHERE u.district_id = d.id AND u.status = 'active'
      AND u.deleted_at IS NULL)                              AS donors,
  (SELECT COUNT(*) FROM blood_requests br
    WHERE br.district_id = d.id AND br.status = 'active'
      AND br.deleted_at IS NULL)                             AS open_requests,
  (SELECT COUNT(*) FROM blood_requests br
    WHERE br.district_id = d.id AND br.status = 'fulfilled') AS fulfilled_requests
FROM districts d
ORDER BY d.name_en;

-- ---------------------------------------------------------------------------
-- 6. Blood-group shortage report per upazila:
--    available eligible donors per group vs open active requests per group.
--    shortage = open requests that exceed donor supply (deficit shown).
-- ---------------------------------------------------------------------------
SELECT
  up.id   AS upazila_id,
  up.name_bn AS upazila_bn,
  up.name_en AS upazila_en,
  g.blood_group,
  COALESCE(donors.donor_count, 0) AS available_eligible_donors,
  COALESCE(reqs.open_requests, 0) AS open_requests,
  GREATEST(COALESCE(reqs.open_requests, 0) - COALESCE(donors.donor_count, 0), 0)
    AS shortage
FROM upazilas up
CROSS JOIN (
  SELECT ENUM('A+','A-','B+','B-','AB+','AB-','O+','O-') AS blood_group
  UNION SELECT 'A-' UNION SELECT 'B+' UNION SELECT 'B-'
  UNION SELECT 'AB+' UNION SELECT 'AB-' UNION SELECT 'O+' UNION SELECT 'O-'
) g
LEFT JOIN (
  SELECT u.upazila_id, u.blood_group, COUNT(*) AS donor_count
  FROM users u
  WHERE u.status = 'active' AND u.deleted_at IS NULL
    AND u.is_available = 1 AND u.consent_donor_listing = 1
    AND (u.last_donation_date IS NULL
         OR u.last_donation_date <= DATE_SUB(CURDATE(), INTERVAL 90 DAY))
  GROUP BY u.upazila_id, u.blood_group
) donors ON donors.upazila_id = up.id AND donors.blood_group = g.blood_group
LEFT JOIN (
  SELECT br.upazila_id, br.blood_group, COUNT(*) AS open_requests
  FROM blood_requests br
  WHERE br.status = 'active' AND br.deleted_at IS NULL
  GROUP BY br.upazila_id, br.blood_group
) reqs ON reqs.upazila_id = up.id AND reqs.blood_group = g.blood_group
HAVING shortage > 0
ORDER BY shortage DESC, up.name_en;
