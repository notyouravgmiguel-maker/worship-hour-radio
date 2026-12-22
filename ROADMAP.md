# Worship Hour Radio — Web App Roadmap

**Tagline:** *To speak LIFE to the world*  
**Stack:** React + Vite + Tailwind (cPanel `public_html/`) · PHP + MySQL API (WAMP local → cPanel `public_html/api/`) · Cloudflare R2 (zero-egress media)

```mermaid
flowchart LR
    A["Phase 1: Setup & DB"] --> B["Phase 2: PHP API & Auth"]
    B --> C["Phase 3: R2 Presigner & RSS"]
    C --> D["Phase 4: Public Web App"]
    D --> E["Phase 5: Admin Dashboard"]
    E --> F["Phase 6: OG Sharing & Extras"]
    F --> G["Phase 7: Deploy & Distribute"]
```

---

## Target Project Structure

```text
c:\wamp\www\worshiphr\
├── api/                 # PHP REST API + RSS feed (cPanel)
│   ├── config/          # .env loader, PDO database, R2 SigV4 signer
│   ├── controllers/     # Auth, Programs, Episodes, Events, Uploads, RSS
│   ├── public/          # index.php front controller, .htaccess
│   ├── sql/             # schema.sql, seed.sql
│   └── cron/            # weekly MySQL backup script
├── web/                 # React + Vite SPA (build dist/ → cPanel public_html/)
│   ├── public/          # .htaccess (SPA fallback + /episode/ bot rewrite to og.php)
│   └── src/
│       ├── api/         # Typed fetch client + auth token handling
│       ├── components/  # Persistent player, episode cards, upload dropzone
│       ├── context/     # Audio player state & admin auth state
│       └── pages/       # Home, Programs, Episode, Bible Plan, Events, /admin
└── docs/                # Artist Release Form template, deploy checklist
```

---

## Phase 1 — Project Setup & Database Foundation
**Goal:** Local dev environment runs cleanly on WAMP + Vite with the full database schema ready.

- [ ] **Pick PHP target:** Switch WAMP active PHP to `8.2.0` (matches modern cPanel hosts) or lock syntax to `7.4.33` compatibility.
- [ ] **Scaffold folders:** Create `api/` and `web/` inside `c:\wamp\www\worshiphr`.
- [ ] **Initialize React app:** Scaffold `web/` with Vite + React + React Router + Tailwind CSS + `lucide-react` icons.
- [ ] **Design & import `api/sql/schema.sql`:**
  - `admins` — admin login accounts (`password_hash`)
  - `auth_tokens` — hashed Bearer tokens with expiry (clean cross-origin auth)
  - `programs` — slug, name, description, color/badge, cover URL, `is_active`, `sort_order`
  - `episodes` — program ID, title, slug, description, `media_type` (`audio`/`video`), `r2_key`, `media_url`, `cover_url`, `file_size_bytes`, `duration_seconds`, `mime_type`, `status` (`draft`/`published`), `published_at`, `minister_name` (for *The Journey*)
  - `artist_releases` — minister name, song title, signed release URL/note, linked episode ID, cleared worldwide/sync flag
  - `international_events` — event name, date, theme/scripture, optional linked episode ID
  - `bible_reading_plan` — day number (1–365), reading passage, optional audio episode ID
- [ ] **Create `api/sql/seed.sql`:** Seed the 8–10 programs (with your **3–4 launch programs** marked `is_active = 1`) and one initial admin account.
- [ ] **Done when:** Tables are imported in local MySQL, `http://localhost/worshiphr/api/public/health` returns JSON `{"ok": true}`, and Vite runs on `http://localhost:5173`.

---

## Phase 2 — PHP REST API Core & Authentication
**Goal:** All data endpoints work locally with strict CORS, validation, and secure admin authentication.

- [ ] **Environment config (`api/config/env.php`):** Load secrets from `.env` (never commit `.env` to git).
- [ ] **Front controller & CORS (`api/public/index.php`):** Clean JSON router, `.htaccess` rewrite rules, and CORS headers allowing `http://localhost:5173` (local Vite dev). In production, React and PHP share the **same domain** on cPanel (`yourdomain.com` + `yourdomain.com/api/`), eliminating cross-origin headaches.
- [ ] **Admin auth endpoints:**
  - `POST /api/auth/login` — verify password, issue expiring Bearer token
  - `POST /api/auth/logout` — revoke token
  - `GET /api/auth/me` — verify active session for `/admin`
- [ ] **Public read endpoints:**
  - `GET /api/programs` — list active programs with episode counts
  - `GET /api/episodes` — paginated, filterable by `program`, `media_type`, `search`
  - `GET /api/episodes/{slug}` — single episode details + related episodes
  - `GET /api/events` — upcoming/current international event calendar items
  - `GET /api/bible-plan` — reading plan entries (optionally filtered by month/day)
- [ ] **Protected admin endpoints:** Full `POST`/`PUT`/`DELETE` for programs, episodes, artist releases, and international events.
- [ ] **Done when:** Every public and protected route is tested (e.g., via PowerShell `Invoke-RestMethod` or curl) and unauthorized writes return `401`.

---

## Phase 3 — Cloudflare R2 Presigned Uploads & Dynamic RSS Feed
**Goal:** Large MP3/MP4 files upload directly from browser to R2 without touching PHP, and `/api/rss.xml` passes podcast directory rules.

- [ ] **Cloudflare R2 setup (Dashboard):**
  - Create **public media bucket** (`worshiphr-media`) with a custom domain (`media.yourdomain.com`).
  - Create **private backups bucket** (`worshiphr-backups`) for MySQL dumps.
  - Configure **CORS policy** on `worshiphr-media` allowing `PUT`/`GET`/`HEAD` from `localhost:5173` (dev) and your live cPanel domain (prod).
  - Generate R2 API Token (Access Key ID + Secret Access Key, scoped to your buckets).
- [ ] **Pure-PHP SigV4 Presigner (`api/config/r2.php`):**
  - ~50 lines using native PHP `hash_hmac` (no bloated AWS SDK required).
  - Endpoint `POST /api/uploads/presign` (admin only) validates MIME type (`audio/mpeg`, `video/mp4`, `image/jpeg`, `image/png`, `image/webp`) and returns `{ uploadUrl, r2Key, publicUrl }`.
- [ ] **Dynamic Podcast RSS Feed (`GET /api/rss.xml`):**
  - RSS 2.0 + `itunes:` namespace tags (author, category, explicit flag, summary, owner email).
  - Square podcast cover art check (`1400×1400` to `3000×3000` px).
  - Exact `enclosure` `url`, `length` (`file_size_bytes`), and `type` (`audio/mpeg`).
  - Only includes `status = 'published'` audio episodes.
- [ ] **Done when:** A test MP3 uploads directly to R2 via the presigned URL, streams with byte-range requests (`206 Partial Content`), and `/api/rss.xml` validates cleanly in XML/podcast validators.

---

## Phase 4 — Public Web App (Listener Experience)
**Goal:** Fast, mobile-first, welcoming website where listeners stream audio/video uninterrupted.

- [ ] **Global Design System:** Warm, uplifting, clean Worship Hour Radio aesthetic (clear typography, mobile-first layout, high-contrast controls for listeners on phones).
- [ ] **Persistent Bottom Audio Player (`AudioPlayerContext`):**
  - Continues playing while navigating between pages.
  - Play/pause, seek bar, current time/duration, volume/mute, playback speed (`1x`, `1.25x`, `1.5x`, `2x`), download link, and "close" toggle.
  - Saves last-played episode & timestamp in `localStorage`.
- [ ] **Core Pages:**
  - **Home (`/`):** Featured latest episode, "Listen Now" CTA, active program cards, upcoming international event banner, and recent episodes feed.
  - **Programs (`/programs` & `/programs/:slug`):** Filter by program (*The Journey*, *Testimony Time*, *Prayer Time*, etc.) with episode list.
  - **Episode Detail (`/episode/:slug`):** Full description, minister/guest details, audio play button or embedded video player, copy-link / WhatsApp share buttons, and related episodes.
  - **Bible Reading Year Plan (`/bible-plan`):** Daily reading view with check-off progress saved in `localStorage` and quick link to that day's audio episode.
  - **Events (`/events`):** International event calendar highlights.
  - **About / Submit Testimony (`/about`):** Mission statement (*To speak LIFE to the world*), ministry contact, and Ondo State minister inquiry details.
- [ ] **Done when:** Navigation across all pages keeps audio playing seamlessly and mobile layout looks sharp at 375px width.

---

## Phase 5 — Admin Dashboard (`/admin`)
**Goal:** One person can manage shows, upload episodes, and log artist releases in minutes from the browser.

- [ ] **Protected Route & Login (`/admin/login`):** Clean login form storing Bearer token securely and auto-redirecting on `401`.
- [ ] **Dashboard Overview (`/admin`):** Quick counts (published episodes, drafts, active programs, total storage) and recent uploads list.
- [ ] **Episode Manager (`/admin/episodes`):**
  - Table with status filter (`draft` / `published`), program filter, edit, publish/unpublish toggle, delete.
- [ ] **Episode Uploader (`/admin/episodes/new` & edit):**
  - Drag-and-drop **Audio (MP3)** or **Video (MP4)** upload directly to R2 with real-time progress bar (XHR `upload.onprogress`).
  - **Browser-side metadata extraction:** automatically reads exact `file.size` (bytes) and `<audio>`/`<video>` duration (seconds) before saving to PHP.
  - **Cover art uploader:** validates square aspect ratio and warns if smaller than `1400×1400` px.
  - Auto-generates SEO slug from title, lets admin save as Draft or Publish immediately.
- [ ] **Program Manager (`/admin/programs`):** Toggle programs active/hidden (roll out 3–4 first, turn on the rest later), edit descriptions/colors/sort order.
- [ ] **Artist Releases (`/admin/releases`):** Track signed permission forms for *The Journey* and music segments (minister name, song title, worldwide/sync clearance checkbox, linked episode).
- [ ] **Events Manager (`/admin/events`):** Add/edit international calendar dates.
- [ ] **Done when:** You can log in, upload a real MP3 + square cover art directly to R2, publish it, hear it immediately on the Home page, and see it inside `/api/rss.xml`.

---

## Phase 6 — Social Sharing, Polish & Safeguards
**Goal:** Shared links look professional on WhatsApp/Facebook/X, and the app is ready for real listeners.

- [ ] **Dynamic Open Graph Tags (`api/public/og.php` + root `.htaccess`):** On cPanel Apache, add a `RewriteCond %{HTTP_USER_AGENT}` rule in `public_html/.htaccess` so link crawlers (WhatsApp, Facebook, X, Telegram, LinkedIn) requesting `/episode/{slug}` are routed to `api/public/og.php?slug={slug}` to receive full `og:title`, `og:description`, `og:image`, and `twitter:card` tags, while normal browsers load the React `index.html`.
- [ ] **Artist Release Form Template (`docs/artist-release-form.md`):** Printable/PDF-ready form covering worldwide digital distribution, sync rights, YouTube/Spotify/podcast hosting, and non-exclusive usage.
- [ ] **Weekly MySQL Backup Cron (`api/cron/backup.php`):** Runs on cPanel cron, dumps MySQL, compresses to `.sql.gz`, and uploads to the private `worshiphr-backups` R2 bucket (or emails you).
- [ ] **Security & Quality Check:**
  - Verify upload MIME/size limits, prepared PDO statements everywhere, admin-only guards, and clean 404/error states.
- [ ] **Done when:** Sharing an episode URL on WhatsApp displays the episode title, description, and cover image.

---

## Phase 7 — Deployment & Distribution
**Goal:** Live in production and syndicated beyond your website.

- [ ] **Backend (cPanel):** Create MySQL DB, import `schema.sql` + `seed.sql`, upload `api/` to `public_html/api/` (keep `config/.env` protected via `.htaccess` or outside `public_html/`), enable AutoSSL, and schedule weekly backup cron.
- [ ] **Frontend (cPanel):** Set `VITE_API_URL=/api`, run `npm run build` in `web/`, upload `web/dist/*` into `public_html/` alongside the `.htaccess` (SPA fallback + `/api` exclusion + OG crawler rewrite).
- [ ] **Podcast Directories:** Submit `https://yourdomain.com/api/rss.xml` to **Spotify for Podcasters**, **Apple Podcasts Connect**, and **Amazon Music**.
- [ ] **YouTube & Socials (MVP):** Manual upload or n8n/Make webhook workflow while keeping the YouTube Data API verification audit for later once traction grows.

---

## Quick Decisions Before We Start Phase 1
1. **PHP version:** Switch WAMP to **PHP 8.2.0** (recommended), or keep strictly **PHP 7.4.33** compatible?
2. **Launch MVP programs:** Which **3–4 programs** do you want set to `active` by default on launch day?
3. **Brand vibe / colors:** Any preferred palette (e.g., deep navy + warm gold, clean white + forest green, dark studio vibe)?
4. **Cloudflare R2:** Do you already have a Cloudflare account and domain ready, or should we build against local mock/storage first and plug in R2 keys when we reach Phase 3?
