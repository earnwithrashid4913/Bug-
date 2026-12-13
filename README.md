# ✦ 𝘼𝙉𝙄𝙈𝙀-𝙈𝘿 ✦

**ANIME-MD** · ★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔁𝔄 ★
𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖

Anime-themed WhatsApp multi-device bot (Baileys). Includes Telegram pairing, recursive plugins, downloads, AI, groups, and owner tools.

## Requirements

- Node.js ≥ 22
- ffmpeg on PATH (or `@ffmpeg-installer/ffmpeg`)
- yt-dlp on PATH (for `.play` fallback)
- Optional: `cookies.txt` (Netscape) in project root for YouTube

## Install

```bash
npm install
# package.json already aliases @whiskeysockets/baileys to the fork this bot uses.
```

## Configuration

Copy env-style settings:

```bash
export OWNER_NUMBER=92xxxxxxxxxx   # digits only, country code
export PREFIX=.
export BOTNAME=Anime-MD
export TELEGRAM_ENABLED=true
export TELEGRAM_BOT_TOKEN=your_token
export TELEGRAM_OWNER_IDS=123456789
export PORT=3000
```

Or edit `config.js` / `config.cjs` (do **not** commit real tokens).

## Start

```bash
npm start
```

Pair via Telegram bot or set `OWNER_NUMBER` for pairing-code flow. Session files live in `Session/`.

## Identity

- Project: **✦ 𝘼𝙉𝙄𝙈𝙀-𝙈𝘿 ✦**
- Brand: **Anime-MD**
- Footer: **★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔁𝔄 ★** / **𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖**
- Central config: `lib/brand.js`

## Health

HTTP `GET /health` for uptime checks (keep-alive friendly).
