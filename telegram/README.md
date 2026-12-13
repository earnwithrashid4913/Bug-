# Anime-MD Telegram Pairing (Integrated)

Original Anime-MD Telegram pairing system wired into ANIME-MD ULTIMATE as a companion process. Ultimate's Anime-MD architecture, plugins, Baileys client, and session flow stay intact.

## What was restored

| Module | Role |
|--------|------|
| from-anime-md/telegram-controller.cjs | Telegram Bot API controller |
| from-anime-md/telegram-pairing-manager.cjs | Multi-session Baileys pairing |
| from-anime-md/telegram-controllers.cjs | Controller / owner store |
| from-anime-md/session-status.cjs | Session state helpers |
| from-anime-md/session.cjs | Session prepare helpers |
| from-anime-md/pairing-number.cjs | Number normalize / display |
| from-anime-md/cache.cjs | MemoryCache for Baileys |
| from-anime-md/premium.cjs | Premium duration / store |
| from-anime-md/presentation.cjs | Font helpers |
| from-anime-md/menu.cjs | categoriesWithCommands |
| from-anime-md/anime-library.cjs | Optional anime delivery |
| from-anime-md/security.cjs | CANONICAL_IDENTITY |
| config.cjs | Env-driven config |
| bridge.js | ESM loader + safe start/stop |

## Enable

```bash
export TELEGRAM_ENABLED=true
export TELEGRAM_BOT_TOKEN="123456:ABC..."
export TELEGRAM_OWNER_IDS="111111111,222222222"
export TELEGRAM_PUBLIC_MODE=true
export TELEGRAM_PREMIUM_ONLY=false
```

Then `npm start`.

## Behaviour

- Optional: missing Telegram config never kills Ultimate.
- Pairing sockets under Session/telegram-pairings/<telegramId>/<number>/.
- Ultimate primary connection still uses SESSION / session.json / Session/creds.json.
- Isolated error handling for Telegram outages and bad tokens.

## Module system

Ultimate is ESM. Pairing sources are .cjs, loaded via createRequire from bridge.js.

## Attribution

Telegram pairing: Anime-MD / GOATS MODS. Anime-MD architecture elsewhere.
