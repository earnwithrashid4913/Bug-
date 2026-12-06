# ✦ 𝘼𝙉𝙄𝙈𝙀-𝙈𝘿 ✦ — Audit Report (GOATS MODS)

## Identity

| Key | Value |
|-----|--------|
| PROJECT_NAME | ✦ 𝘼𝙉𝙄𝙈𝙀-𝙈𝘿 ✦ |
| BOT_NAME | Anime-MD |
| WATERMARK | Powerd by GoatsMods |
| Central module | `lib/brand.js` |

### Removed / replaced branding (sample classes)

- Toxic-MD / TOXIC-MD / ToxicAgent → Anime-MD / AnimeAgent
- xh_clinton / xhclinton → GOATS MODS
- F!xa / Only F!xa Dev Community → GOATS MODS
- nyxtech hosting ads → neutral placeholders
- Hardcoded upstream admin `254114885159` (prior builds) — not auto-sudo

Third-party licenses / Baileys attribution left intact where required.

## Critical logic fixes

### Owner / bot-number self-commands

**Root cause:** `messages.upsert` dropped `deviceSentMessage` entirely. Commands typed on the phone (bot account) often arrive wrapped in `deviceSentMessage`, so they never reached the command handler.

**Fix:** Unwrap `deviceSentMessage.message` instead of ignoring it. Keep protocolMessage / senderKeyDistributionMessage filtered. `fromMe` still requires a real prefix (or button reply) to avoid reply-loops. `Owner` includes validated `fromMe` + sudo + env owner.

### Duplicate responses (e.g. double `.play`)

**Causes addressed:**

1. Upsert listener rebound on reconnect without clearing → single-bind guard `client._animeUpsertBound` + removeAllListeners before re-bind.
2. Dedup key now `jid|id|fromMe`.
3. `.play` / `.alldl` short in-flight locks (8s) per chat+query.

### Groups / @lid

- Group JID no longer replaced by `remoteJidAlt`.
- Prefer `participantAlt` / `remoteJidAlt` phone JIDs over `@lid`.
- sendMessage wrapper refuses unresolved `@lid` targets.

### Pairing / session

- `fetchLatestWaWebVersion` + fallback.
- Corrupt/unregistered Session cleared before new pairing code.
- Telegram promote copies creds to main `Session/` and suspends pairing socket (avoids 440 REPLACED).

## Menu UI

`plugins/General/menu.js` rebuilt:

- Header with project name, account, runtime, dynamic plugin count
- `.menu <search>` live filter over commands + aliases
- Dynamic category counts (not hardcoded 828)
- Image header when `media/anime-md-logo.png` exists
- Buttons / text fallbacks for device limits
- Footer: Powerd by GoatsMods

## Security

- Telegram bot tokens in `config.js` / `config.cjs` redacted to placeholders in this ZIP — **rotate any token that was previously committed or shared**.
- Prefer env vars for secrets.
- Eval / shell remain owner-gated (existing behavior).

## Tests

| Check | Result |
|-------|--------|
| Syntax `menu.js` / `play.js` / `alldl.js` | PASS (node --check) |
| Brand module present | PASS |
| Plugin loader try/catch | PASS (existing) |
| deviceSentMessage unwrap | PASS (code review) |
| Upsert single-bind | PASS (code review) |
| Live WhatsApp pair | NOT TESTED (no live credentials in CI) |
| Live Telegram | NOT TESTED |
| Full plugin runtime | NOT TESTED |

## Changed areas (high level)

- `lib/brand.js` (new)
- `index.js` (unwrap, dedup, upsert bind, version/pairing prior)
- `src/toxic.js` (fromMe/owner/LID)
- `handlers/smsg.js` (group sender / footer)
- `plugins/General/menu.js` (UI)
- `plugins/Downloads/play.js`, `alldl.js`
- `telegram/bridge.js`, pairing manager snapshot `authDir`
- Broad branding sweep across plugins/features/docs
- `README.md`, `.env.example`, `AUDIT-REPORT.md`

## Remaining limitations

- WhatsApp does not support arbitrary HTML/CSS UIs in normal chats; menu uses image + buttons/lists.
- Some upstream internal names (`toxicConnect`, `isToxicHosting`) kept for API compatibility — not user-facing.
- Baileys dependency remains the project fork `github:xhclintohn/Baileys#test` required for ButtonV2 patches.

## 2026-11-17 Group Admin + Public Mode Fix

- Public/Private mode gate in `src/toxic.js` made explicit so `public` always allows non-owners.
- Early `client.public` filter in `index.js` relaxed (mode handled in toxic).
- `plugins/Settings/mode.js` rewritten → image UI with exact caption style + LOGO_URL.
- New consolidated `plugins/Groups/group_admin.js` (kick/add/promote/demote/mute/unmute/tagall/hidetag/linkgc/revoke/gcstatus) with admin+bot-admin checks and branded image replies.
- Old conflicting group command files renamed to `.bak` (still present, not loaded).
- Branding: PROJECT_NAME `✦ 𝘼𝙉𝙄𝙈𝙀-𝙈𝘿 ✦`, footer `> Powerd by GoatsMods`, LOGO_URL set.
