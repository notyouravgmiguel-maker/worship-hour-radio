-- Only for a database made before 23 December 2026. A new one gets all of this from schema.sql and seed.sql.
-- Import once in phpMyAdmin, with the database chosen on the left, before the new site goes live.
SET NAMES utf8mb4;

-- What listeners say about an episode
CREATE TABLE IF NOT EXISTS comments (
  id         INT UNSIGNED  NOT NULL AUTO_INCREMENT PRIMARY KEY,
  episode_id INT UNSIGNED  NOT NULL,
  name       VARCHAR(60)   NOT NULL,
  text       VARCHAR(1000) NOT NULL,
  created_at DATETIME      NOT NULL,
  approved   TINYINT(1)    NOT NULL DEFAULT 0 COMMENT 'Shows on the site only after the team says yes',
  CONSTRAINT comment_episode FOREIGN KEY (episode_id) REFERENCES episodes (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO words (name, page, label, kind, value) VALUES
  ('feature.comments', 'Features', 'Comments under episodes', 'switch', 'on');
