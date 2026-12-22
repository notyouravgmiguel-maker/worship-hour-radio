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

## Next Up — Phase 1: Database & PHP API Foundation
- [ ] Decide PHP target (`8.2.0` recommended vs `7.4.33` compat) and switch WAMP if needed
- [ ] Create `api/sql/schema.sql` (`admins`, `auth_tokens`, `programs`, `episodes`, `artist_releases`, `international_events`, `bible_reading_plan`)
- [ ] Create `api/sql/seed.sql` (seed 3 active launch programs + remaining programs inactive + initial admin user)
- [ ] Set up `api/config/` (`.env` loader, PDO DB connection)
- [ ] Build `api/public/index.php` front controller + `.htaccess` rewrite + dev CORS
- [ ] Add `GET /api/health` and verify locally on WAMP

## Phase 2: Auth & Core REST API
- [ ] Admin auth (`POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`) using hashed Bearer tokens
- [ ] Public endpoints (`GET /api/programs`, `GET /api/episodes`, `GET /api/episodes/{slug}`, `GET /api/events`, `GET /api/bible-plan`)
- [ ] Admin CRUD endpoints for programs, episodes, artist releases, and international events

## Phase 3: Cloudflare R2 Uploads & Dynamic RSS Feed
- [ ] Create R2 buckets (`worshiphr-media` public with custom domain, `worshiphr-backups` private)
- [ ] Configure R2 CORS policy for `localhost:5173` and live cPanel domain
- [ ] Implement pure-PHP SigV4 presigner (`api/config/r2.php`) & `POST /api/uploads/presign`
- [ ] Build `GET /api/rss.xml` (iTunes-compliant RSS 2.0, exact `file_size_bytes`, square cover art)

## Phase 4: Connect Frontend to Live API & Add Listener Pages
- [ ] Replace `SAMPLE` data in `web/src/content.ts` with live `GET /api/episodes` & `GET /api/programs` calls
- [ ] Add React Router pages: `/programs`, `/programs/:slug`, `/episode/:slug`, `/bible-plan`, `/events`, `/about`
- [ ] Add playback speed (`1x`–`2x`), `localStorage` resume state, and real video episode playback
- [ ] Replace placeholder `contact.whatsapp` and `contact.email` with real ministry contact details
- [ ] Add real cover art & first recorded episodes (replace `sample.wav`)

## Phase 5: Admin Dashboard (`/admin`)
- [ ] Admin login page (`/admin/login`) & protected route guard
- [ ] Episode list with publish/draft toggle, filter, edit, delete
- [ ] Direct-to-R2 episode uploader with progress bar, auto byte-size/duration extraction, and square cover art check
- [ ] Program manager (activate/deactivate shows anytime)
- [ ] Artist Release tracker (for *The Journey* & original gospel music)
- [ ] International Events calendar manager

## Phase 6: Sharing, Backups & Legal Template
- [ ] Dynamic Open Graph tags (`api/public/og.php` + `public_html/.htaccess` bot rewrite rule)
- [ ] Artist Permission & Release Form template (`docs/artist-release-form.md`)
- [ ] Weekly MySQL backup cron (`api/cron/backup.php` → private R2 bucket or email)

## Phase 7: Deploy & Distribute
- [ ] Deploy `api/` to cPanel `public_html/api/`, import SQL, configure `.env`, enable AutoSSL, add backup cron
- [ ] Build `web/` (`VITE_API_URL=/api npm run build`) and upload `web/dist/*` + `.htaccess` to `public_html/`
- [ ] Submit `https://yourdomain.com/api/rss.xml` to Spotify, Apple Podcasts, and Amazon Music
- [ ] Set up YouTube workflow (manual upload or n8n/Make until API verification)
