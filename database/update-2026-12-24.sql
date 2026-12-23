-- Only for a database made before 24 December 2026. A new one gets all of this from schema.sql and seed.sql.
-- Import once in phpMyAdmin, with the database chosen on the left, before the new site goes live.
SET NAMES utf8mb4;

-- The station can answer a comment
ALTER TABLE comments ADD COLUMN reply VARCHAR(1000) NOT NULL DEFAULT '' COMMENT 'What the station answers, shown under it';

-- Who runs the station, on the About page. Only when nobody is there yet
UPDATE site SET people = '[{"name": "Abimbola Adeleye", "role": "Owner and host", "photo": "photos/host.webp"}]' WHERE people IS NULL OR people = '' OR people = '[]';
