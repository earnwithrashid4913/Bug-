# ANIME-MD Web Pairing — Architecture, Deployment & Testing

## Important: audit scope
The ANIME-MD ULTIMATE ZIP (`index.js`, `plugins/General/pair.js`, `telegram/…`, `lib/WABuilder.js`) was **not present** in
the build workspace, so nothing could be audited or modified. This is a **standalone service** and touches no bot
code, menu, `.pair` command or Telegram pairing. The Baileys API was verified from the installed package
(`@whiskeysockets/baileys` 7.0.0, ESM): `sock.requestPairingCode(phone)`; after the user enters the code WhatsApp closes
the socket with `restartRequired (515)` and the socket is reopened on the same auth state (implemented).

Sessions are saved with Baileys `useMultiFileAuthState` in `SESSION_DIR/<id>/`. The bot can use them by pointing its
session loader at one of those folders — **but never run the bot and this service on the same session at the same
time** (WhatsApp would report `connectionReplaced`).

## Files
New: `src/server/{config,http,rate-limit,phone,stats,snapshot}.ts`, `src/server/pairing/manager.ts`,
`src/proxy.ts`, `src/instrumentation.ts`, `src/app/api/{pair,pair/[id],presence,stats,stats/stream}/route.ts`,
`src/components/*`, `src/lib/{api,types}.ts`, `public/images/hero.jpg`, `.env.example`, `docs/WEB-PAIRING.md`.
Modified (template files): `src/app/{page,layout}.tsx`, `src/app/globals.css`, `src/app/api/health/route.ts`
(DB check made non-fatal), `src/db/schema.ts` (2 counter tables), `next.config.ts` (external Baileys).

## Backend architecture
- `pairing/manager.ts` — single in-process manager (globalThis singleton, no duplicate sockets). One Baileys socket per
  attempt. State machine: `starting → code_ready → linking → connected` (`failed | expired | cancelled | disconnected`).
  The code is requested on Baileys' first `qr` event (socket handshake ready). Success is only reported on
  `connection: "open"`. Dedupe per number, per-phone cooldown, per-IP and global concurrency caps, timeouts, cleanup of
  sockets/timers/temp folders, reconnect with back-off for linked sessions, restore on boot (`instrumentation.ts`).
- `stats.ts` / `snapshot.ts` — presence (random browser id, 60 s inactivity timeout, bot UAs ignored), PostgreSQL counters,
  one shared timer broadcasting SSE snapshots (`/api/stats/stream`), polling fallback (`/api/stats`).
- `proxy.ts` — security headers/CSP and strict CORS (`ALLOWED_ORIGINS`).

## API
| Method | Path | Purpose |
|---|---|---|
| POST | `/api/pair` `{country:"IN",number:"98765…"}` | start pairing → 202 `{attempt}` |
| GET | `/api/pair/:id` | status (`code` only while `code_ready`) |
| DELETE | `/api/pair/:id` | cancel |
| POST | `/api/presence` `{id}` | visitor heartbeat |
| GET | `/api/stats`, `/api/stats/stream` | aggregated stats (JSON / SSE) |
| GET | `/api/health` | liveness |

Errors: `{ok:false,error:{code,message,retryAfterSec?}}` — codes include `INVALID_NUMBER`, `UNSUPPORTED_COUNTRY`,
`PAIRING_IN_PROGRESS`, `ALREADY_LINKED`, `COOLDOWN`, `RATE_LIMITED`, `BUSY`.

## Pterodactyl deployment
1. Node.js 20+ egg (22 recommended). Upload the project, run `npm install && npm run build`.
2. Startup command: `npx next start -H 0.0.0.0 -p ${SERVER_PORT}` (binds 0.0.0.0 on the allocated port).
3. Set env vars from `.env.example`. Persist `SESSION_DIR` (it lives in the server's file volume — do not delete it on reinstall).
4. PostgreSQL is optional: without `DATABASE_URL`, pairing works and visitor/pairing totals show "Unavailable".
   Create a Pterodactyl database (or external Postgres) and run `npx drizzle-kit push` once to create the 2 tables.
5. Put a reverse proxy/domain in front (so `x-forwarded-for` is set for rate limiting) and use HTTPS.

**Vercel split (optional):** Vercel cannot hold persistent Baileys sockets. Host the whole app on Pterodactyl; if you
also want a Vercel frontend, deploy this project there with `NEXT_PUBLIC_API_BASE_URL=https://your-panel-domain` and set
`ALLOWED_ORIGINS=https://your-site.vercel.app` on the Pterodactyl backend. Pairing/stats always run on Pterodactyl.

## Testing
- Website: open `/`, check mobile/desktop, submit invalid numbers (client + server errors), stop the server to see "Server offline".
- API: `curl -X POST /api/pair -H 'content-type: application/json' -d '{"country":"ZZ","number":"1"}'` → 400.
  Five requests in 10 min from one IP → 429; same number twice within 60 s → 429 `COOLDOWN`.
- Real pairing: use **your own** authorised WhatsApp number, enter the code under Linked devices. The page shows
  success only after `connected`. Check `SESSION_DIR` contains `<id>/creds.json` afterwards.
- Dashboard: open the site in two browsers; "Active users" updates within seconds and drops ~60 s after closing a tab.

## Known limitations
- Rate limits/presence are in-memory (single process; reset on restart). Counters persist in PostgreSQL.
- The pairing hand-off to the bot is by shared session folder; no bot code was available to integrate with.
- A real WhatsApp link was not performed by the developer (needs an authorised phone).
