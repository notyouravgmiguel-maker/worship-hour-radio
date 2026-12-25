-- Only for a database made before 25 December 2026. A new one gets all of this from schema.sql and seed.sql.
-- Import once in phpMyAdmin, with the database chosen on the left.
SET NAMES utf8mb4;

-- The newsletter: what people see where the waitlist was, once that is off
INSERT IGNORE INTO words (name, page, label, kind, value) VALUES
  ('feature.newsletter', 'Features', 'Newsletter form, shown when the waitlist is off', 'switch', 'on'),
  ('newsletter.title', 'Newsletter', 'Heading, also the name in menus', 'text', 'Get our newsletter'),
  ('newsletter.headline', 'Newsletter', 'Big words on the page', 'text', 'Stay close.'),
  ('newsletter.intro', 'Newsletter', 'Text', 'text', 'News from the station, new episodes and events, in your email. You can leave at any time.'),
  ('newsletter.button', 'Newsletter', 'Button', 'text', 'Sign me up');

-- People on the waitlist now get newsletters too. Only when nobody changed this text
UPDATE words SET value = 'Be the first to know when an episode comes out, an event is coming or we have news. You can leave at any time.' WHERE name = 'waitlist.intro' AND value = 'Be the first to know when an episode comes out or an event is coming. We only write then, and you can leave at any time.';
