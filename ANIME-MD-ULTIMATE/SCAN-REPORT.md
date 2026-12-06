# ANIME-MD Web Pairing — Full Scan Report

Scanned: `AnimeMD_ULTIMATE_WITH_WEBPAIR.zip` (526 entries, 2.8 MB)
Extracted to: `ANIME-MD-ULTIMATE/` (bot) + `web-pairing/` (Next.js web pairing app, repo root)
Compared against: the live bot in this repo (CommonJS `Anime-MD`, `system/lib/telegram-pairing-manager.js`)

## Verdict

| Question | Answer |
|---|---|
| Bot `.pair` / Telegram pairing working? | **Yes** — the pairing engine in the zip is the same engine the bot already has (1395 vs 1393 lines, only `require` extensions and one extra `authDir` field differ). |
| Web pairing (website) working with the bot? | **Partly** — the Next.js app *is* in the zip (`web-pairing/`, now at repo root) and pairs numbers, but it is a separate service: same-session concurrency rules apply, see §1. |
| Can the zip be dropped into this bot? | **No** — ESM bundle vs CommonJS bot, different folder layout, different Baileys package. |
| Same session folder safe for both? | **No** — one Baileys socket per credential set (`connectionReplaced`). |

## 1. The web-pairing service (correction: it IS in the zip)

Earlier revisions of this report said the web-pairing site was missing. That was wrong: the zip's
root contains `web-pairing/` — a complete Next.js 16 app — plus `INTEGRATION-WEB-PAIRING.md`.
An earlier extraction copied only `ANIME-MD-ULTIMATE/`, so the site looked absent. It is now at the
repo root as `web-pairing/` (37 files), next to `ANIME-MD-ULTIMATE/`.

What it provides:

- `src/app/api/pair/route.ts` → `POST /api/pair` (start pairing, returns a code)
- `src/app/api/pair/[id]/route.ts` → `GET` status / `DELETE` cancel
- `src/app/api/presence/route.ts`, `src/app/api/stats{,/stream}/route.ts` → visitor + pairing counters (SSE)
- `src/app/api/health/route.ts` → liveness (DB check non-fatal)
- `src/server/pairing/manager.ts` → one Baileys socket per attempt, `starting → code_ready → linking →
  connected`, per-number/IP cooldowns, caps, reconnect, restore on boot
- `src/proxy.ts` → CSP/security headers + strict CORS via `ALLOWED_ORIGINS`
- `src/server/stats.ts` + `src/db/schema.ts` → optional PostgreSQL counters (`DATABASE_URL`)
- Config: `SESSION_DIR` (default `./sessions/web-pairing`), `ALLOWED_ORIGINS`, `MAX_ACTIVE_PAIRINGS`, …
  all in `.env.example`

Gaps found in the shipped folder:

- `src/components/Hero.tsx` references `/images/hero.jpg`, but the zip has no `public/` folder →
  that image 404s (page still renders, background just missing).
- No `package-lock.json` and no Drizzle migrations; `npm install` resolves fresh.
- `scripts/import-web-session.js` reads `../web-pairing/sessions/web-pairing/<id>`, which now resolves
  correctly because `web-pairing/` is a sibling of `ANIME-MD-ULTIMATE/` at the repo root.
- Baileys here is `^7.0.0` (ESM); the bot uses `7.0.0-rc14` (CommonJS). Sessions are compatible
  files, but never run both sockets on one credential set (`connectionReplaced`).

## 2. Architecture mismatch (zip vs this bot)

| | Zip (`ANIME-MD-ULTIMATE`) | This bot |
|---|---|---|
| Module system | ESM (`"type": "module"`) | CommonJS (`"type": "commonjs"`) |
| Commands | `plugins/<Category>/*.js` (321 files) | `commands/*.js` + `system/handler.js` (141 registered commands) |
| Pairing manager | `telegram/from-anime-md/telegram-pairing-manager.cjs` | `system/lib/telegram-pairing-manager.js` |
| Config | `config.cjs` + ESM `config.js` facade | `config.js` |
| WhatsApp `.pair` command | `plugins/General/pair.js` (delegates to the manager) | not present — only `pairing`/`tgpair` → Telegram link |
| Baileys | `@itsliaaa/baileys@latest` alias + `github:xhclintohn/Baileys#test` | `@whiskeysockets/baileys@7.0.0-rc14` |
| Node engine | `>=22.0.0` | `>=20.9` |
| Session dir | `./Session` (capital S) | `./session` (lowercase) |

Dropping `plugins/General/pair.js` into this bot will not load: the bot's loader does not scan
`plugins/`, and the file is ESM while the bot runs CommonJS.

## 3. Case-sensitive session path bug

- Bot config: `authDir: './session'`
- Zip config/`pair.js`/`import-web-session.js`: `Session/` (capital S)

On Linux these are two different directories. An imported web-paired session copied to
`Session/` would never be picked up by this bot, which reads `session/`.

## 4. Session ownership / single socket rule

A WhatsApp credential set can only be used by one live Baileys socket. The documented flow is:

1. Web pairing issues a code and keeps its socket alive.
2. Session becomes `connected`.
3. Copy creds into the bot's auth dir **and stop the web-pairing socket for that id**.
4. Restart the bot.

Running the web service and the bot on the same creds at the same time gives
`connectionReplaced` / logout loops. This is correctly documented, but it means web pairing is
"pair then hand over", not "live multi-user dashboard".

## 5. What actually works

- Pairing engine is sound: real `sock.requestPairingCode()`, per-number locks, socket budget,
  bounded queue, cooldowns, TTL cleanup, reconnect backoff. Identical in both trees.
- Telegram pairing path is already live in this bot (`/pair` via `system/lib/telegram-controller.js`).
- `plugins/General/pair.js` shows how a WhatsApp-side `.pair` command would call the same manager.

## 6. Security findings (act on these)

Hardcoded live credentials inside the zip, which is already committed publicly to this repo:

1. `config.cjs` — real Telegram bot token (`<REDACTED>`). **Rotate via BotFather now.**
2. `plugins/Downloads/image.js` and `plugins/Search/google.js` — Google API key
   (`<REDACTED>`) used inline in request URLs. **Rotate/restrict it.**
3. `cookies.txt` — exported YouTube session cookies. Not committed here (see `.gitignore`); keep it out of Git.
4. `keys.js` — obfuscated 87 KB module exporting `GROQ_API_KEYS`, `GITHUB_TOKEN`, `TOXIC_API_KEY`,
   `TOXIC_API_FALLBACK`. No network calls in it, but it ships real keys. Excluded from Git here;
   use `keys.example.js`.
5. `session.json` contains only a placeholder, no live session.

## 7. Other defects

- `Procfile` in the zip runs `node patch-baileys.js && node index.js`, but only
  `patch-baileys.js.disabled` exists → deploy command fails as written.
- `keep-alive.js` is a bare restart loop (spawns `index.js`, respawns on exit). Fine for a panel,
  wrong for Docker/Heroku (double process).
- `package.json` mixes `@whiskeysockets/baileys` aliased to a third-party fork — not compatible
  with this bot's `7.0.0-rc14`.
- `session.json` + `config.session.sessionString` flow is unused by this bot, which uses
  `authDir` + optional `SESSION_ID`.

## 8. To run web pairing

1. `cd web-pairing && cp .env.example .env`, set `DATABASE_URL` (optional), `ALLOWED_ORIGINS`,
   `SESSION_DIR` (outside the web root), then `npm install && npm run build && npm start`.
   Add `public/images/hero.jpg` if the hero background is wanted.
2. Reuse the existing manager logic (lift `system/lib/telegram-pairing-manager.js` into a shared
   module) so web, Telegram and WhatsApp all issue codes through one engine.
3. On `connected`: copy creds into the bot's `config.authDir` (`./session`), close the web socket,
   restart the bot. Do not point both at one folder.
4. Keep the bot's `.pair` out of the web path; add a `.pair` command to `commands/` only if wanted.
5. Move every credential to environment variables (`.env` is already gitignored).
