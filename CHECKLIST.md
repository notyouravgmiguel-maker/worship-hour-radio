# Worship Hour Radio — Build Checklist

Track progress here as we build and launch. Architecture notes live in [ROADMAP.md](./ROADMAP.md) and hosting steps live in [docs/DEPLOY.md](./docs/DEPLOY.md).

**Stack:** React 19 + Vite + TypeScript + Tailwind v4 (cPanel `public_html/`) · PHP + MySQL API (`public_html/api/`) · Cloud storage copy (Backblaze B2 / Cloudflare R2)

---

## Done (Code Built & Pushed)

### Public Web App & PWA (`web/src/`, `web/public/`)
- [x] Project repo, roadmap, and automated cPanel Git deploy pipeline (`.cpanel.yml`, `.github/workflows/deploy.yml`)
- [x] React + Vite + TypeScript + Tailwind v4 app with relative asset paths (`base: './'`) for safe preview folder (`/wrship/`) and root domain
- [x] Brand assets, Idanre hero imagery, dark/light theme toggle, kinetic menu, and outline footer
- [x] App-like mobile & tablet views (`manifest.webmanifest`, `sw.js`, icons, install prompt)
- [x] Full-screen Now Playing & persistent audio player
- [x] Launch MVP programs defined: **The Journey**, **Testimony Time**, **Prayer Time** (+ preview of additional shows)
- [x] Waitlist page & open/waitlist site mode toggle
- [x] Push notifications support (`push.ts`) & streaming platform links
- [x] Dynamic social share images (`share.jpg`, `share-waitlist.jpg`)

### Installable Admin App (`web/admin/`)
- [x] Installable as its own standalone PWA on phone/tablet/desktop
- [x] Clear mobile & tablet admin UI (`Shell.tsx`, `Today.tsx`, `Login.tsx`)
- [x] Episode studio, editor & uploader with MP3/audio mixer (`Studio.tsx`, `Edit.tsx`, `mix.ts`, `mp3.ts`) and auto-retry for stalled uploads
- [x] Team accounts manager (`Team.tsx`)
- [x] Guests, Messages, and Waitlist email composer — write to anyone or the whole waitlist (`Guests.tsx`, `Messages.tsx`, `Email.tsx`, `Write.tsx`)
- [x] Editable site copy (`Words.tsx`), Podcast RSS settings (`Podcast.tsx`), and Open/Waitlist toggle (`Open.tsx`)

### PHP Backend API & Database (`web/public/api/`, `database/`)
- [x] Database schema, seed, and update SQL (`database/schema.sql`, `seed.sql`, `update-2026-12-22.sql`)
- [x] Auth & session endpoints (`auth.php`, `session.php`, `device.php`, `team.php`)
- [x] Content, episodes, events & Bible plan endpoints (`content.php`, `admin.php`, `event.php`, `plan.php`, `waitlist.php`)
- [x] Upload & cloud storage copy (`upload.php`, `r2.php` — Backblaze B2 / S3-compatible storage; uploads don't block on background copy)
- [x] Dynamic Podcast RSS feed (`rss.php`)
- [x] Own mailbox / SMTP email sender (`mail.php`, `send-mail.php`, `email.php`)
- [x] Push notifications endpoint (`push.php`) and database backup script (`backup.php`)
- [x] Clear error messages for missing PHP `pdo_mysql` extension and database issues
- [x] Test suite (`web/test/api.test.php`, `lib.test.mjs`, `mix.test.mjs`, `smtp.php`, `storage.php`)

---

## Left To Do Before Public Launch

### 1. The new server: worshiphour.com.ng
**You** = needs your password or your yes. **Claude** = Claude does it in the browser once you are signed in.

- [x] Claude: the address works and has its padlock (https)
- [x] Claude: the build is set to the new address (`web/.env.production`, `.cpanel.yml`)
- [x] You: sign in at https://worshiphour.com.ng:2083/
- [x] Claude: check PHP (8.2, it can use the database) and what is in `public_html`
- [x] Claude: connect GitHub in Git Version Control (branch `deploy`)
- [x] Claude: make the database `worshiphourcom_worship`
- [x] You: make its user `worshiphourcom_radio`, with a password only you know, and add it to the database with All Privileges (MySQL Databases)
- [x] Claude: import `database/schema.sql`, then `database/seed.sql`. No update files are needed
- [x] You: fill in `password` and `setup_code` in `worship-hour.env`, in the home folder. The rest is filled in already
- [x] Claude: put the site there, and check every page
- [x] You: make your admin account at https://worshiphour.com.ng/admin/
- [ ] You: empty `setup_code` in `worship-hour.env`
- [ ] You: add the WhatsApp number under Our station

**Email (PHPMailer is built in)**
- [x] You: make the mailbox `hello@worshiphour.com.ng` in Email Accounts, with a password only you know
- [x] Claude: check SPF and DKIM in Email Deliverability, so emails do not land in spam
- [x] You: in the admin, Email settings: server `mail.worshiphour.com.ng`, port `465`, the whole address, its password. Save
- [ ] You: press Send me a test there, and look in the inbox and in spam
- [x] Claude: add the two timers in Cron Jobs: email every minute, backup every Sunday at 3 am

**When all of it works**
- [ ] You: decide what happens to the old site at 099labs.name.ng/wrship. Until then it stays as it is, and gets no new versions
- [ ] You: give the podcast feed to Spotify, Apple and Amazon: `https://worshiphour.com.ng/api/rss.php`

### 2. Real Content & Branding
- [ ] Replace sample episodes and `sample.wav` with real recorded episodes
- [ ] Upload square podcast cover art (`1400×1400` to `3000×3000` px)
- [ ] Add real WhatsApp number and ministry email address in settings/contact
- [ ] Finalize Artist Permission & Release Form for *The Journey* (worldwide digital & sync rights)

### 3. Live End-to-End Smoke Test
- [ ] Run automated tests in `web/test/`
- [ ] Upload a real audio episode from `/admin` on a phone and verify playback on phone, tablet, and desktop
- [ ] Test push notifications and waitlist signup + email blast
- [ ] Validate live `/api/rss.xml` feed
- [ ] Share an episode link on WhatsApp/Facebook to confirm preview title, description, and image

### 4. Distribution (After Launch)
- [ ] Submit live RSS feed to **Spotify for Podcasters**, **Apple Podcasts Connect**, and **Amazon Music**
- [ ] Set up YouTube workflow (manual upload or n8n/Make until API audit verification)
- [ ] Decide what to do with `origin/feature/newsletter` (currently only a raw HTML form inside `README.md`)
