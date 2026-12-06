# Anime-MD + Web Pairing — Integration

## Will it work with Anime-MD?
YES — as a **separate** pairing service (Next.js).

- Website user enters number → `POST /api/pair` → Baileys issues pairing code
- User links device in WhatsApp
- Creds land in `web-pairing/sessions/web-pairing/<id>/` (useMultiFileAuthState)
- Bot (Anime-MD) loads sessions from `ANIME-MD-ULTIMATE/Session/` (and Telegram under `Session/telegram-pairings/...`)

**Never** run the web-pairing socket and the bot on the **same** session folder at the same time (WhatsApp `connectionReplaced`).

## Architecture
```
[Browser / Panel] → Next.js web-pairing
                      POST /api/pair { country, number }
                      GET  /api/pair/:id
                      sessions/web-pairing/<id>/creds.json
                              │
                              │  (after linked: copy or share path)
                              ▼
                    Anime-MD bot  Session/  or multi-user path
```

## Deploy (two processes)
1. **Bot panel host**
   ```bash
   cd ANIME-MD-ULTIMATE && npm install && npm start
   ```
2. **Web pairing host** (same machine or separate)
   ```bash
   cd web-pairing
   cp .env.example .env
   # set DATABASE_URL if you want stats counters (optional — health works without DB)
   # set ALLOWED_ORIGINS=https://your-panel-domain
   # set SESSION_DIR=/absolute/path/to/web-pairing/sessions/web-pairing
   npm install
   npm run build && npm start
   ```

## Import a web-paired session into the bot
After status becomes `connected`:

```bash
node ANIME-MD-ULTIMATE/scripts/import-web-session.js <session-id>
# or
node ANIME-MD-ULTIMATE/scripts/import-web-session.js --latest
```

This copies `web-pairing/sessions/web-pairing/<id>/*` → `ANIME-MD-ULTIMATE/Session/` (primary)  
or with `--multi <ownerId> <number>` into Telegram-style multi path.

Then **stop web-pairing socket for that id** (or whole service) and restart the bot.

## API for your panel / website
| Method | Path | Body | Result |
|--------|------|------|--------|
| POST | `/api/pair` | `{ "country":"PK", "number":"3001234567" }` | `202 { attempt: { id, status, code?, ... } }` |
| GET | `/api/pair/:id` | — | current attempt status + code when ready |
| POST | `/api/presence` | heartbeat | live visitor count |
| GET | `/api/stats` | — | counters |
| GET | `/api/stats/stream` | SSE | live stats |
| GET | `/api/health` | — | liveness |

Country = ISO-2 (PK, IN, US…). Number = national digits without country code (or full — parser accepts both).

## CORS
Set `ALLOWED_ORIGINS=https://your-frontend.com` in web-pairing `.env` so the panel can call the API.

## Bot-side pairing (unchanged)
- Telegram: config.cjs `telegram.botToken` + `ownerIds` (already set in this zip)
- WhatsApp command: `.pair <number>` via `plugins/General/pair.js`
- Web pairing does **not** replace those; it is an extra public website entry point

## Safety
- Rate limits + cooldown per phone/IP in manager
- Do not expose SESSION_DIR publicly
- PostgreSQL only needed for persistent public counters; pairing works without it
