import { getCachedSettings } from './settingsCache.js';
import { updateSetting } from '../database/config.js';

// ANIME-MD hosting detection. Legacy marker names are kept as read-only
// fallbacks so existing deployments keep working after the rebrand.
const ANIME_HOSTING_PREFIX = 'animehost';
const LEGACY_HOSTING_PREFIX = 'txhost';

export async function isAnimeHosting() {
    const settings = await getCachedSettings();
    if (settings?.hostplatform === 'animehosting') return true;
    if (settings?.hostplatform === 'toxichosting') return true;

    const marker = (process.env.ANIME_HOSTING || process.env.TOXICHOSTING || '').toLowerCase().trim();
    const appName = (process.env.HEROKU_APP_NAME || '').toLowerCase();
    const detected = marker === '1' || marker === 'true'
        || appName.startsWith(ANIME_HOSTING_PREFIX)
        || appName.startsWith(LEGACY_HOSTING_PREFIX);

    if (detected) {
        try { await updateSetting('hostplatform', 'animehosting'); } catch {}
        return true;
    }

    return false;
}

// Backward-compatible alias for older imports.
export const isToxicHosting = isAnimeHosting;

export async function detectHostingPlatform(fallbackLabel) {
    const hosted = await isAnimeHosting();
    return hosted ? 'ANIME-MD Hosting 🟣' : fallbackLabel;
}
