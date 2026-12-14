-- 017_full_locations.sql
-- Replaces the 5-district sample location data with the full national dataset
-- (64 districts, 494 upazilas, 4,540 unions) which uses a different id scheme.
-- The seed (database/seeds/locations.js) re-inserts the full dataset right after
-- this migration runs (seed.js runs migrations before seeding).
-- Existing dev rows referencing the old sample ids are moved to Rajshahi
-- (district 15, Paba upazila 134) -- the pilot district.

SET FOREIGN_KEY_CHECKS = 0;

DELETE FROM unions;
DELETE FROM upazilas;
DELETE FROM districts;

UPDATE users SET district_id = 15, upazila_id = 134, union_id = NULL;
UPDATE blood_requests SET district_id = 15, upazila_id = 134, union_id = NULL;
UPDATE hospitals SET district_id = 15, upazila_id = 134, union_id = NULL;
UPDATE events SET district_id = 15, upazila_id = 134;

SET FOREIGN_KEY_CHECKS = 1;
