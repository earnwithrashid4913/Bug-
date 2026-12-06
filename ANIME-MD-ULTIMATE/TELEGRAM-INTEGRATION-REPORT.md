# ANIME-MD ULTIMATE — Telegram Pairing Integration Report

Date: 2026-11-16  
Target: ANIME-MD-ULTIMATE-FINAL (Telegram pairing restored)

## Objective

Integrate the **original Anime-MD Telegram pairing system** into ANIME-MD ULTIMATE without rebuilding Ultimate or replacing Anime-MD architecture / plugins / primary Baileys client.

## Source projects audited

1. ANIME-MD ULTIMATE (current main) — ESM, Toxic layout, Baileys fork `github:xhclintohn/Baileys#test`, session via SESSION env / session.json / Session/.
2. AnimeMD-PluginSystem-Updated-3 (original) — CommonJS, full Telegram controller + multi-session pairing manager.

## Dependency / integration map

```
telegram/bridge.js (ESM)
  └─ createRequire → telegram/config.cjs
  └─ createRequire → telegram/from-anime-md/telegram-controller.cjs
        ├─ anime-library.cjs, presentation.cjs, pairing-number.cjs
        ├─ premium.cjs → config.cjs
        ├─ menu.cjs → config.cjs
        ├─ session-status.cjs → pairing-number.cjs
        └─ security.cjs → config.cjs
  └─ createRequire → telegram/from-anime-md/telegram-controllers.cjs
        ├─ premium.cjs, telegram-controller.cjs
  └─ createRequire → telegram/from-anime-md/telegram-pairing-manager.cjs
        ├─ @whiskeysockets/baileys, pino, @hapi/boom
        ├─ telegram-controller.cjs, pairing-number.cjs, cache.cjs, session-status.cjs
```

Ultimate `index.js` calls `startTelegramPairing()` after `startToxic()` inside try/catch so Telegram never takes down WhatsApp.

## Files transferred (from original)

- telegram-controller, telegram-pairing-manager, telegram-controllers, session-status, session
- pairing-number, cache, premium, presentation, menu, anime-library, security

All stored as `.cjs` under `telegram/from-anime-md/` (Ultimate is `"type":"module"`).

## Files added / modified

| Path | Change |
|------|--------|
| telegram/bridge.js | NEW — ESM bridge, retry, isolation |
| telegram/config.cjs | NEW — env-only config |
| telegram/from-anime-md/*.cjs | NEW/refresh — original modules + require path fixes |
| telegram/README.md | UPDATED — enable instructions |
| .env.telegram.example | NEW |
| index.js | HOOK only — safe dynamic import of bridge after startToxic |
| TELEGRAM-INTEGRATION-REPORT.md | NEW |

## Compatibility changes

1. **ESM vs CJS**: pairing stack kept as CommonJS (`.cjs`); bridge uses `createRequire`.
2. **libphonenumber-js**: not in Ultimate deps — anime-library phone parse stubbed with digit check (pairing-number remains authoritative for pairing).
3. **Config**: original `config.js` secrets replaced with env vars (`TELEGRAM_*`).
4. **Baileys**: pairing manager uses Ultimate's installed `@whiskeysockets/baileys` (same package). Own sockets for pairing codes (required by Baileys `requestPairingCode`); does not replace Ultimate primary socket.
5. **onSocket**: does not attach original Anime-MD message handlers (those depend on original handleMessage). Paired sessions persist under `Session/telegram-pairings/`. Ultimate plugins continue on the primary Toxic client.

## Original pairing feature checklist

| Feature | Status |
|---------|--------|
| Telegram bot init (long-poll) | PRESERVED (bridge) |
| Owner authorization (ownerIds) | PRESERVED |
| Controller store | PRESERVED |
| /start + dashboard UI boxes | PRESERVED |
| Guided single-message pairing flow | PRESERVED |
| requestPairingCode via real Baileys | PRESERVED |
| Multi-session isolation per Telegram owner | PRESERVED |
| Session restore after restart | PRESERVED (manager.restore) |
| Public mode / premium-only flags | PRESERVED (env) |
| Required channels membership checks | PRESERVED (optional env JSON) |
| Session stop / restart from Telegram | PRESERVED |
| Code expiry notifications | PRESERVED |
| Connect / disconnect notifications | PRESERVED |
| Isolated sockets under telegram-pairings/ | PRESERVED |
| Anime library on-connect delivery | PRESERVED (optional, needs API config) |
| Original message pipeline on paired sockets | ADAPTED — not wired to Ultimate plugins (would require original handleMessage). Primary Ultimate client unchanged. |

## Ultimate regression (static)

| Area | Status |
|------|--------|
| index.js syntax | PASS (`node --check`) |
| Plugin tree untouched | PASS (no plugin files modified) |
| Features / handlers / database | PASS (untouched) |
| package.json deps | PASS (no forced upgrades) |
| Auth / SESSION flow | PASS (untouched) |
| Hosting files (Procfile, app.json, ecosystem) | PASS (untouched) |
| Telegram bridge isolation | PASS (try/catch + disabled default) |

## Live tests

| Test | Status |
|------|--------|
| CJS module load (config, pairing-number, cache, session-status, premium, security, menu, anime-library, controllers) | PASS |
| telegram-controller / pairing-manager load | DEPENDS ON full `npm install` (pino, baileys, boom) |
| Telegram bot start with real token | NOT TESTED (no token in environment) |
| Pairing code generation vs WhatsApp | NOT TESTED (no live WA + Telegram) |
| Session restore after process restart | NOT TESTED (requires live pair) |
| Ultimate `.menu` / plugins after hook | NOT TESTED live (syntax + structure PASS) |

## Known limitations

1. Live pairing requires real `TELEGRAM_BOT_TOKEN` and `TELEGRAM_OWNER_IDS` plus network to api.telegram.org and WhatsApp.
2. Paired secondary sockets do not auto-run Ultimate plugin commandHandler; they establish and hold sessions. Primary Ultimate session remains SESSION/session.json driven.
3. Menu pages in Telegram list original Anime-MD command categories, not a live scan of Ultimate's 223 plugins.
4. npm install must complete on the host before first Telegram start (`pino`, `@hapi/boom`, Baileys).

## Deployment

```bash
cd ANIME-MD-ULTIMATE
npm install
export TELEGRAM_ENABLED=true
export TELEGRAM_BOT_TOKEN=...
export TELEGRAM_OWNER_IDS=...
npm start
```

Pterodactyl / Railway / Heroku: set the same env vars in the panel. No code change required for hosting files.

## Acceptance vs brief

1. Original Telegram pairing integrated — YES (modules + bridge + hook)
2. Commands/callbacks present — YES (controller intact)
3. Pairing uses Baileys from Ultimate install — YES
4. Session handling under telegram-pairings — YES
5. Restart restore path present — YES (manager.restore)
6. Ultimate plugins intact — YES
7. No module import errors in checked modules — YES (syntax + load of support graph)
8. Startup safe when Telegram disabled — YES
9. README / env example updated — YES
10. Live Telegram↔WhatsApp pair — NOT TESTED (credentials unavailable)

