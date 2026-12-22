# Worship Hour Radio

> *To speak LIFE to the world.*

On-demand Christian radio & podcast web app featuring talk shows, testimonies, prayer sessions, music, Bible reading year plan, moral stories, and *The Journey* (interviews with Ondo State gospel song ministers).

## Stack

- **Frontend:** React + Vite + Tailwind CSS (hosted on cPanel `public_html/`)
- **Backend:** PHP + MySQL REST API + dynamic Podcast RSS feed (hosted on cPanel `public_html/api/`)
- **Media Storage:** Cloudflare R2 (zero‑egress audio/video/cover storage with direct browser presigned uploads)

## Admin

Everything on the site is changed at `/wrship/admin/`: episodes, messages, programmes, events and who comes, email, the podcast, music, words, pictures and what is switched on. The code is in [`web/admin/`](./web/admin/). To make the first account, see [docs/DEPLOY.md](./docs/DEPLOY.md).

## Roadmap

See [ROADMAP.md](./ROADMAP.md) for the full 7-phase build plan.

## Waitlist

[Join the waitlist](https://099labs.name.ng/wrship/waitlist/) to get an email when an episode comes out or an event is coming. You can leave at any time.
