-- Worship Hour Radio tables. Works on MySQL 5.7+ and MariaDB 10.3+.
-- Import into an empty database, then import seed.sql.
SET NAMES utf8mb4;

CREATE TABLE programmes (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name       VARCHAR(100) NOT NULL UNIQUE,
  line       VARCHAR(255) NOT NULL DEFAULT '' COMMENT 'One sentence about it',
  cover      VARCHAR(500) NOT NULL COMMENT 'A name in covers/ without .webp or .jpg, or the address of an uploaded picture',
  photo      VARCHAR(500) NOT NULL DEFAULT '' COMMENT 'With a photo it shows in the row on the home page, without one under There is more to hear',
  need       VARCHAR(100) NOT NULL DEFAULT '' COMMENT 'e.g. I need prayer. Puts it under What do you need to hear today, once it has an episode',
  active     TINYINT(1)   NOT NULL DEFAULT 1 COMMENT '0 hides it and all its episodes',
  sort_order INT          NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE episodes (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  programme_id INT UNSIGNED NOT NULL,
  slug         VARCHAR(100) NOT NULL UNIQUE COMMENT 'Its address: /episodes/slug/',
  title        VARCHAR(200) NOT NULL,
  notes        TEXT         NOT NULL COMMENT 'A blank line starts a new paragraph',
  transcript   MEDIUMTEXT   NULL,
  cover        VARCHAR(500) NOT NULL DEFAULT '' COMMENT 'Empty: the programme''s cover',
  audio        VARCHAR(500) NOT NULL,
  bytes        BIGINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Size of the audio file. The podcast feed needs it',
  seconds      INT UNSIGNED NOT NULL,
  links        JSON         NULL COMMENT 'Its page on a platform, e.g. {"spotify": "https://..."}',
  published    TINYINT(1)   NOT NULL DEFAULT 0,
  published_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Nigerian time. In the future, it waits until then',
  announced    TINYINT(1)   NOT NULL DEFAULT 0 COMMENT 'The waitlist got its email. Set to 1 before publishing to send none',
  pushed       TINYINT(1)   NOT NULL DEFAULT 0 COMMENT 'The phones got their notification',
  KEY latest (published, published_at),
  CONSTRAINT episode_programme FOREIGN KEY (programme_id) REFERENCES programmes (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE events (
  id    INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name  VARCHAR(150) NOT NULL,
  date  DATE         NOT NULL,
  text  VARCHAR(500) NOT NULL,
  verse VARCHAR(100) NOT NULL DEFAULT '',
  place VARCHAR(200) NOT NULL DEFAULT '',
  link  VARCHAR(500) NOT NULL DEFAULT '',
  signup    TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'People can say on the site that they come',
  announced TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'The waitlist got its email. Only events with signup send one',
  pushed    TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'The phones got their notification',
  reminded  TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'Who is coming got the reminder',
  KEY soonest (date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Who comes to an event, and who cannot. Private: only the admin may read it.
CREATE TABLE guests (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  event_id   INT UNSIGNED NOT NULL,
  name       VARCHAR(100) NOT NULL,
  email      VARCHAR(190) NOT NULL,
  phone      VARCHAR(40)  NOT NULL DEFAULT '',
  people     TINYINT UNSIGNED NOT NULL DEFAULT 1 COMMENT 'How many come, with the one who signed up',
  coming     TINYINT(1)   NOT NULL,
  token      CHAR(32)     CHARACTER SET ascii NOT NULL UNIQUE COMMENT 'In the link to change the answer',
  signed_at  DATETIME     NOT NULL,
  emailed_at DATETIME     NOT NULL,
  told       TINYINT(1)   NOT NULL DEFAULT 0 COMMENT 'The team got an email about it',
  UNIQUE KEY once (event_id, email),
  CONSTRAINT guest_event FOREIGN KEY (event_id) REFERENCES events (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE bible_plan (
  id         SMALLINT UNSIGNED NOT NULL PRIMARY KEY COMMENT 'Day 1 to 365',
  reading    VARCHAR(200) NOT NULL,
  episode_id INT UNSIGNED NULL,
  CONSTRAINT plan_episode FOREIGN KEY (episode_id) REFERENCES episodes (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- What people send with the forms. Private: only the admin may read it.
CREATE TABLE messages (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  form        ENUM('testimony', 'prayer', 'journey') NOT NULL,
  received_at DATETIME     NOT NULL,
  name        VARCHAR(800) NOT NULL DEFAULT '',
  town        VARCHAR(800) NOT NULL DEFAULT '',
  contact     VARCHAR(800) NOT NULL DEFAULT '',
  song        VARCHAR(800) NOT NULL DEFAULT '',
  link        VARCHAR(800) NOT NULL DEFAULT '',
  on_air      VARCHAR(800) NOT NULL DEFAULT '' COMMENT 'May we share it on air?',
  on_site     VARCHAR(800) NOT NULL DEFAULT '' COMMENT 'May we put it on the website?',
  message     TEXT         NOT NULL,
  handled     TINYINT(1)   NOT NULL DEFAULT 0,
  told        TINYINT(1)   NOT NULL DEFAULT 0 COMMENT 'The team got an email about it',
  KEY inbox (handled, received_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- What listeners say about an episode
CREATE TABLE comments (
  id         INT UNSIGNED  NOT NULL AUTO_INCREMENT PRIMARY KEY,
  episode_id INT UNSIGNED  NOT NULL,
  name       VARCHAR(60)   NOT NULL,
  text       VARCHAR(1000) NOT NULL,
  created_at DATETIME      NOT NULL,
  approved   TINYINT(1)    NOT NULL DEFAULT 0 COMMENT 'Shows on the site only after the team says yes',
  reply      VARCHAR(1000) NOT NULL DEFAULT '' COMMENT 'What the station answers, shown under it',
  CONSTRAINT comment_episode FOREIGN KEY (episode_id) REFERENCES episodes (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Real people only
CREATE TABLE testimonies (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name       VARCHAR(100) NOT NULL,
  source     VARCHAR(100) NOT NULL DEFAULT '' COMMENT 'Their town',
  text       VARCHAR(600) NOT NULL,
  agreed     TINYINT(1)   NOT NULL DEFAULT 0 COMMENT 'They said yes to this on the website. Hidden without it',
  sort_order INT          NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Permission from ministers to use their songs
CREATE TABLE releases (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  minister   VARCHAR(150) NOT NULL,
  song       VARCHAR(200) NOT NULL,
  contact    VARCHAR(200) NOT NULL DEFAULT '',
  signed_on  DATE         NULL,
  form_note  VARCHAR(500) NOT NULL DEFAULT '' COMMENT 'Where the signed form is kept. Not a public link',
  worldwide  TINYINT(1)   NOT NULL DEFAULT 0 COMMENT 'May go out in every country and on every platform',
  sync       TINYINT(1)   NOT NULL DEFAULT 0 COMMENT 'May be used under video',
  episode_id INT UNSIGNED NULL,
  CONSTRAINT release_episode FOREIGN KEY (episode_id) REFERENCES episodes (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Music to play in the breaks of an episode. Only what we may use.
CREATE TABLE tracks (
  id      INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name    VARCHAR(150) NOT NULL,
  audio   VARCHAR(500) NOT NULL,
  bytes   BIGINT UNSIGNED NOT NULL DEFAULT 0,
  seconds INT UNSIGNED NOT NULL,
  licence VARCHAR(500) NOT NULL COMMENT 'Where it is from and why we may use it'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- One row: links and words that belong to the whole site. Whatever is empty stays hidden.
CREATE TABLE site (
  id               TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  spotify          VARCHAR(500) NOT NULL DEFAULT '',
  applepodcasts    VARCHAR(500) NOT NULL DEFAULT '',
  amazonmusic      VARCHAR(500) NOT NULL DEFAULT '',
  youtube          VARCHAR(500) NOT NULL DEFAULT '',
  whatsapp         VARCHAR(20)  NOT NULL DEFAULT '' COMMENT 'Digits only, with the country code',
  whatsapp_channel VARCHAR(500) NOT NULL DEFAULT '',
  instagram        VARCHAR(500) NOT NULL DEFAULT '',
  facebook         VARCHAR(500) NOT NULL DEFAULT '',
  tiktok           VARCHAR(500) NOT NULL DEFAULT '',
  email            VARCHAR(254) NOT NULL DEFAULT '' COMMENT 'Public. The podcast directories write to it too',
  podcast_cover    VARCHAR(500) NOT NULL DEFAULT '' COMMENT 'Square JPG or PNG, 1400 to 3000 pixels wide',
  podcast_name     VARCHAR(100) NOT NULL DEFAULT '' COMMENT 'Empty: Worship Hour Radio',
  podcast_about    TEXT         NULL COMMENT 'What the podcast apps say about the show. Empty: our own sentence',
  story            TEXT         NULL COMMENT 'How it started. A blank line starts a new paragraph',
  people           JSON         NULL COMMENT '[{"name": "", "role": "", "photo": ""}]',
  launched         TINYINT(1)   NOT NULL DEFAULT 0 COMMENT 'The waitlist got the email that the site is open'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Headings, texts, photos and on/off switches. The starting values are the same as in web/src/words.json.
CREATE TABLE words (
  id    INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name  VARCHAR(50)   NOT NULL UNIQUE COMMENT 'The code looks it up by this. Do not change it',
  page  VARCHAR(50)   NOT NULL,
  label VARCHAR(100)  NOT NULL,
  kind  ENUM('text', 'photo', 'switch', 'color', 'order') NOT NULL,
  value VARCHAR(1000) NOT NULL DEFAULT '' COMMENT 'A switch is on or off. Empty: back to the original'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- The waitlist. Whoever leaves is deleted.
CREATE TABLE subscribers (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  email        VARCHAR(190) NOT NULL UNIQUE,
  token        CHAR(32)     CHARACTER SET ascii NOT NULL UNIQUE COMMENT 'In the links to confirm and to leave',
  asked_at     DATETIME     NOT NULL,
  confirmed_at DATETIME     NULL COMMENT 'Empty: has not pressed the button in the first email, and gets nothing else'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Emails to send, and those of the last 30 days
CREATE TABLE emails (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  kind       ENUM('confirm', 'team', 'news') NOT NULL COMMENT 'Sent in this order',
  address    VARCHAR(190) NOT NULL,
  subject    VARCHAR(255) NOT NULL,
  body       TEXT         NOT NULL,
  link       VARCHAR(500) NOT NULL DEFAULT '',
  button     VARCHAR(50)  NOT NULL DEFAULT '',
  picture    VARCHAR(500) NOT NULL DEFAULT '' COMMENT 'Full address. Leads to the link',
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  try_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  tries      TINYINT UNSIGNED NOT NULL DEFAULT 0,
  sent_at    DATETIME     NULL,
  sent_by    VARCHAR(20)  NOT NULL DEFAULT '',
  error      VARCHAR(500) NOT NULL DEFAULT '',
  KEY waiting (sent_at, kind, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE admins (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  email         VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL COMMENT 'Empty: invited, has not chosen one yet',
  invite_hash   CHAR(64)     CHARACTER SET ascii NULL UNIQUE COMMENT 'Of the link to choose a password',
  invite_until  DATETIME     NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE sessions (
  token_hash CHAR(64)     CHARACTER SET ascii NOT NULL PRIMARY KEY COMMENT 'Never the token itself',
  admin_id   INT UNSIGNED NOT NULL,
  expires_at DATETIME     NOT NULL,
  CONSTRAINT session_admin FOREIGN KEY (admin_id) REFERENCES admins (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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
