# ANIME-MD ULTIMATE — Migration Report

## Architecture decision

| Item | Choice |
|------|--------|
| Primary structure | Anime-MD (plugins by category, features/, handlers/, database/, patch-baileys, hosting files) |
| Identity | Anime-MD / GOATS MODS |
| Pairing | Anime-MD Telegram modules **preserved** under `telegram/from-anime-md/` |
| NSFW | **Excluded** (folder removed) |

## Successfully transferred

- Toxic folder layout: `plugins/*`, `features/`, `handlers/`, `lib/`, `database/`, `auth/`, `config/`, `src/`, `utils/`, `Langs/`, `public/`
- package.json / Procfile / app.json / ecosystem / railway / patch-baileys
- Rebrand: package name `anime-md`, version `2.0.0-ultimate`, default `BOTNAME=Anime-MD`, connection handler strings
- Custom plugins: `plugins/Groups/gcstatus.js`, `plugins/Downloads/play.js` (Toxic `export default { run }` shape)
- Telegram pairing **source modules** from Anime-MD PluginSystem
- README with Anime-MD logo path `media/anime-md-logo.png`

## Adapted

- Plugin interface for gcstatus/play → Toxic context `{ client, m, args, text }`
- Branding replacements in key handler files (not every menu string in every plugin — many still say Toxic in body text until a full string pass)

## Excluded / limited

| Item | Reason |
|------|--------|
| NSFW plugins | Policy / safety |
| Full in-process Telegram merge into `index.js` | Entry obfuscated; staged modules + integration guide instead of blind patch |
| Claiming every upstream plugin “tested live” | No live WhatsApp session in this build environment; syntax/structure only |
| Guaranteeing `groupStatusMessageV2` on all clients | Depends on Baileys fork + WhatsApp client |

## Plugins failed testing here

- Live Baileys connection: **not run** (no credentials in CI sandbox)
- Live Telegram pairing: **not run**
- yt-dlp download: requires host binary
- Duplicate command scan: not fully automated against obfuscated loader

## Missing external services

- Telegram bot token / owner IDs
- Any AI API keys used by AI category plugins
- Optional YouTube `cookies.txt`
- Heroku API key only if using Heroku plugins

## Deployment requirements

- Node ≥ 22  
- `npm install` then `npm start`  
- Persistent volume for Session + database  
- yt-dlp + ffmpeg for play  
- Wire Telegram per `telegram/README.md` if pairing is required

## Remaining issues

1. Many upstream plugin UI strings still say “Anime-MD” — run a project-wide replace if pure branding is required in every message.  
2. Obfuscated `index.js` / `toxic.js` hinder transparent audits; prefer maintaining a clear `src/connection.js` over time.  
3. One I/O error possible on `plugins/Coding/run-c++.js` during copy — re-copy from Toxic zip on host if missing.  
4. Full permission audit of every Owner plugin still recommended before public multi-tenant deploy.

## Honest status

This tree is a **structured Ultimate scaffold**: Toxic architecture + Anime-MD identity + preserved pairing sources + ANIME-MD media plugins + hosting docs.  
It is **not** a claim that every plugin was executed against live WhatsApp in this environment. Deploy, set env, wire Telegram, then smoke-test `.menu`, `.gcstatus`, `.play`, pairing.
