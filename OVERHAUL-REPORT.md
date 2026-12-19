# ANIME-MD — Overhaul, Fixes and Verification Report

Date: 2026-12-19
Repository: `earnwithrashid4913/Bug-` (ANIME-MD)

## A. Project structure

- `index.js` — real process entry: Baileys socket(s), HTTP server (`/`, `/health`, `/settings.js`), plugin/DB bootstrap, Telegram bridge start, pairing request flow.
- `src/anime.js` — message pipeline (renamed from `src/toxic.js`): sender/JID/LID resolution, permissions, group metadata, command dispatch, autos.
- `handlers/` — `commandHandler.js` (recursive plugin loader), `smsg.js`, `connectionHandler.js`, `eventHandler.js`.
- `plugins/` — 382 plugin files across AI, Anime, Coding, Downloads, Editing, Effects, General, Groups, Heroku, NSFW, Owner, Privacy, Reactions, Search, Settings, Sports, Utils.
- `lib/` — shared runtime: `brand.js`, **`theme.js` (new)**, `menuHtml.js` (rewritten), `WABuilder.js`, `ytdlpLocal.js` (rewritten), `downloaderChain.js`, `ryuuYt.js`, `animeApi.js` (renamed), `hostPlatform.js`, `channel-helper.js`, `dbBackup.js`, `lidResolver.js`, etc.
- `features/` — auto-replies and moderation features (`animeai.js` renamed from `toxicai.js`, `antiviewonce.js`, `autoai.js`, cleanup, etc.).
- `telegram/` — Telegram pairing bridge + controller/manager (`telegram/from-anime-md/*`).
- `web-pairing/` — independent optional Next.js pairing site (untouched, not auto-started).
- `public/` — ANIME-MD dashboard (black/deep-purple/violet; `/health` socket count).
- `test/` — smoke + new regression tests; `scripts/audit-commands.mjs`.
- `media/` — `anime-md-logo.png`; `database/`, `Session/`, `data/` runtime.

## B. File inventory

See `FILE-INVENTORY.txt` (included in the ZIP) for the full tracked-file list. New files in this change:

- `lib/theme.js` — global premium theme + legacy normalizer + outbound interceptor.
- `test/overhaul-theme-menu.test.mjs`
- `test/overhaul-media.test.mjs`
- `test/overhaul-migration-pairing.test.mjs`
- `test/overhaul-vv-routing.test.mjs`
- `test/overhaul-test-results.txt`
- `OVERHAUL-REPORT.md`

Renamed files: `src/toxic.js → src/anime.js`, `lib/toxicApi.js → lib/animeApi.js`, `features/toxicai.js → features/animeai.js`, `data/toxic-db.json → data/anime-db.json` (runtime file).
Deleted: `lib/nyxApi.js`.

## C. UI/UX changes

- New design system in `lib/theme.js`: black/deep-purple/neon-violet identity, consistent `╭─〔 ✦ ANIME-MD · TITLE 〕` boxes, `│` body, rule line and the exact required footer:
  `★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔵𝔄 ★` / `𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖`.
- `normalizeThemeText()` converts legacy `╭─❏` boxes, the old big menu frame and old footer variants into the new theme at send time, idempotently. Plain text and code output are untouched.
- `installThemeInterceptor()` wraps `client.sendMessage` once; it is installed in `decorateClient()` (primary + linked sockets) so every plugin reply, caption and button label is themed without editing 380+ plugins individually.
- `lib/messageBuilder.js` and `lib/sendInteractive.js` now produce themed messages directly.
- Pairing box template (`themePairing`) and Telegram `codeReadyBox` restyled with real code, number and expiry time.
- Dashboard (`public/`) already uses the premium black/deep-purple/violet design with live socket count.

## D. WebView redesign

- `lib/menuHtml.js` rewritten: animated aurora hero, glassmorphism panels, neon-violet gradients, responsive mobile/desktop layout, reduced-motion support.
- Sections/tabs: **Home**, **Commands**, **Status**, **About** (all buttons work, tested in browser).
- Home: live status (service, connected sockets, uptime), category grid.
- Commands: searchable directory (name/alias/description), All/Categories tabs, category drill-down with Back, each command shows aliases, description, derived Usage and Example lines; tap copies `.command`.
- Status: real WhatsApp connection info (bot JID/number, active sockets, socket numbers) and real server info (uptime ticking locally from snapshot, memory, Node version, platform, PID, hostname, server time, mode, command count, categories, prefix, version).
- About: ANIME-MD description, counts and footer.
- Data is real: `plugins/General/menu.js` collects `global.botSockets` (open + logged-in), `client.user.id`, `process.uptime()`, RSS, Node/platform/PID/hostname, version from `package.json`; no fake stats. Missing values render `—`/`Status snapshot`.
- Still self-contained (no network calls; compatible with `sendHtmlView` in `WABuilder.js`). Size ~27 KB in test (plus optional avatar/logo).

## E. Command test results

- Plugin load: **426 commands loaded, 0 load errors**.
- Static audit (`COMMAND-AUDIT.md`): 382 plugin files, 437 declared names, 0 duplicates, 0 plugins with name but no run.
- `xvideo` bug found: it was in `EXTRA_ALIASES.twtdl` (Twitter/X downloader). Fixed: removed from `twtdl`, mapped `xvideo → video` (safe non-explicit video).
- Legacy `toxic` aliases removed from `start`/`bot`; real commands still win over aliases; `song`, `help`, `ytmp4` real commands preserved.
- Tested with mocks: `play`, `video` (usage + routing), `vv`, `vv2`, `menu`, command registration/aliases, carousel structure.
- Not executed live: all remaining commands (they require APIs/WhatsApp/owner context); they loaded and registered successfully.
- NSFW plugins from upstream were left untouched; no 18+ features were added.

## F. Cookies-based `.play` / `.video`

- `lib/ytdlpLocal.js` rewritten:
  - Cookies: explicit argument → `YTDLP_COOKIES_FILE` → `COOKIES_FILE` → `COOKIES_PATH` → project `cookies.txt` → cwd `cookies.txt`. Netscape validation, size/readability checks, expiry detection. Cookie values are never returned, logged or sent to third-party APIs.
  - Local yt-dlp is the primary and only download path for `.play`/`.video` (no public API dependency). Requests run without shell interpolation.
  - Errors classified: missing/invalid/expired cookies, auth/bot-check, unavailable media, network timeout, unsupported format, file too large, downloader/FFmpeg missing; users get plain messages.
  - FFmpeg: resolved from `FFMPEG_BIN`/`FFMPEG_PATH`/`@ffmpeg-installer/ffmpeg`/PATH.
  - Audio: always normalized to AAC/M4A (`-c:a aac -movflags +faststart`), MP3 fallback; output validated (`-f null -` decode check).
  - Video: always normalized to MP4 with `libx264` (main profile, yuv420p, even dimensions) + AAC, `+faststart`; container `ftyp` header and decode check.
  - Temp dirs are per-request (`mkdtemp`) and always deleted; verified concurrent downloads do not collide.
  - Size limits: 40 MB download / 50 MB audio max; 75 MB download / 80 MB video max.
- `plugins/Downloads/play.js`: uses `ytAudioLocal`, validates non-empty buffer, sends m4a/mp3 buffer via `sendAudioSafe` (fixed filename/mimetype handling). Group carousel and DM-direct behavior preserved.
- `plugins/Downloads/video.js`: uses `ytVideoLocal`, validates non-empty `video/mp4`, sends real buffer with `gifPlayback:false`, optional thumbnail. Group carousel and DM-direct behavior preserved.
- Tests: mocked yt-dlp test verifies `--cookies <path>` argument, normalization, cleanup, concurrency, failure modes. **Real integration** in sandbox (no cookies file): audio downloaded and normalized (3,467,618 bytes M4A), video downloaded and normalized (44,704,604 bytes MP4, verified H.264 + AAC), plugin send payloads captured via mock WhatsApp client. Real WhatsApp upload/playback: **BLOCKED** (no paired WhatsApp session in sandbox).

## G. Carousel regression report

- `utils/buttonHelper.js` and `lib/WABuilder.js` carousel code were **not modified**.
- `play.js`/`video.js` group path still sends one carousel with up to 5 cards, images, titles, durations, and `🎧 Audio` (`<prefix>play <videoId>`) + `🎬 Video` (`<prefix>video <videoId>`) quick replies.
- Test with real `stephtech-ui` + Baileys serialization (mock socket): 5 cards, 2 buttons per card, `carouselMessage` structure and IDs intact — **PASS**.
- Live WhatsApp carousel rendering: **BLOCKED** (no session).
- `.play` audio carousel action and `.video` action dispatch to the same download functions: **PASS** (code + routing test).

## H. DM / group regression report

- DM/group routing code in `src/anime.js` and `index.js` was not rewritten; only identifiers/filenames were migrated.
- Group metadata cache, admin/owner checks, sender/LID resolution, mention/quoted handling, permissions preserved.
- Tested: `play`/`video` no-query response in both DM (`@s.whatsapp.net`) and group (`@g.us`) context returns themed usage in the same chat — **PASS**.
- Group carousel path preserved — **PASS** (mock).
- Live multi-user DM/group execution: **BLOCKED** (no paired WhatsApp session).

## I. `toxic.js → anime.js` migration report

- `git mv src/toxic.js src/anime.js`; implementation preserved.
- Updated references: `index.js` import (`animeHandler`), Telegram bridge `startAnime`, internal `_toxic* → _anime*` globals (index, features, plugins), `startToxic → startAnime` (exported and consumed by Telegram bridge), asset refs `toxic.jpg → media/anime-md-logo.png`, DB path `toxic-db.json → anime-db.json`, `toxicApi.js → animeApi.js`, `toxicai.js → animeai.js`.
- Note: the process entry point is `index.js`; `src/anime.js` is the message pipeline imported by it. Bot starts through `node index.js` and uses the migrated pipeline — **PASS** (startup log, `/health`).
- No stale `src/toxic.js` / `startToxic` / `_toxic*` refs (scan of 491 files — **PASS**).
- `COMMAND-AUDIT.md` regenerated: no name-without-run plugins.

## J. Nyx Tech removal report

- `lib/nyxApi.js` deleted (Nyx base URL/public key, `nyxPlay`, `nyxWormgpt`); grep showed it had no importers.
- Removed Nyx/legacy domain mentions from `CHANGELOG.md`.
- `lib/hostPlatform.js`: ANIME hosting names (`ANIME_HOSTING`, `animehosting`, `isAnimeHosting`), legacy names kept only as compatibility fallbacks.
- `plugins/General/technews.js` uses TechCrunch (not Nyx) and was kept.
- `features/animeai.js` (GitHub AI assistant) kept; command name `toxicai` preserved for compatibility with added `animeai` alias.
- Scan across 491 source/doc files: 0 Nyx references, 0 legacy toxic file/identifier references.

## K. Newsletter integration report

- User's own channel/newsletter integration preserved untouched: `lib/channel-helper.js` (`autoFollowChannels`, `handleNewsletterMessage`), wired in `index.js`; `plugins/Groups/chstatus.js`, `chedit.js`, `chdel.js`, `addjid.js` and `CHANNEL_JID` env preserved.
- No user newsletter identity was modified or removed.

## L. Bugs discovered

1. `.xvideo` alias pointed to the Twitter/X downloader (`twtdl`).
2. `SIGTERM`/`SIGINT` handler registered a backup listener without exiting → process ignored normal stop signals.
3. Legacy UI boxes/footers were hardcoded inconsistently across plugins.
4. `.play`/`.video` depended on third-party download APIs (`ryuu`) and `@distube/ytdl-core`; video output was not normalized for WhatsApp.
5. `lib/ytdlpLocal.js` had no cookies support, no output normalization, and no structured error handling.
6. `.vv`/`.vv2` attempted to download and re-send view-once protected media.
7. Main pairing flow could request a new pairing code on every reconnect, producing duplicate codes.
8. `lib/nyxApi.js` third-party integration carried a hardcoded public key and was unused.
9. `lib/hostPlatform.js` used legacy third-party naming.
10. `sendAudioSafe` always used `.mp3` extension regardless of real mimetype.

## M. Bugs fixed

- `xvideo` rerouted to `video`; removed from Twitter aliases.
- SIGTERM/SIGINT now flush backup and exit (verified: process stops on SIGTERM).
- Global theme normalizer applied to all outbound text/captions/footers; builders updated.
- Cookies-based local yt-dlp pipeline + FFmpeg normalization + validation + cleanup + clear errors.
- `.vv`/`.vv2` no longer bypass view-once privacy; normal quoted media still supported with accurate errors.
- Pairing: real Baileys code preserved; duplicate request guard added (5-minute window per number); confirmed success logged only on real `connection: open`; pairing box redesigned with real code/number/expiry.
- Nyx module removed; branding migrated; user newsletter intact.
- `sendAudioSafe` respects mimetype/extension.
- Watchdog/intervals and socket registry untouched; startup verified clean.

## N. Files modified

62 files changed (see `git diff --stat` / `FILE-INVENTORY.txt`). Main ones:
`index.js`, `src/anime.js`, `lib/theme.js` (new), `lib/menuHtml.js`, `lib/messageBuilder.js`, `lib/sendInteractive.js`, `lib/ytdlpLocal.js`, `lib/sendAudioSafe.js`, `lib/hostPlatform.js`, `lib/animeApi.js`, `lib/dbBackup.js`, `lib/fakeQuoted.js`, `handlers/commandHandler.js`, `handlers/connectionHandler.js`, `handlers/smsg.js`, `features/animeai.js`, `features/autoai.js`, `features/autoreport.js`, `features/cleanup.js`, `plugins/Downloads/play.js`, `plugins/Downloads/video.js`, `plugins/Groups/vv.js`, `plugins/Groups/vv2.js`, `plugins/General/menu.js`, `plugins/Settings/toxicai.js`, `telegram/bridge.js`, `telegram/from-anime-md/telegram-controller.cjs`, `README.md`, `CHANGELOG.md`, `keys.example.js`, plus renamed-global/import updates in ~35 plugin files; deleted `lib/nyxApi.js`.

## O. Tests passed / failed / blocked / not tested

Automated results are saved in `test/overhaul-test-results.txt`.

| Check | Result | Notes |
|---|---|---|
| Syntax check all 486 tracked JS/CJS/MJS (except web-pairing) | PASS (0 failed) | |
| Existing `menu-html-smoke.mjs` | PASS | XSS, footer, size, structure |
| Theme builders + legacy normalization + interceptor | PASS | mocked client |
| WebView menu data/sections/script parse + browser render (browser tab, screenshot, tabs/search) | PASS | rendered with real Chromium; no horizontal overflow |
| Cookie validation (valid/missing/invalid/expired) + no cookie leak | PASS | mocked yt-dlp |
| Media pipeline (cookies arg passed, audio/video normalize, cleanup, concurrency, error mapping) | PASS | mocked yt-dlp + real FFmpeg |
| Real `.play` audio download via local yt-dlp (no cookies in sandbox) | PASS | 3,467,618 B M4A delivered to mock client |
| Real `.video` download via local yt-dlp + H.264/AAC verification | PASS | 44,704,604 B MP4, h264 + aac |
| Carousel structure (5 cards, audio+video callbacks) | PASS | mocked socket, real stephtech-ui |
| DM/group no-query entry routing | PASS | mocked |
| `.vv` view-once refusal + normal quoted media + failure handling | PASS | mocked |
| `.vv2` view-once refusal | PASS | mocked |
| Plugin load/registration (426 commands), alias audit including xvideo | PASS | |
| Entry migration checks + pnpm?  (npm) startup + `/health` | PASS | `{"status":"ok",...,"sockets":0}` |
| SIGTERM clean shutdown | PASS | verified after fix |
| Branding/third-party scan (491 files) | PASS | 0 forbidden refs |
| Pairing box/controller/manager unit checks | PASS | real code/number/expiry fields |
| Actual Baileys pairing code generation with real number | BLOCKED | no real WhatsApp number/account in sandbox |
| Telegram live pairing flow | BLOCKED | no Telegram token/network session in sandbox |
| Real WhatsApp `.play`/`.video` playback and upload | BLOCKED | no paired WhatsApp session |
| Live DM/group regression with real accounts | BLOCKED | no paired WhatsApp session |
| Execute every one of 426 commands live | NOT TESTED | requires external APIs / WhatsApp context; registration + key commands tested |
| Web Pairing site secondary verification | NOT TESTED (source preserved) | separate Next.js app untouched; not auto-started |
| Full backend profiling / memory soak | NOT TESTED | static/cleanup review only |

## P. Remaining issues / limitations

- Real WhatsApp playback/upload, real pairing code issuance, Telegram live flow and live DM/group tests cannot run in this sandbox (no paired session, no Telegram token).
- 426 plugins load correctly, but each was not executed end-to-end (many need third-party APIs or owner context).
- External downloaders remain for other commands (`ytmp3`, `ytmp4` use `ryuuYt`); only `.play`/`.video` were moved to the local cookies pipeline as requested.
- Upstream NSFW plugins were not modified; no 18+ features added.
- Legacy compatibility names remain where removing them would break existing databases/commands (e.g. setting key `toxicagent`, command name `toxicai`, legacy env `TOXIC_API_KEY` fallback, legacy hosting env/identifier fallback).
- Cookies are optional for public media but required/necessary for restricted media; operators must supply authorized Netscape `cookies.txt` and set `YTDLP_COOKIES_FILE` (or place it in the project root).

## Q. Deployment instructions

1. `npm ci` (Node ≥ 22). Dependencies include `@ffmpeg-installer/ffmpeg`; yt-dlp is auto-downloaded to `database/bin/` when missing (or set `YTDLP_BIN`).
2. Set env: `OWNER_NUMBER`, `PREFIX`, `BOTNAME`, `PORT`; optional `TELEGRAM_ENABLED=true`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_OWNER_IDS`.
3. For restricted YouTube media, put an authorized Netscape `cookies.txt` at project root or set `YTDLP_COOKIES_FILE=/path/cookies.txt`. Never commit cookies.
4. Start: `npm start` (or `node index.js`; PM2 config in `ecosystem.config.cjs`).
5. Pair primary: internal pairing via `OWNER_NUMBER`/`PAIRING_NUMBER` (watch logs for real Baileys code), or Telegram `/pair`. Optional secondary: `web-pairing/` app, run independently only when needed.
6. Verify: `GET /health` → `{"status":"ok","uptime":...,"sockets":N}` and dashboard at `/`.

## R. Final status

ANIME-MD has the new premium black/deep-purple/neon-violet theme applied across the outbound message pipeline, a fully redesigned live-data WebView menu, a cookies-based local FFmpeg-normalized `.play`/`.video` pipeline verified with real media downloads, a privacy-safe `.vv`, preserved carousel and DM/group architecture, the `toxic.js → anime.js` migration, and Nyx Tech removal with the user's newsletter integration preserved. Automated tests and startup checks pass; real WhatsApp/Telegram live verification is blocked by the sandbox's lack of paired accounts.
