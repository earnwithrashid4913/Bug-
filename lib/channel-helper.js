/**
 * lib/channel-helper.js — auto-follow + auto-react for WhatsApp channels.
 *
 * One place decides which channels this bot follows and reacts to:
 *   • config.cjs → AUTO_FOLLOW_CHANNELS / AUTO_REACT_CHANNELS / CHANNEL_REACT_EMOJIS
 *   • database/channels.json → { sessionFollow: { [sessionId]: [jid] }, sessionReact: { ... } }
 *
 * Everything is best-effort: a failed follow or react never stops the bot.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import config from '../config.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STORE_PATH = path.join(__dirname, '..', 'database', 'channels.json');

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** True when WhatsApp says we already follow the channel. */
export const isAlready = (e) => {
  const m = String(e?.message || e).toLowerCase();
  return m.includes('already') || m.includes('409') || m.includes('conflict');
};

function readStore() {
  try {
    const data = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
    return data && typeof data === 'object' ? data : {};
  } catch {
    return {};
  }
}

function writeStore(data) {
  try {
    fs.mkdirSync(path.dirname(STORE_PATH), { recursive: true });
    fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2));
  } catch {
    /* read-only host: the config list stays the only source */
  }
}

function clean(list) {
  return [...new Set(
    (Array.isArray(list) ? list : [])
      .map((jid) => String(jid || '').trim())
      .filter((jid) => /^\d+@newsletter$/.test(jid))
  )];
}

const fromConfig = (key) => clean(config[key]);

/** Key that the .addjid command writes to: shared by every session. */
export const GLOBAL_KEY = 'global';

/** Channels this session follows: config list + shared list + the session's own list. */
export function followList(sessionId = null) {
  const store = readStore();
  const shared = store.sessionFollow?.[GLOBAL_KEY];
  const own = sessionId ? store.sessionFollow?.[sessionId] : null;
  return clean([
    ...fromConfig('AUTO_FOLLOW_CHANNELS'),
    ...(Array.isArray(shared) ? shared : []),
    ...(Array.isArray(own) ? own : []),
  ]);
}

/** Channels this session reacts to: config list + shared list + the session's own list. */
export function reactList(sessionId = null) {
  const store = readStore();
  const shared = store.sessionReact?.[GLOBAL_KEY];
  const own = sessionId ? store.sessionReact?.[sessionId] : null;
  return clean([
    ...fromConfig('AUTO_REACT_CHANNELS'),
    ...(Array.isArray(shared) ? shared : []),
    ...(Array.isArray(own) ? own : []),
  ]);
}

/** Add one channel to the shared follow and/or react list. */
export function addSharedChannel(jid, { follow = true, react = true } = {}) {
  const cleanJid = resolveChannelJid(jid);
  const store = readStore();
  store.sessionFollow = store.sessionFollow || {};
  store.sessionReact = store.sessionReact || {};
  if (follow) store.sessionFollow[GLOBAL_KEY] = clean([...(store.sessionFollow[GLOBAL_KEY] || []), cleanJid]);
  if (react) store.sessionReact[GLOBAL_KEY] = clean([...(store.sessionReact[GLOBAL_KEY] || []), cleanJid]);
  writeStore(store);
  return cleanJid;
}

/** Remove one channel from the shared follow and react list. */
export function removeSharedChannel(jid) {
  const cleanJid = resolveChannelJid(jid);
  const store = readStore();
  for (const key of ['sessionFollow', 'sessionReact']) {
    const list = store[key]?.[GLOBAL_KEY];
    if (Array.isArray(list)) store[key][GLOBAL_KEY] = list.filter((j) => j !== cleanJid);
  }
  writeStore(store);
  return cleanJid;
}

/** Channels added by .addjid (shared list only). */
export function sharedChannels() {
  const store = readStore();
  return {
    follow: clean(store.sessionFollow?.[GLOBAL_KEY] || []),
    react: clean(store.sessionReact?.[GLOBAL_KEY] || []),
  };
}

/** Channels from config only (kept for older callers). */
export const OFFICIAL_CHANNELS = fromConfig('AUTO_FOLLOW_CHANNELS');

/** Allowed reaction emojis, from config. */
export const REACT_EMOJIS = Array.isArray(config.CHANNEL_REACT_EMOJIS) && config.CHANNEL_REACT_EMOJIS.length
  ? config.CHANNEL_REACT_EMOJIS.map((e) => String(e).trim()).filter(Boolean)
  : ['❤️'];

export function setSessionFollow(sessionId, jids) {
  if (!sessionId) return;
  const store = readStore();
  store.sessionFollow = { ...(store.sessionFollow || {}), [sessionId]: clean(jids) };
  writeStore(store);
}

export function setSessionReact(sessionId, jids) {
  if (!sessionId) return;
  const store = readStore();
  store.sessionReact = { ...(store.sessionReact || {}), [sessionId]: clean(jids) };
  writeStore(store);
}

/** Runs once per connection: follow the config list plus this session's list. */
export async function autoFollowChannels(sock, logFn = console.log, sessionId = null) {
  const counts = { followed: 0, skipped: 0, failed: 0 };
  if (!sock) return counts;

  for (const jid of followList(sessionId)) {
    try {
      if (typeof sock.newsletterFollow === 'function') {
        await sock.newsletterFollow(jid);
      } else if (typeof sock.followNewsletter === 'function') {
        await sock.followNewsletter(jid);
      } else {
        throw new Error('newsletterFollow unavailable');
      }
      counts.followed++;
      logFn(`✅ [CHANNEL] Followed: ${jid}`);
    } catch (e) {
      if (isAlready(e)) {
        counts.skipped++;
        logFn(`ℹ️ [CHANNEL] Already following: ${jid}`);
      } else {
        counts.failed++;
        logFn(`⚠️ [CHANNEL] Follow failed ${jid}: ${e.message}`);
      }
    }
    await delay(1200);
  }

  logFn(`📢 [CHANNEL] Follow → followed=${counts.followed} skipped=${counts.skipped} failed=${counts.failed}`);
  return counts;
}

/** Ask WhatsApp to push live updates for the channels this session reacts to. */
export async function refreshSubscriptions(sock, sessionId = null) {
  if (!sock || typeof sock.subscribeNewsletterUpdates !== 'function') return;
  for (const jid of reactList(sessionId)) {
    try { await sock.subscribeNewsletterUpdates(jid); } catch { /* optional */ }
    await delay(500);
  }
}

/** Incoming channel post → react when that channel is enabled for this session. */
export async function handleNewsletterMessage(sock, m, sessionId = null, logFn = () => {}) {
  if (!sock || !m?.key || m.key.fromMe) return false;

  const targetJid = m.key.remoteJid;
  if (!targetJid || !String(targetJid).endsWith('@newsletter')) return false;
  if (!reactList(sessionId).includes(targetJid)) {
    logFn(`[CHANNEL] Skipped (not enabled): ${targetJid}`);
    return false;
  }

  try {
    const emoji = REACT_EMOJIS[Math.floor(Math.random() * REACT_EMOJIS.length)] || '❤️';
    const serverId = m.newsletterServerId || m.key?.server_id || m.key?.id;

    // Small human-like pause before reacting.
    await delay(2000 + Math.floor(Math.random() * 4000));

    try {
      if (!serverId || typeof sock.newsletterReactMessage !== 'function') {
        throw new Error('newsletterReactMessage unavailable');
      }
      await sock.newsletterReactMessage(targetJid, String(serverId), emoji);
    } catch {
      await sock.sendMessage(targetJid, { react: { text: emoji, key: m.key } });
    }

    logFn(`[CHANNEL] Reacted ${emoji} → ${targetJid}`);
    return true;
  } catch (e) {
    logFn(`[CHANNEL] React failed: ${e.message}`);
    return false;
  }
}

/** Only a raw channel JID is accepted (no links, no guessing). */
export function resolveChannelJid(input) {
  if (!input) throw new Error('No channel input');
  if (/^\d+@newsletter$/.test(String(input).trim())) return String(input).trim();
  throw new Error('Only JID supported (e.g. 120363...@newsletter)');
}

/** Read a channel post link → invite code + server id. */
export function parseChannelPostLink(url) {
  const m = String(url || '').match(/channel\/([A-Za-z0-9_-]+)\/(\d+)/);
  if (!m) throw new Error('Invalid post link');
  return { inviteCode: m[1], serverId: m[2] };
}

// Older names kept so existing imports do not break.
export const autoFollowOfficialChannels = autoFollowChannels;
export const handleOfficialChannelReact = (sock, m, logFn = () => {}) =>
  handleNewsletterMessage(sock, m, null, logFn);
