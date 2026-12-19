# ✦ 𝘼𝙉𝙄𝙈𝙀-𝙈𝘿 ✦

**ANIME-MD** · ★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔁𝔄 ★
𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖

Anime-themed WhatsApp multi-device bot (Baileys). Includes Telegram pairing, internal `.pair` pairing, optional web pairing, recursive plugins, downloads, AI, groups, and owner tools.

## Requirements

- Node.js ≥ 22
- FFmpeg (`@ffmpeg-installer/ffmpeg` is installed with the dependencies)
- yt-dlp (auto-downloaded to `database/bin/` when missing, or set `YTDLP_BIN`)
- Optional: `cookies.txt` (Netscape format) in the project root for YouTube

## Install

```bash
npm install
# package.json already aliases @whiskeysockets/baileys to the fork this bot uses.
```

## Configuration

```bash
export OWNER_NUMBER=92xxxxxxxxxx   # digits only, country code
export PREFIX=.
export BOTNAME=Anime-MD
export TELEGRAM_ENABLED=true
export TELEGRAM_BOT_TOKEN=your_token
export TELEGRAM_OWNER_IDS=123456789
export PORT=3000
# Authorized Netscape cookies for local yt-dlp (.play / .video)
export YTDLP_COOKIES_FILE=/path/to/cookies.txt   # or place cookies.txt in the project root
```

Or edit `config.js` / `config.cjs` (do **not** commit real tokens).

## Media (.play / .video)

- Downloads run locally through yt-dlp and FFmpeg. No public download API is the primary path.
- Cookies are read from `YTDLP_COOKIES_FILE` / `COOKIES_FILE` / `COOKIES_PATH` or `cookies.txt`.
- Cookies are never hardcoded, logged, or sent to third-party APIs.
- Audio is normalized to AAC/M4A. Video is normalized to H.264 + AAC MP4 with faststart.
- Missing, invalid or expired cookies produce a clear error message.
- Temporary files are removed after each request.

## Start

```bash
npm start
```

Pair via Telegram bot, the internal pairing system (`OWNER_NUMBER` / `PAIRING_NUMBER` env), or the optional Web Pairing app in `web-pairing/`. Session files live in `Session/`.

## Identity

- Project: **✦ 𝘼𝙉𝙄𝙈𝙀-𝙈𝘿 ✦**
- Brand: **Anime-MD**
- Footer: **★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔁𝔄 ★** / **𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖**
- Central config: `lib/brand.js`
- Shared theme: `lib/theme.js`
- Bot entry: `index.js` (message pipeline: `src/anime.js`)

## Health

HTTP `GET /health` returns live status: `{ "status": "ok", "uptime": ..., "sockets": N }`.
