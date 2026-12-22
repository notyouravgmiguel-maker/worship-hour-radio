# Worship Hour Radio

> *To speak LIFE to the world.*

On-demand Christian radio & podcast web app featuring talk shows, testimonies, prayer sessions, music, Bible reading year plan, moral stories, and *The Journey* (interviews with Ondo State gospel song ministers).

## Stack

- **Frontend:** React + Vite + Tailwind CSS (hosted on cPanel `public_html/`)
- **Backend:** PHP + MySQL REST API + dynamic Podcast RSS feed (hosted on cPanel `public_html/api/`)
- **Media Storage:** Cloudflare R2 (zero‑egress audio/video/cover storage with direct browser presigned uploads)

## Roadmap

See [ROADMAP.md](./ROADMAP.md) for the full 7-phase build plan.

## Newsletter

Stay updated with the latest testimonies, prayers, and gospel music. Subscribe with your email address to receive weekly highlights.

<form id="newsletter-form">
  <input type="email" placeholder="Enter your email" required />
  <button type="submit">Subscribe</button>
</form>
