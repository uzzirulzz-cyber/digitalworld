# Playbeat Digital World

Premium global OTT streaming platform — **Your World. Your Entertainment.**

A working full-stack foundation: React storefront, Express API, MongoDB persistence, cookie-based authentication, plan entitlements, playback tokens, subscription billing hooks, and an administration dashboard.

> **Demo status:** The repository ships with a fictional demo catalogue and public test HLS/DASH streams. Every demo stream is labelled **DEMO STREAM** in the UI. Live TV can additionally be populated from the public Free-TV/IPTV catalogue; those entries are labelled **PUBLIC**, are not licensed by Playbeat, and remain subject to each broadcaster's rights and regional availability. Production distribution requires licensed content, provider credentials, and DRM where required.

---

## Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, React Router 6 |
| Player | hls.js, dash.js, native HTML5 video |
| Backend | Node.js, Express 4, TypeScript |
| Database | MongoDB Atlas via Mongoose 8 |
| Auth | JWT in http-only cookies, bcrypt password hashing |
| Validation | Zod |
| Billing | Stripe Checkout + verified webhooks |
| Email | Nodemailer / SMTP |
| Storage | S3-compatible object storage with presigned uploads |
| Tests | Vitest + Supertest + mongodb-memory-server |

---

## Quick start

Requirements: Node.js 20 or newer (tested on Node 26) and a MongoDB database.

```bash
npm install
cp .env.example .env
# edit .env — see the configuration table below
npm run seed
npm run dev
```

- Storefront: `http://localhost:5173`
- API: `http://localhost:4000`
- Health check: `http://localhost:4000/api/health`

`npm run dev` starts the API and Vite together. The Vite dev server proxies `/api` to port 4000.

### Required environment

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | MongoDB Atlas connection string. Use a dedicated database user with least privilege. |
| `JWT_SECRET` | Random string, at least 32 characters. |
| `STREAM_SECRET` | Different random string, at least 32 characters. Signs short-lived playback tokens. |
| `CLIENT_URL` | Exact public origin, e.g. `https://playbeatdigital.world`. Used for CORS, origin checks, and email links. |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Used only by `npm run seed` to create or promote the first Super Admin. |
| `AUTH_REQUIRE_VERIFICATION` | `true` to require email verification before login. Forced on when `NODE_ENV=production`. |

Never commit `.env`. Rotate any credential that has appeared in chat, logs, or screenshots.

### Seed the demo catalogue

```bash
npm run seed
```

The seed is idempotent for catalogue, channel, sports, plan, and promo records. It creates:

- 16 fictional movies
- 5 series with seasons and episodes
- 8 live channels with EPG entries
- 8 sports events
- 4 plans: FREE, BASIC, PREMIUM, ULTIMATE
- homepage banners and the `WELCOME10` promo code
- an optional Super Admin when `ADMIN_EMAIL` and `ADMIN_PASSWORD` are set

Banners are replaced on each run. Run the seed against a development database, not production, unless you intend it to own those collections.

### Import real public Live TV channels

The Live TV directory can be filled from the public [Free-TV/IPTV](https://github.com/Free-TV/IPTV) catalogue. These are freely broadcast streams, not licensed Playbeat channels; the importer marks each record `publicStream: true` and the interface labels it **PUBLIC**.

```bash
# clone the catalogue next to this repository
git clone https://github.com/Free-TV/IPTV.git ../Free-TV-IPTV

# import every HTTPS HLS/DASH entry
npm run import:iptv
```

Optional controls:

| Variable | Default | Meaning |
| --- | --- | --- |
| `IPTV_PLAYLIST` | `../Free-TV-IPTV/playlist.m3u8` | Playlist path. |
| `IPTV_LIMIT` | `0` (all) | Import only the first N eligible channels. |
| `IPTV_ALLOW_HTTP` | `false` | Include plain HTTP streams (browsers block mixed content on HTTPS sites). |

The importer skips YouTube/Twitch links, derives country/language/category from each entry, and upserts by slug, so re-running it is safe. A full import adds roughly 1,700 HTTPS HLS/DASH channels. Playback is proxied through short-lived signed sessions exactly like other sources; the broadcaster still owns the stream.

---

## Production build

```bash
npm run build
NODE_ENV=production npm start
```

- `npm run build` type-checks both projects, builds the SPA into `dist/`, and compiles the server into `dist-server/`.
- In production the Express server serves `dist/` and the SPA fallback on `PORT` (default `4000`).
- Put a TLS-terminating reverse proxy in front of it and set `CLIENT_URL` to the public HTTPS origin.
- Cookies are `httpOnly` and `sameSite=lax`; use HTTPS so they are marked secure.

### Installable app (PWA)

The production build is an installable Progressive Web App. `public/manifest.webmanifest`, `public/sw.js`, and the icon set are copied into `dist/` by Vite.

- Chrome/Edge desktop and Android show an **Install** action (also surfaced in the navbar, an in-app banner, and `/app`).
- iPhone/iPad: Share → **Add to Home Screen**.
- The app opens in a standalone window with its own icon and cached shell; live streams and account data still require a connection.
- The service worker precaches the app shell and offline page, and runtime-caches static assets. API calls are never cached.
- `sw.js`, `manifest.webmanifest`, and `offline.html` are served with `Cache-Control: no-cache` so updates roll out immediately.
- Service worker registration requires HTTPS or `localhost`; it is registered in production builds only.

### Verified checks

```bash
npm run typecheck   # client + server
npm run build       # SPA + server build
npm test            # real API tests against an in-memory MongoDB
```

The test suite covers registration, login, session identity, role protection, entitlement errors, admin access, and origin rejection.

---

## Features

### Storefront

- Cinematic hero slider, trending, top-rated, recently added, recommendations, continue watching.
- Movie and series catalogues with region, genre, search, and language filters.
- Detail pages with cast, quality, related titles, seasons, and episode lists.
- Live sports centre with live cards, schedules, countdowns, venues, and scores.
- Live TV directory with categories, favourites, and an electronic programme guide.
- Public Free-TV/IPTV import with server-side search, filters and pagination; imported channels are labelled **PUBLIC**.
- Watchlist, notifications, account page, profiles, support, legal pages, and global search.
- Responsive layout with a glassmorphic dark cinematic theme.

### Player

- HLS and DASH playback with adaptive bitrate.
- Quality selection when the manifest exposes levels.
- Audio track and subtitle selection.
- Playback speed, PiP, fullscreen, seek, volume, and keyboard-friendly controls.
- Resume position stored locally and synced to the account when signed in.
- Skip intro / skip recap and next-episode countdown where metadata exists.
- Clear entitlement and playback errors; demo streams labelled in the player.

### Accounts and billing

- Register, login, logout, forgot/reset password, email verification, resend verification.
- Google sign-in when configured.
- Multiple profiles per account and signed avatar uploads.
- Plan-aware entitlements enforced by the server, not just the UI.
- Monthly and yearly prices editable in Admin → Plans.
- Stripe Checkout for paid plans, cancel-at-period-end, resume, and verified webhooks.
- Transaction history and membership status.

### Administration

Role-based access with `SUPER_ADMIN`, `CONTENT_MANAGER`, `MODERATOR`, and `SUPPORT` roles.

- Dashboard metrics from live database counts.
- CRUD for titles, series episodes, channels, sports events, banners, promotions, and ads.
- Plan pricing and Stripe price IDs.
- User role management.
- Support ticket queue.

Every admin save writes to MongoDB. Published titles, channels, events, plans, banners, promotions and ads are read from the same records by the public API, so changes appear on the storefront on the next request — no rebuild or separate content store. Unpublished records disappear from the public catalogue immediately.

---

## External integrations

These are implemented as real integrations but remain inactive until you supply credentials and rights.

### Stripe

1. Create monthly and yearly prices for BASIC, PREMIUM, and ULTIMATE in the Stripe dashboard.
2. Copy price IDs into **Admin → Plans → Stripe monthly/yearly price ID**, then save.
3. Set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`.
4. Register the webhook endpoint:

   ```text
   https://your-domain/api/subscriptions/webhook
   ```

   Subscribe to `checkout.session.completed`, `customer.subscription.updated`, and `customer.subscription.deleted`.

5. For local testing:

   ```bash
   stripe listen --forward-to localhost:4000/api/subscriptions/webhook
   ```

Paid checkout fails with an explicit message when Stripe is not configured. No card data is stored by the application.

### Google sign-in

Set both `GOOGLE_CLIENT_ID` and `VITE_GOOGLE_CLIENT_ID` to the same OAuth client ID, then add every frontend origin you use to **Authorized JavaScript origins** in Google Cloud Console:

- `http://localhost:5173` for local development
- `https://playbeatdigital.world` and `https://playbeat.digital` for production

The built-in flow uses Google Identity Services, verifies the returned ID token on the server, and does **not** need the OAuth client secret. The client secret is only required if you replace this flow with an authorization-code callback flow. The button stays hidden until the client ID is configured.

### Email

Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM`. Verification and password-reset endpoints use this transport. In production, `AUTH_REQUIRE_VERIFICATION` is forced on, so configure SMTP before launch.

### Object storage

Set `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, and `S3_PUBLIC_URL`. Uploads use short-lived presigned PUT URLs. Configure bucket CORS for your site origin and allow `PUT` and `GET`.

### Video delivery

Add licensed HLS or DASH URLs through the admin catalogue editors. Playback follows this flow:

1. The client requests `/api/playback/session` for a title, episode, channel, or event.
2. The server checks authentication, plan entitlement, publication state, and country availability.
3. The server returns a short-lived signed playback token.
4. The stream endpoint verifies the token and redirects to the origin/manifest URL.

This keeps raw stream URLs out of public catalogue responses. It is **not DRM**. For premium studios, integrate a DRM provider (Widevine/FairPlay/PlayReady) and a licensed CDN.

---

## Project layout

```text
server/
  app.ts            Express app, security middleware, SPA serving
  config.ts         Environment validation
  db.ts             Mongoose connection
  models.ts         Users, profiles, media, channels, events, plans,
                    subscriptions, transactions, progress, notifications,
                    support tickets, banners, promos, ads
  lib/              Auth, HTTP helpers, mailer
  routes/           auth, catalog, playback, user, subscriptions, support, admin
  seed.ts           Demo catalogue and initial admin
  import-iptv.ts    Free-TV/IPTV public-channel importer
  app.test.ts       API integration tests
src/
  components/       Navbar, Hero, cards, player, search, guards, feedback
  context/          Session and app state
  pages/            Storefront, account, admin, support, legal
  lib/api.ts        Fetch wrapper
  types.ts          Shared client types
```

---

## Security notes

- Passwords are hashed with bcrypt (cost 12).
- Sessions are JWTs in `httpOnly`, `sameSite=lax` cookies.
- State-changing requests from a different origin are rejected.
- Helmet, compression, JSON body limits, and route-level rate limits are enabled.
- Zod validates request bodies and query parameters.
- Admin routes require explicit roles.
- Playback URLs are issued server-side after an entitlement check.
- Production startup refuses to run without `MONGODB_URI`, `JWT_SECRET`, and `STREAM_SECRET`.

Before launch, also add:

- CSRF tokens if you change cookie policy to `sameSite=none`
- A shared rate-limit store (Redis) for multi-instance deployments
- Centralised audit logging and alerting
- Backups, monitoring, and a secrets manager
- A formal content-rights and takedown process

---

## Honest limitations

- Catalogue, sports events, EPG, and artwork are demo data. Titles are fictional.
- Public test streams are used for the demo catalogue and are labelled as demo content.
- Live TV can be populated from the public Free-TV/IPTV catalogue. Those streams are publicly available free broadcasts, not licensed by Playbeat; availability varies by region and the broadcaster retains all rights.
- No licensed film, sports, or premium channel rights are included.
- DRM, geo-blocking enforcement beyond stored country lists, and CDN signing are not included.
- Stripe, SMTP, Google, and S3 flows require your own credentials; they have been code-verified but not exercised against live accounts in this repository.
- EPG data is static seed data, not a live schedule feed.
- The UI is English-first; the data model and copy include multiple languages but full localisation is not complete.
#   d i g i t a l w o r l d  
 