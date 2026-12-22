-- Only for a database made before 22 December 2026. A new one gets all of this from schema.sql and seed.sql.
-- Import once in phpMyAdmin, with the database chosen on the left.
SET NAMES utf8mb4;

ALTER TABLE episodes ADD pushed TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'The phones got their notification' AFTER announced;
UPDATE episodes SET pushed = 1 WHERE published = 1 AND published_at <= NOW();
ALTER TABLE events
  ADD pushed   TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'The phones got their notification' AFTER announced,
  ADD reminded TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'Who is coming got the reminder' AFTER pushed;
ALTER TABLE admins
  MODIFY password_hash VARCHAR(255) NOT NULL COMMENT 'Empty: invited, has not chosen one yet',
  ADD invite_hash  CHAR(64) CHARACTER SET ascii NULL UNIQUE COMMENT 'Of the link to choose a password',
  ADD invite_until DATETIME NULL;
ALTER TABLE words MODIFY kind ENUM('text', 'photo', 'switch', 'color', 'order') NOT NULL;

-- Phones and computers that said yes to notifications
CREATE TABLE devices (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  endpoint      VARCHAR(1000) CHARACTER SET ascii NOT NULL,
  endpoint_hash CHAR(64)      CHARACTER SET ascii NOT NULL UNIQUE,
  p256dh        VARCHAR(100)  CHARACTER SET ascii NOT NULL,
  auth          VARCHAR(50)   CHARACTER SET ascii NOT NULL,
  news          TINYINT(1)    NOT NULL DEFAULT 0 COMMENT 'New episodes and events',
  admin_id      INT UNSIGNED  NULL COMMENT 'Someone on the team: messages and answers',
  CONSTRAINT device_admin FOREIGN KEY (admin_id) REFERENCES admins (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Notifications to send. Each is gone once every phone has had it.
CREATE TABLE pushes (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  audience    ENUM('news', 'team') NOT NULL,
  title       VARCHAR(150) NOT NULL,
  body        VARCHAR(300) NOT NULL,
  link        VARCHAR(500) NOT NULL,
  last_device INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Up to here they had it',
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO words (name, page, label, kind, value) VALUES
  ('feature.push', 'Features', 'Notifications on phones and computers', 'switch', 'on'),
  ('send.reminders', 'Features', 'Remind people the day before an event they come to', 'switch', 'on'),
  ('feature.banner', 'Features', 'Message at the top of every page', 'switch', 'off'),
  ('home.order', 'Features', 'The order of the home page', 'order', 'listen,episodes,platforms,about,programmes,testimonies,invite,more,waitlist,events,verse,contact'),
  ('look.main', 'Colours', 'Main colour: buttons and highlights', 'color', '#f4b613'),
  ('look.dark', 'Colours', 'Dark colour: the top bar, the player, and words on the main colour', 'color', '#0c1424'),
  ('banner.text', 'Message at the top', 'What it says', 'text', 'We are live tonight at 8. Come and listen with us.'),
  ('banner.link', 'Message at the top', 'Where it leads: a page here such as events/, or a full link. You can leave it empty', 'text', '');
