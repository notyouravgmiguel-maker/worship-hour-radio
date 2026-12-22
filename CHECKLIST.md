# Worship Hour Radio — Build Checklist

Track progress here as we build. Full architecture details live in [ROADMAP.md](./ROADMAP.md).

**Stack:** React 19 + Vite + TypeScript + Tailwind v4 (cPanel `public_html/`) · PHP + MySQL API (WAMP → cPanel `public_html/api/`) · Cloudflare R2 (media storage)

---

## Done
- [x] Project repo & initial roadmap (`README.md`, `ROADMAP.md`, `.gitignore`)
- [x] React + Vite + TypeScript + Tailwind v4 scaffold (`web/`)
- [x] Brand assets & Idanre hero imagery (`web/public/logo*.svg`, `favicon.svg`, `idanre-*.avif`)
- [x] Landing page (`web/src/pages/Home.tsx`, hero, kinetic menu, outline footer, artwork)
- [x] Persistent audio player UI (`web/src/components/Player.tsx`) wired to sample audio
- [x] Launch MVP programs defined: **The Journey**, **Testimony Time**, **Prayer Time** (+ "Also on air" preview)

---

## Waiting for the owner
Found by using the site as a stranger. The code is ready: each one shows as soon as it is filled in, in the admin.

- [ ] **Contact details:** a WhatsApp number and an email. "Get in touch" has only forms until then. The email is public, and the podcast platforms send their codes to it.
- [ ] **Who runs the station:** names, roles and photos, and a few lines on how it started. About names nobody until then.
- [ ] **Real episodes with full notes:** search reads titles and notes, so write the words people look for ("healing", "marriage", the guest's name). Until then many searches find nothing.
- [ ] **Talk shows, Gospel music, Moral stories:** they say "Coming soon". Their first episode turns that into a link. If one is not planned, turn it off (`active` = 0 in `programmes`).
- [ ] **Real testimonies:** the examples from the Bible are gone. The section shows itself once there is one from a real person who said yes.
- [ ] **Podcast cover:** square, 1400 to 3000 pixels.

**What the backend controls** (every value changed through `api/admin.php` and seen in the browser, 22 December 2026): programmes, episodes, events and who comes to them, testimonies, the Bible plan, email settings, platform links, contact details, story and people. Also, in the `words` table: every page's headings and texts, the opening photos and other pictures, and switches that hide pages and home sections. **Still in the code:** the logo, app icon and WhatsApp preview picture (`web/public`), form questions, and small labels such as "See all", "Play" and the dock's names. A new opening photo pans but has no 3-D depth. A starting text lives in both `database/seed.sql` and `web/src/words.json`; `npm test` checks that they match.

**On phones it works as an app** (22 December 2026): a dock with a More page in place of the menu and footer, an install button, and it opens offline with what was last loaded (`web/public/sw.js`; audio needs a connection). Checked in desktop Edge; still to check on a real Android phone and iPhone.

Fixed from the same test: the first screen says what the site is, each hero button plays what its headline promises, "Listen now" plays, "What do you need to hear today?" comes right after the hero, searches with no result offer episodes, and the player offers the next episode.

---

## Phase 1: Database & read API (done)
- [x] PHP runs on 7.4 and 8.2 alike
- [x] `database/schema.sql` (13 tables) and `database/seed.sql`
- [x] `web/public/api/` ships with the site: `db.php` (settings kept outside `public_html`) and `content.php`
- [x] The site reads episodes, programmes and events from it, with built-in samples when it fails
- [ ] Create the database on cPanel (docs/DEPLOY.md)
- [x] The 365 Bible readings and `api/plan.php`
- [x] The `/bible-plan` page

## Phase 2: Auth & Core REST API
- [x] Admin login, logout and session check, using a secure cookie (`admins` table)
- [x] Public content (one address: `api/content.php`)
- [x] `api/admin.php`: programmes, episodes, events, testimonies, permissions, Bible plan, messages, site details
- [x] Forms save to the database, or to a file when it is down

## Phase 3: Cloudflare R2 Uploads & Dynamic RSS Feed
- [x] Uploads to the hosting itself, without Cloudflare (`media/`, sent in parts)
- [ ] Only if the hosting gets full: create R2 buckets (`worshiphr-media` public with custom domain, `worshiphr-backups` private)
- [ ] With R2: configure its CORS policy for `localhost:5173` and live cPanel domain
- [x] R2 upload addresses (`api/r2.php`, `api/upload.php`)
- [x] Podcast feed (`api/rss.php`)
- [ ] Square podcast cover, 1400 to 3000 pixels

## Phase 4: Connect Frontend to Live API & Add Listener Pages
- [x] Read episodes, programmes and events from the API
- [x] Pages: episodes with search and programme filters, single episode, events, about, three forms
- [x] Playback speed, picking up where you stopped, full-screen player
- [ ] Download link and volume in the player
- [ ] Replace placeholder `contact.whatsapp` and `contact.email` with real ministry contact details
- [ ] Add real cover art & first recorded episodes (replace `sample.wav`)

## Phase 5: Admin Dashboard (`/admin/`, code in `web/admin/`)
- [x] Sign-in page; typed text stays when a sign-in runs out
- [x] Episodes: add, publish now or on a day, edit, delete, search
- [x] Upload straight to R2 with progress; reads size and length by itself; cuts covers square
- [x] Programmes: turn on and off, change, reorder
- [x] Song permissions, events, testimonies, Bible plan, waitlist, messages
- [x] Change every text, picture and on/off switch of the site
- [x] Email settings: Gmail, Resend, who is told, a test, and whether the cron job runs
- [x] Who is coming to an event and who is not
- [x] Sound editor: takes off silence, cuts, and plays music in the breaks; makes the MP3 on the tablet itself
- [x] Music library with the licence of each track (`tracks` table)
- [x] Podcast page: is it ready, the address, each app, and why an episode is not in the feed
- [x] Bell (messages, event answers, new people on the waitlist, email problems) and search through everything (Ctrl+K)
- [ ] Add real music for the breaks, with its licence
- [ ] Try it with a real recording from the tablet (Dolby On, as M4A). Edit an hour-long one too: it needs about 1 GB of memory
- [ ] Try it on a real phone

## Phase 6: Sharing, Backups & Legal Template
- [x] Episode pages with title and picture for WhatsApp (`episodes/page.php`)
- [ ] Artist Permission & Release Form template (`docs/artist-release-form.md`)
- [x] Waitlist (`/waitlist`, `api/waitlist.php`): its own poster page, confirm by email, leave with one press
- [x] Before the launch, visitors only see the waitlist. "Open the website" in the admin opens it and tells everyone on the list, once
- [ ] Open the website
- [x] Event sign-ups (`/events?event=ID`, `api/event.php`), with a link in the email to change the answer
- [x] Testimonies only from real people who agreed to be on the website
- [x] Emails through PHPMailer, Resend and Gmail, you choose which goes first for quick emails and for news: new episodes and events to the waitlist, event answers, new messages to the team (`api/mail.php`, `api/send-mail.php`)
- [x] Emails with a picture that leads to the page, and the social links
- [ ] Resend domain and key, Gmail app password, and the every-minute cron job (docs/DEPLOY.md, "Setting up email")
- [x] Backup script (`api/backup.php`)
- [ ] Add its cron job on cPanel

## Phase 7: Deploy & Distribute
- [x] Preview deploys from GitHub to `/wrship/`
- [ ] On cPanel: import the SQL, make `worship-hour.env`, enable AutoSSL, add the backup cron job
- [ ] Move to the final domain (`SITE_URL` and `DEPLOYPATH`, see docs/DEPLOY.md)
- [ ] Submit `https://yourdomain.com/api/rss.php` to Spotify, Apple Podcasts, Amazon Music and YouTube
- [ ] Put the four show links in the `site` table
