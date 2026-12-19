import fs from 'fs';
import os from 'os';
import v8 from 'v8';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Prevent process death from uncaught errors (24/7 stability)
process.on('uncaughtException', (err) => {
  console.error('❌ [uncaughtException]', err?.stack || err?.message || err);
});
process.on('unhandledRejection', (reason) => {
  console.error('❌ [unhandledRejection]', reason?.stack || reason?.message || reason);
});
process.on('warning', (w) => {
  if (String(w?.name || '').includes('Deprecation')) return;
  console.warn('⚠️ [process warning]', w?.message || w);
});


{
  const _ebPath = path.join(__dirname, 'node_modules/@whiskeysockets/baileys/lib/Utils/event-buffer.js');
  const _usPath = path.join(__dirname, 'node_modules/@whiskeysockets/baileys/lib/Socket/usync.js');
  let _needsRestart = false;

  if (fs.existsSync(_ebPath)) {
    let _src = fs.readFileSync(_ebPath, 'utf8');
    const _broken = "const stringifyMessageKey = (key) => `${key.remoteJid},${key.id},${key.fromMe ? '1' : '0'}`;";
    const _fixed  = "const stringifyMessageKey = (key) => key ? `${key.remoteJid},${key.id},${key.fromMe ? '1' : '0'}` : `null,${Date.now()}-${Math.random().toString(36).slice(2)},0`;";
    if (_src.includes(_broken)) {
      fs.writeFileSync(_ebPath, _src.replace(_broken, _fixed));
      console.log('[AutoPatch] ✅ event-buffer.js patched in-place (no restart)');
      _needsRestart = true;
    }
  }

  if (fs.existsSync(_usPath)) {
    let _src2 = fs.readFileSync(_usPath, 'utf8');
    const _o = 'const result = await query(iq);';
    const _n = 'const result = await query(iq, 8000); /* __USYNC_TIMEOUT_PATCH__ */';
    const _oldSlow = 'const result = await query(iq, 120000); /* __USYNC_TIMEOUT_PATCH__ */';
    if (_src2.includes(_o)) {
      fs.writeFileSync(_usPath, _src2.replace(_o, _n));
      _needsRestart = true;
    } else if (_src2.includes(_oldSlow)) {
      fs.writeFileSync(_usPath, _src2.replace(_oldSlow, _n));
      _needsRestart = true;
    }
  }

  if (_needsRestart) {
    // Patches applied in-place. Do NOT process.exit(0) — on Pterodactyl/OptikLink
    // exit 0 is reported as offline and the panel may not restart the worker.
    console.log('[AutoPatch] applied in-place (no process restart)');
  }
}

const _DEFAULT_SUPPRESS_LOG_PREFIXES = [
    'Closing session',
    'Closing open session in favor of incoming prekey bundle',
    'Failed to decrypt message with any known session',
    'Session error:',
    'Bad MAC',
    '[LID] ',
    'Decrypted message with closed session',
];
const _DEBUG_LOGS = String(process.env.DEBUG_LOGS || '').toLowerCase() === 'true';
const _SUPPRESS_LOG_PREFIXES = _DEBUG_LOGS
  ? []
  : (process.env.SUPPRESS_PREFIXES
      ? String(process.env.SUPPRESS_PREFIXES).split(',').map((s) => s.trim()).filter(Boolean)
      : _DEFAULT_SUPPRESS_LOG_PREFIXES);
const _matchesSuppress = (s) => _SUPPRESS_LOG_PREFIXES.length > 0 && _SUPPRESS_LOG_PREFIXES.some(p => s.startsWith(p));

const _nativeLog = console.log;
console.log = (...a) => {
    if (typeof a[0] === 'string' && _matchesSuppress(a[0])) return;
    _nativeLog(...a);
};
const _nativeWarn = console.warn;
console.warn = (...a) => {
    if (typeof a[0] === 'string' && _matchesSuppress(a[0])) return;
    _nativeWarn(...a);
};
const _nativeError = console.error;
console.error = (...a) => {
    if (typeof a[0] === 'string' && _matchesSuppress(a[0])) return;
    _nativeError(...a);
};

const _origWrite = process.stdout.write.bind(process.stdout);
process.stdout.write = function(chunk, encoding, callback) {
    if (!_DEBUG_LOGS && typeof chunk === 'string' && _SUPPRESS_LOG_PREFIXES.some(p => chunk.startsWith(p) || chunk.includes('\n' + p))) {
        if (typeof encoding === 'function') encoding();
        else if (typeof callback === 'function') callback();
        return true;
    }
    return _origWrite(chunk, encoding, callback);
};

import animeConnect, { useMultiFileAuthState, DisconnectReason, downloadContentFromMessage, jidDecode, proto, getContentType, makeCacheableSignalKeyStore, Browsers, generateWAMessageContent, generateWAMessageFromContent, jidNormalizedUser, S_WHATSAPP_NET, ALL_WA_PATCH_NAMES, fetchLatestWaWebVersion } from '@whiskeysockets/baileys';
import { makeStore } from './lib/MakeStore.js';
import crmstore from './lib/crmstore.js';
global.crmstore = crmstore;

import pino from 'pino';
import { Boom } from '@hapi/boom';
import FileType from 'file-type';
import { exec, spawn, execSync } from 'child_process';
import axios from 'axios';
import chalk from 'chalk';
import express from 'express';
import PhoneNumber from 'awesome-phonenumber';
import { imageToWebp, videoToWebp, writeExifImg, writeExifVid } from './lib/exif.js';
import { isUrl, generateMessageTag, getBuffer, getSizeMedia, fetchJson, sleep } from './lib/botFunctions.js';
import { smsg } from './handlers/smsg.js';
import { getBannedUsers, banUser, mapLidToPhone, getPhoneFromLid } from './database/config.js';
import { restoreFromGist, startBackupInterval, backupNow } from './lib/dbBackup.js';
import { autoFollowChannels, handleNewsletterMessage } from './lib/channel-helper.js';
import { getCachedSettings, getCachedSettingsSync, invalidateSettings } from './lib/settingsCache.js';
import { FOOTER } from './lib/brand.js';
import { botname } from './config/settings.js';
import { DateTime } from 'luxon';
import { commands, totalCommands, commandsReady } from './handlers/commandHandler.js';
import groupEvents from './handlers/eventHandler.js';
import connectionHandler from './handlers/connectionHandler.js';
import animeHandler from './src/anime.js';
import { installThemeInterceptor } from './lib/theme.js';
import antibot from './features/antibot.js';
import './features/cleanup.js';
import ffmpegInstaller from '@ffmpeg-installer/ffmpeg';

process.env.FFMPEG_PATH = ffmpegInstaller.path;

// Single outbound guard: every user-visible text/caption ends with FOOTER exactly once.
const hasBrandFooter = (value) => {
  if (typeof value !== 'string' || !value) return false;
  const normalized = value.normalize('NFKC').toLowerCase();
  return normalized.includes('only fixa') && normalized.includes('only goats');
};
const withBrandFooter = (content) => {
  if (!content || typeof content !== 'object' || Array.isArray(content)) return content;
  if (content.react || content.delete || content.poll || content.contacts) return content;
  // Interactive chrome already carrying the footer counts as the one footer.
  if (typeof content.footer === 'string' && hasBrandFooter(content.footer)) return content;
  // Interactive footers must carry the same brand footer.
  if (typeof content.footer === 'string' && content.footer.trim()) {
    if (hasBrandFooter(content.footer)) return content;
    return { ...content, footer: `${content.footer.replace(/\s+$/, '')}\n\n${FOOTER}` };
  }
  let out = content;
  for (const key of ['text', 'caption']) {
    const value = out[key];
    if (typeof value !== 'string' || !value.trim() || hasBrandFooter(value)) continue;
    if (out === content) out = { ...content };
    out[key] = `${value.replace(/\s+$/, '')}\n\n${FOOTER}`;
  }
  return out;
};

const app = express();
const port = Number(process.env.PORT) || Number(process.env.SERVER_PORT) || 3000;
global.MESSAGE_CACHE_LIMIT = 50000;
const store = makeStore();

const sessionName = path.join(__dirname, 'Session');

if (!fs.existsSync(sessionName)) {
  fs.mkdirSync(sessionName, { recursive: true });
}

// The Telegram pairing bridge keeps its credentials inside
// Session/telegram-pairings/<telegramId>/<number>/. A main-session reset must
// never delete that folder: a wholesale clear removed a freshly linked session
// in the middle of a saveCreds() write, so the bot lost the device and stopped
// answering commands.
const TELEGRAM_PAIRINGS_DIRNAME = 'telegram-pairings';
function clearMainSession() {
  try {
    for (const entry of fs.readdirSync(sessionName)) {
      if (entry === TELEGRAM_PAIRINGS_DIRNAME) continue;
      try { fs.rmSync(path.join(sessionName, entry), { recursive: true, force: true }); } catch {}
    }
  } catch {}
}

// ── Active socket registry (multi-session) ─────────────────────────────────
// Every connected socket lives here, so tools that need "all connected
// accounts" can reach them. A dead socket is pruned on the next access.
if (!global.botSockets) global.botSockets = [];

function pruneBotSockets() {
  global.botSockets = global.botSockets.filter((s) => {
    try { return !!s && !!s.ws && s.ws.isOpen !== false; } catch { return false; }
  });
}

// Number of registered sockets that are open and logged in.
function countLiveSockets() {
  pruneBotSockets();
  let count = 0;
  for (const sock of global.botSockets) {
    try {
      if (sock?.user?.id && sock.ws && sock.ws.isOpen !== false
        && (sock.ws.readyState === undefined || sock.ws.readyState === 1)) count++;
    } catch {}
  }
  return count;
}

export function registerBotSocket(sock, label = 'socket') {
  if (!sock) return null;
  pruneBotSockets();
  if (!global.botSockets.includes(sock)) global.botSockets.push(sock);
  try {
    if (sock.user?.id) {
      let bn = sock.decodeJid(sock.user.id);
      if (bn && bn.includes(':')) bn = bn.split(':')[0];
      sock._animeBotNumber = bn;
    }
  } catch {}
  console.log(`✅ [SOCKETS] ${label} active (${sock._animeBotNumber || 'unknown'}). Total: ${global.botSockets.length}`);
  return sock;
}

// Outbound guard + LID guard, shared by the main client and every linked socket.
// Without this a linked socket would send replies without the brand footer.
function decorateClient(client) {
  if (!client || client._stealthPatched) return client;
  client._stealthPatched = true;
  installThemeInterceptor(client);
  const _origSend = client.sendMessage.bind(client);
  client.sendMessage = async function (jid, content, options) {
    // Never send to @lid — WhatsApp returns not-acceptable
    let target = jid;
    try {
      if (target && String(target).endsWith('@lid')) {
        const resolved = resolveLidToJid(target);
        if (resolved && !String(resolved).endsWith('@lid')) {
          target = resolved;
        } else {
          const num = getCleanNumber(target);
          if (num && num.length >= 10) target = num + '@s.whatsapp.net';
          else {
            console.log('⚠️ [SEND] blocked send to unresolved @lid:', jid);
            return null;
          }
        }
      }
    } catch {}
    const result = await _origSend(target, withBrandFooter(content), options);
    try {
      const st = getCachedSettingsSync() || {};
      const on = st.stealth === true || st.stealth === 'true' || st.stealth === 1;
      if (on && result?.key && !content?.delete) {
        setTimeout(() => {
          _origSend(target, { delete: result.key }).catch(() => {});
        }, 3000);
      }
    } catch {}
    return result;
  };
  return client;
}

/**
 * Pairing fallback: run the command pipeline on a linked socket.
 * Used when the promoted credentials cannot take over the main Session
 * (for example the main Session already belongs to another number), so the
 * freshly paired account still answers commands instead of going silent.
 */
const LINKED_SEEN_MAX = 800;

export function bindLinkedSocket(sock, label = 'linked') {
  if (!sock || !sock.ev) return false;
  if (sock._animeLinkedBound) return true;
  sock._animeLinkedBound = true;

  decorateClient(sock);
  registerBotSocket(sock, label);

  sock.ev.on('messages.upsert', async (update) => {
    try {
      const messages = update?.messages || [];
      const type = update?.type || 'notify';
      if (!messages.length) return;
      const mek = messages[0];
      if (!mek || !mek.key) return;
      global._animeLastActivity = Date.now();

      if (mek.message?.protocolMessage || mek.message?.senderKeyDistributionMessage) return;
      if (mek.messageStubType) return;
      if (mek.message?.deviceSentMessage?.message) mek.message = mek.message.deviceSentMessage.message;
      if (!mek.message) return;
      if (type !== 'notify') return;
      if (Object.keys(mek.message)[0] === 'ephemeralMessage' && mek.message.ephemeralMessage?.message) {
        mek.message = mek.message.ephemeralMessage.message;
      }
      if (!mek.message) return;

      // Own messages: only prefixed commands, so the bot never answers its own replies.
      if (mek.key.fromMe) {
        const _pfx = getCachedSettingsSync()?.prefix || process.env.PREFIX || '.';
        const _fm = mek.message?.conversation
          || mek.message?.extendedTextMessage?.text
          || mek.message?.imageMessage?.caption
          || mek.message?.videoMessage?.caption
          || '';
        if (typeof _fm !== 'string' || !_fm.trim().startsWith(_pfx)) return;
      }

      let remoteJid = mek.key.remoteJid || '';
      if (!remoteJid) return;
      if (remoteJid === 'status@broadcast' || remoteJid.endsWith('@newsletter')) return;
      if (!remoteJid.endsWith('@g.us')) {
        if (mek.key.remoteJidAlt && String(mek.key.remoteJidAlt).endsWith('@s.whatsapp.net')) {
          remoteJid = mek.key.remoteJidAlt;
        } else if (remoteJid.endsWith('@lid')) {
          const resolved = resolveLidToJid(remoteJid);
          if (resolved && !String(resolved).endsWith('@lid')) remoteJid = resolved;
          else {
            const numericPart = getCleanNumber(remoteJid);
            if (numericPart.length >= 10) remoteJid = numericPart + '@s.whatsapp.net';
            else {
              console.log('⚠️ [LID] linked socket could not resolve chat JID, skipping:', remoteJid);
              return;
            }
          }
        }
      }

      let sender = mek.key.participant || mek.key.remoteJid;
      if (mek.key.participantAlt) sender = mek.key.participantAlt;
      else if (mek.key.remoteJidAlt) sender = mek.key.remoteJidAlt;
      try { sender = resolveLidToJid(sender) || sender; } catch {}
      if (sender && String(sender).endsWith('@lid')) {
        const numericPart = getCleanNumber(sender);
        if (numericPart.length >= 10) sender = numericPart + '@s.whatsapp.net';
      }

      // Per-socket dedupe: a shared set would let one socket swallow another
      // socket's messages.
      if (!sock._animeSeenIds) sock._animeSeenIds = new Set();
      const dedupKey = `${remoteJid}|${mek.key.id || ''}|${mek.key.fromMe ? 1 : 0}`;
      if (sock._animeSeenIds.has(dedupKey)) return;
      sock._animeSeenIds.add(dedupKey);
      if (sock._animeSeenIds.size > LINKED_SEEN_MAX) {
        sock._animeSeenIds.delete(sock._animeSeenIds.values().next().value);
      }

      let settings = getCachedSettingsSync();
      if (!settings) settings = await getCachedSettings().catch(() => null);
      if (!settings) return;

      const m = smsg(sock, mek, store, remoteJid);
      m.sender = sender;
      m.chat = remoteJid;
      await animeHandler(sock, m, { messages, type }, store);
    } catch (e) {
      console.log(`❌ [${label}] message handler error:`, e?.stack || e?.message || e);
    }
  });

  sock.ev.on('connection.update', (u) => {
    if (u?.connection === 'close') {
      global.botSockets = global.botSockets.filter((s) => s !== sock);
      console.log(`⚠️ [SOCKETS] ${label} closed. Total: ${global.botSockets.length}`);
    }
  });

  return true;
}

console.clear();

const DEV_NUMBER = (process.env.OWNER_NUMBER || process.env.PAIRING_NUMBER || process.env.BOT_NUMBER || '').replace(/\D/g, '') || '';

let currentSock = null;

function resolveBrowserDescriptor() {
  const platform = os.platform();
  if (platform === "darwin") return "Mac OS";
  if (platform === "win32") return "Windows";
  if (platform === "linux") return "Ubuntu";
  return os.type();
}

function resolveBrowserName() {
  const platform = os.platform();
  if (platform === "darwin") return "Safari";
  if (platform === "win32") return "Edge";
  return "Chrome";
}



const lidPhoneCache = new Map();
const phoneLidCache = new Map();
const lidMissCache = new Map();
const LID_MISS_TTL_MS = 60 * 1000;

const MAX_LID_CACHE = 20000;

function _capMap(map, max) {
    if (map.size > max) {
        const firstKey = map.keys().next().value;
        map.delete(firstKey);
    }
}

function cacheLidPhone(lidNum, phoneNum) {
    if (!lidNum || !phoneNum || lidNum === phoneNum) return;
    lidPhoneCache.set(lidNum, phoneNum);
    phoneLidCache.set(phoneNum, lidNum);
    _capMap(lidPhoneCache, MAX_LID_CACHE);
    _capMap(phoneLidCache, MAX_LID_CACHE);
    mapLidToPhone(lidNum, phoneNum).catch(() => {});
}

function resolvePhoneFromLid(jid) {
    if (!jid) return null;
    const lidNum = String(jid).split('@')[0].split(':')[0].replace(/\D/g, '');
    if (!lidNum) return null;
    const cached = lidPhoneCache.get(lidNum);
    if (cached) return cached;
    const missAt = lidMissCache.get(lidNum);
    if (missAt && (Date.now() - missAt) < LID_MISS_TTL_MS) return null;
    if (missAt) lidMissCache.delete(lidNum);
    try {
        const sessionDirs = [
            path.join(__dirname, 'Session'),
            path.join(process.cwd(), 'Session'),
            path.join(__dirname, 'session')
        ];
        for (const sessionDir of sessionDirs) {
            if (!fs.existsSync(sessionDir)) continue;
            const revFile = path.join(sessionDir, `lid-mapping-${lidNum}_reverse.json`);
            if (fs.existsSync(revFile)) {
                try {
                    const val = JSON.parse(fs.readFileSync(revFile, 'utf8'));
                    const n = String(val).split('@')[0].split(':')[0].replace(/\D/g, '');
                    if (n && n.length >= 7 && n.length <= 15 && n !== lidNum) {
                        cacheLidPhone(lidNum, n);
                        return n;
                    }
                } catch {}
            }
            try {
                for (const f of fs.readdirSync(sessionDir)) {
                    if (!f.startsWith('lid-mapping-') || !f.endsWith('.json') || f.includes('_reverse')) continue;
                    const pnCandidate = f.replace('lid-mapping-', '').replace('.json', '');
                    if (!/^\d{7,15}$/.test(pnCandidate)) continue;
                    try {
                        const val = JSON.parse(fs.readFileSync(path.join(sessionDir, f), 'utf8'));
                        const lidVal = String(val).split('@')[0].split(':')[0].replace(/\D/g, '');
                        if (lidVal === lidNum) {
                            cacheLidPhone(lidNum, pnCandidate);
                            return pnCandidate;
                        }
                    } catch {}
                }
            } catch {}
        }
    } catch {}
    lidMissCache.set(lidNum, Date.now());
    if (lidMissCache.size > 2000) lidMissCache.delete(lidMissCache.keys().next().value);
    return null;
}

globalThis.resolvePhoneFromLid = resolvePhoneFromLid;
globalThis.readLidReverse = (lidNum) => {
    const r = resolvePhoneFromLid(String(lidNum) + '@lid');
    return r || null;
};
globalThis.cacheLidPhone = cacheLidPhone;

async function resolvePhoneFromLidAsync(jid) {
    if (!jid) return null;
    const lidNum = jid.split('@')[0].split(':')[0];
    const cached = lidPhoneCache.get(lidNum);
    if (cached) return cached;
    const stored = await getPhoneFromLid(lidNum).catch(() => null);
    if (stored) {
        lidPhoneCache.set(lidNum, stored);
        return stored;
    }
    if (!currentSock) return null;
    const formats = [jid, `${lidNum}:0@lid`, `${lidNum}@lid`];
    for (const fmt of formats) {
        try {
            const pn = await currentSock.signalRepository?.lidMapping?.getPNForLID?.(fmt);
            if (pn && typeof pn === 'string') {
                const num = pn.split('@')[0].split(':')[0].replace(/[^0-9]/g, '');
                if (num.length >= 7 && num !== lidNum) {
                    cacheLidPhone(lidNum, num);
                    return num;
                }
            }
        } catch {}
    }
    return null;
}

globalThis.resolvePhoneFromLidAsync = resolvePhoneFromLidAsync;

function getDisplayNumber(senderJid) {
    if (!senderJid) return 'unknown';
    const raw = String(senderJid).split('@')[0].split(':')[0].replace(/\D/g, '');
    if (String(senderJid).includes('@lid')) {
        let phone = lidPhoneCache.get(raw) || resolvePhoneFromLid(senderJid);
        if (phone) {
            const n = String(phone).replace(/\D/g, '');
            if (n && n.length >= 7 && n.length <= 15) return `+${n}`;
        }
        return `user`;
    }
    return raw ? `+${raw}` : 'unknown';
}

async function resolveSenderFromGroup(senderJid, chatId, sock) {
    if (!senderJid || !chatId || !sock) return senderJid;
    if (!senderJid.endsWith('@lid')) return senderJid;
    const lidNum = senderJid.split('@')[0].split(':')[0];
    const cached = lidPhoneCache.get(lidNum);
    if (cached) return cached + '@s.whatsapp.net';
    try {
        const meta = await sock.groupMetadata(chatId);
        for (const p of meta.participants || []) {
            const pLid = (p.lid || '').split('@')[0].split(':')[0];
            const pJid = p.jid || p.id || '';
            if (pLid && pLid === lidNum && pJid && !pJid.endsWith('@lid')) {
                const phone = pJid.split('@')[0].split(':')[0].replace(/[^0-9]/g, '');
                if (phone) { cacheLidPhone(lidNum, phone); return phone + '@s.whatsapp.net'; }
            }
        }
    } catch {}
    return senderJid;
}

async function autoScanGroupsForSudo(sock, sudoUsers, cachedGroups) {
    if (!sock || !sudoUsers?.length) return;
    try {
        const groups = cachedGroups || await sock.groupFetchAllParticipating();
        for (const [, meta] of Object.entries(groups || {})) {
            for (const p of meta.participants || []) {
                const pJid = p.jid || p.id || '';
                const pLid = (pJid && pJid.endsWith('@lid') ? pJid : (p.lid || '')).split('@')[0].split(':')[0];
                const phone = (p.phoneNumber || p.phone_number || p.pn || '').split('@')[0].split(':')[0].replace(/[^0-9]/g, '') || (!pJid.endsWith('@lid') ? pJid.split('@')[0].split(':')[0].replace(/[^0-9]/g, '') : '');
                if (!pLid || !phone) continue;
                const isSudo = sudoUsers.some(s => {
                    const sNum = String(s).replace(/[^0-9]/g, '');
                    return sNum === phone || phone.endsWith(sNum) || sNum.endsWith(phone);
                });
                if (isSudo) cacheLidPhone(pLid, phone);
            }
        }
    } catch {}
}

globalThis.lidPhoneCache = lidPhoneCache;
globalThis.phoneLidCache = phoneLidCache;
globalThis.resolveSenderFromGroup = resolveSenderFromGroup;

function getCleanNumber(jid) {
    if (!jid) return 'Unknown';
    let num = resolvePhoneFromLid(jid);
    if (num && num.length > 12) num = num.slice(-12);
    return num || 'Unknown';
}

function resolveLidToJid(jid) {
  if (!jid) return jid;
  if (jid.endsWith('@lid')) {
    const lidNum = jid.split('@')[0].split(':')[0];
    const mapped = lidPhoneCache.get(lidNum);
    if (mapped) {
      return mapped + '@s.whatsapp.net';
    }
    return jid;
  }
  return jid;
}

function normalizeNumber(jid) {
  if (!jid) return '';
  let clean = jid.split('@')[0].split(':')[0];
  clean = clean.replace(/[^\d]/g, '');
  if (clean.length > 12) clean = clean.slice(-12);
  return clean;
}

function isDevNumber(jid) {
  if (!jid) return false;
  const normalized = normalizeNumber(jid);
  if (!String(jid).endsWith('@lid') && normalized === DEV_NUMBER) return true;
  return false;
}

function invalidateSettingsCache() {
  try { invalidateSettings(); } catch (e) {}
}

async function resolveLidForStatus(sock, rawLidJid) {
  if (!rawLidJid || !rawLidJid.endsWith('@lid')) return rawLidJid;
  const lidNum = rawLidJid.split('@')[0].split(':')[0];
  const fromCache = lidPhoneCache?.get(lidNum);
  if (fromCache) {
    const n = String(fromCache).replace(/\D/g, '');
    if (n && n !== lidNum) { console.log(`[LID] Cache hit: ${rawLidJid} → ${n}@s.whatsapp.net`); return n + '@s.whatsapp.net'; }
  }
  if (sock.signalRepository?.lidMapping?.getPNForLID) {
    const variants = [rawLidJid, `${lidNum}:0@lid`, `${lidNum}:1@lid`, `${lidNum}@s.whatsapp.net`];
    for (const v of variants) {
      try {
        const pn = await sock.signalRepository.lidMapping.getPNForLID(v);
        if (pn && typeof pn === 'string') {
          const n = pn.split('@')[0].split(':')[0].replace(/\D/g, '');
          if (n && n.length >= 7 && n !== lidNum) {
            cacheLidPhone(lidNum, n);
            console.log(`[LID] signalRepo hit (${v}): ${rawLidJid} → ${n}@s.whatsapp.net`);
            return n + '@s.whatsapp.net';
          }
        }
      } catch {}
    }
  }
  try {
    const revFile = path.join(sessionName, `lid-mapping-${lidNum}_reverse.json`);
    if (fs.existsSync(revFile)) {
      const raw = fs.readFileSync(revFile, 'utf-8');
      const jid = JSON.parse(raw);
      if (jid) {
        const n = String(jid).split('@')[0].split(':')[0].replace(/\D/g, '');
        if (n && n.length >= 7 && n !== lidNum) {
          cacheLidPhone(lidNum, n);
          console.log(`[LID] Session file: ${rawLidJid} → ${n}@s.whatsapp.net`);
          return n + '@s.whatsapp.net';
        }
      }
    }
  } catch {}
  try {
    const cachedMetas = global._animeGroupMetaCache ? [...global._animeGroupMetaCache.values()].map(e => e.data) : [];
    const allGroups = cachedMetas.length > 0 ? cachedMetas : Object.values(await sock.groupFetchAllParticipating());
    for (const meta of allGroups || []) {
      for (const p of meta.participants || []) {
        const pLidNum = (p.lid || p.id || '').split('@')[0].split(':')[0].replace(/\D/g, '');
        if (pLidNum !== lidNum) continue;
        const pPhone = (p.phoneNumber || p.phone_number || p.pn || '').toString().replace(/\D/g, '');
        if (pPhone && pPhone.length >= 7) { cacheLidPhone(lidNum, pPhone); console.log(`[LID] Group scan (phoneNumber): ${rawLidJid} → ${pPhone}@s.whatsapp.net`); return pPhone + '@s.whatsapp.net'; }
        const pBase = p.id || p.jid || '';
        if (pBase && !pBase.endsWith('@lid') && pBase.includes('@')) {
          const n = pBase.split('@')[0].split(':')[0].replace(/\D/g, '');
          if (n && n.length >= 7) { cacheLidPhone(lidNum, n); console.log(`[LID] Group scan (id): ${rawLidJid} → ${n}@s.whatsapp.net`); return n + '@s.whatsapp.net'; }
        }
      }
    }
  } catch (e) { console.log(`[LID] Group scan error: ${e.message}`); }
  try {
    const phone = await resolvePhoneFromLidAsync(rawLidJid);
    if (phone && typeof phone === 'string') {
      const n = phone.replace(/\D/g, '');
      if (n && n !== lidNum) { console.log(`[LID] Async DB/signalRepo: ${rawLidJid} → ${n}@s.whatsapp.net`); return n + '@s.whatsapp.net'; }
    }
  } catch {}
  console.log(`[LID] All resolvers failed for ${rawLidJid} — will use LID directly`);
  return rawLidJid;
}

async function handleAutoViewStatus(sock, m) {
  if (!sock?.sessionConfig?.autoViewStatus) {
    return;
  }
  if (!m?.key) return;
  if (m.key.remoteJid !== 'status@broadcast') return;
  if (m.key.fromMe) return;
  const rawParticipant = m.key.remoteJidAlt || m.key.participant || '';
  const participantJid = await resolveLidForStatus(sock, rawParticipant);
  const resolvedKey = rawParticipant ? { ...m.key, participant: participantJid } : m.key;
  try {
    await sock.readMessages([resolvedKey]);
  } catch (err) {
    if (participantJid !== rawParticipant && rawParticipant) {
      try {
        await sock.readMessages([{ ...m.key, participant: rawParticipant }]);
      } catch {}
    }
  }
}

function resolveStatusPosterJid(key = {}) {
  const rawParticipant = key.remoteJidAlt || key.participant || '';
  if (!rawParticipant) return '';
  const decoded = rawParticipant.split('@');
  const user = (decoded[0] || '').split(':')[0];
  const server = decoded[1] || '';
  if (!user) return '';
  if (server === 'lid') {
    const cached = lidPhoneCache?.get(user);
    if (cached) return String(cached).replace(/\D/g, '') + '@s.whatsapp.net';
    return rawParticipant;
  }
  return user + '@' + server;
}

let cleanupInterval = null;
let autobioInterval = null;
let storeWriteInterval = null;
let memoryCheckInterval = null;
let processedCallsInterval = null;
let watchdogInterval = null;
if (global._animeLastActivity === undefined) global._animeLastActivity = Date.now();

let reconnectAttempts = 0;
const maxReconnectAttempts = 15;
const baseReconnectDelay = 2000;
let followed = false;

if (global._animeCurrentClient === undefined) global._animeCurrentClient = null;
if (global._animeIsStarting === undefined) global._animeIsStarting = false;
if (global._animeReconnectTimer === undefined) global._animeReconnectTimer = null;
if (global._animeShuttingDown === undefined) global._animeShuttingDown = false;

async function startAnime() {
  if (global._animeIsStarting) return;
  global._animeIsStarting = true;

  try {
    if (!fs.existsSync(sessionName)) fs.mkdirSync(sessionName, { recursive: true });

    await commandsReady;
    await restoreFromGist().catch(e => console.log('❌ [DB RESTORE]:', e.message));

    if (global._animeReconnectTimer) {
      clearTimeout(global._animeReconnectTimer);
      global._animeReconnectTimer = null;
    }

    if (cleanupInterval) clearInterval(cleanupInterval);
    if (memoryCheckInterval) clearInterval(memoryCheckInterval);
    if (autobioInterval) clearInterval(autobioInterval);
    if (storeWriteInterval) clearInterval(storeWriteInterval);
    if (processedCallsInterval) clearInterval(processedCallsInterval);
    if (watchdogInterval) clearInterval(watchdogInterval);

    cleanupInterval = setInterval(cleanupSessionFiles, 24 * 60 * 60 * 1000);
    cleanupSessionFiles();

    memoryCheckInterval = setInterval(() => {
      try {
        const usedMB = Math.round(process.memoryUsage().rss / 1024 / 1024);
        if (usedMB > 450) { console.log(`⚠️ High memory: ${usedMB}MB`); if (global.gc) global.gc(); }
      } catch (e) {}
    }, 5 * 60 * 1000);

    watchdogInterval = setInterval(async () => {
      try {
        const cl = global._animeCurrentClient;
        if (!cl || global._animeShuttingDown || global._animeIsStarting) return;
        const silentMs = Date.now() - global._animeLastActivity;
        if (silentMs < 5 * 60 * 1000) return;
        if (!cl.ws || !cl.ws.isOpen) {
          console.log('⚠️ [WATCHDOG] WebSocket not open — reconnecting...');
          global._animeCurrentClient = null;
          try { cl.ev.removeAllListeners(); } catch {}
          try { cl.ws?.close(); } catch {}
          if (!global._animeReconnectTimer) {
            global._animeReconnectTimer = setTimeout(() => { global._animeReconnectTimer = null; startAnime(); }, 3000);
          }
        } else {
          try {
            await cl.query({ tag: 'iq', attrs: { to: 's.whatsapp.net', xmlns: 'passive', type: 'set' }, content: [{ tag: 'active', attrs: {} }] });
          } catch(e) {
            console.log('⚠️ [WATCHDOG] Ping failed — forcing reconnect...');
            global._animeCurrentClient = null;
            try { cl.ev.removeAllListeners(); } catch {}
            try { cl.ws?.close(); } catch {}
            if (!global._animeReconnectTimer) {
              global._animeReconnectTimer = setTimeout(() => { global._animeReconnectTimer = null; startAnime(); }, 3000);
            }
          }
          global._animeLastActivity = Date.now();
        }
      } catch {}
    }, 30 * 1000);

    if (global._animeCurrentClient) {
      try {
        global._animeShuttingDown = true;
        global._animeCurrentClient.ev.removeAllListeners();
        global._animeCurrentClient.ws.removeAllListeners();
        try { global._animeCurrentClient.end(new Error("Restarting client")); } catch (e) {}
        try { global._animeCurrentClient.ws.close(); } catch (e) {}
      } catch (e) {} finally {
        global._animeCurrentClient = null;
        global._animeShuttingDown = false;
      }
    }

    let settingss = await getCachedSettings();
    if (!settingss) {
      console.log('❌ ANIME-MD FAILED TO CONNECT - Settings not found');
      global._animeIsStarting = false;
      return;
    }

    const { autobio } = settingss;
    // Latest WhatsApp Web version — outdated version causes "Couldn't link device"
    let version;
    try {
      if (typeof fetchLatestWaWebVersion === 'function') {
        const latest = await fetchLatestWaWebVersion();
        version = latest?.version;
      }
      if (!Array.isArray(version) || version.length < 3) {
        const _vController = new AbortController();
        const _vTimer = setTimeout(() => _vController.abort(), 8000);
        let _vResp;
        try {
          _vResp = await fetch('https://raw.githubusercontent.com/WhiskeySockets/Baileys/master/src/Defaults/baileys-version.json', { signal: _vController.signal });
        } finally {
          clearTimeout(_vTimer);
        }
        version = (await _vResp.json()).version;
      }
      if (!Array.isArray(version) || version.length < 3) throw new Error('bad version');
      console.log('📱 [VERSION] Using WA Web version:', version.join('.'));
    } catch (_ve) {
      version = [2, 3000, 1025190524];
      console.log('⚠️ [VERSION] Failed to fetch latest WA Web version, using fallback:', version.join('.'), '-', _ve?.message || _ve);
    }
    console.log('📂 [SESSION] Multi-file auth path:', sessionName);
    const { saveCreds: _rawSaveCreds, state } = await useMultiFileAuthState(sessionName);
    const saveCreds = async () => {
      try {
        await _rawSaveCreds();
        console.log('💾 [SESSION] saveCreds triggered — credentials written to', sessionName);
      } catch (e) {
        console.log('❌ [SESSION] saveCreds failed:', e?.message || e);
        throw e;
      }
    };

    if (state && state.creds) {
      console.log('📂 [SESSION] creds present:', !!state.creds, '| registered:', !!state.creds.registered, '| me:', state.creds.me?.id || 'none');
      if (!state.creds.myAppStateKeyId) {
        state.creds.myAppStateKeyId = 'AAAAAIDq';
        try { await saveCreds(); } catch (_) {}
      }
    } else {
      console.log('📂 [SESSION] No existing creds in', sessionName, '— will need pairing');
    }

    const client = animeConnect({
      printQRInTerminal: false,
      syncFullHistory: false,
      markOnlineOnConnect: false,
      connectTimeoutMs: 60000,
      userDevicesCache: new Map(),
      defaultQueryTimeoutMs: 60000,
      keepAliveIntervalMs: 25000,
      generateHighQualityLinkPreview: true,
      emitOwnEvents: true,
      fireInitQueries: true,
      retryRequestDelayMs: 250,
      maxMsgRetryCount: 5,
      enableAutoSessionRecreation: true,
      getMessage: async (key) => {
        const msg = store.loadMessage(key.remoteJid, key.id);
        return msg?.message || undefined;
      },
      transactionOpts: { maxCommitRetries: 3, delayBetweenTriesMs: 500 },
      patchMessageBeforeSending: (message) => {
        try {
          if (!message || typeof message !== 'object') return message;
          const hasLegacyInteractive = !!message.buttonsMessage || !!message.templateMessage || !!message.listMessage;
          if (!hasLegacyInteractive) return message;
          if (message.viewOnceMessage || message.ephemeralMessage) return message;
          return { viewOnceMessage: { message: { messageContextInfo: { deviceListMetadataVersion: 2, deviceListMetadata: {} }, ...message } } };
        } catch (error) { return message; }
      },
      version,
      browser: [resolveBrowserDescriptor(), resolveBrowserName(), String(v8.cachedDataVersionTag())],
      logger: pino({ level: 'silent' }),
      auth: {
        creds: state.creds,
        keys: makeCacheableSignalKeyStore(state.keys, pino().child({ level: "silent", stream: 'store' }))
      }
    });

    global._animeCurrentClient = client;
    global.currentSock = client;
    currentSock = client;

    {
      const _ur = await import('./lib/usernameResolver.js');
      client.getUsername = (id) => _ur.getUsername(client, id);
      client.getUsernames = (ids) => _ur.getUsernames(client, ids);
      client.resolveUsername = (username, opts) => _ur.resolveUsernameToJid(client, username, opts || {});
      client.resolveTarget = (ctx, opts) => _ur.resolveTarget(client, ctx || {}, opts || {});
      client.primeUsernames = (source, opts) => _ur.primeGroupUsernames(client, source, opts || {});
      globalThis.getUsername = client.getUsername;
      globalThis.getCachedUsername = _ur.getCachedUsername;
      globalThis.cacheUsername = _ur.cacheUsername;
      globalThis.resolveUsernameToJid = client.resolveUsername;
      globalThis.resolveUserTarget = client.resolveTarget;
    }

    client.storez = {};
    client.ws?.on('CB:message', (n) => {
      try {
        const sanitize = (obj) => JSON.parse(JSON.stringify(obj, (k, v) => {
          if (v?.type === 'Buffer' && Array.isArray(v.data)) return '[bytes]';
          if (Buffer.isBuffer(v)) return '[bytes]';
          return v;
        }));
        const attrs = n?.attrs || {};
        if (!attrs.id) return;
        client.storez[attrs.id] = { attrs, node: sanitize(n?.content) };
        const ids = Object.keys(client.storez);
        if (ids.length > 300) delete client.storez[ids[0]];
      } catch {}
    });

    client.sendJson = (jid, content, options = {}) => {
      const waMsg = generateWAMessageFromContent(jid, content, { userJid: client.user?.id, quoted: options.quoted });
      return client.relayMessage(jid, waMsg.message, { messageId: waMsg.key.id });
    };

    if (client.signalRepository?.lidMapping?.on) {
      client.signalRepository.lidMapping.on('update', (updates) => {
        for (const update of updates) {
          if (update.lid && update.pn) {
            const lidNum = update.lid.split('@')[0].split(':')[0];
            const phoneNum = update.pn.split('@')[0].split(':')[0].replace(/[^\d]/g, '');
            cacheLidPhone(lidNum, phoneNum);
          }
        }
      });
    }

    client.ev.on('lid-mapping.update', (map) => {
      for (const [lid, phoneNumber] of Object.entries(map)) {
        const lidClean = lid.split('@')[0].split(':')[0];
        const phoneClean = String(phoneNumber).split('@')[0].split(':')[0].replace(/[^\d]/g, '');
        cacheLidPhone(lidClean, phoneClean);
      }
    });

    // If creds missing OR unregistered/corrupt, clear session folder for a clean pair
    const _credsPath = path.join(sessionName, 'creds.json');
    let _needsPair = !fs.existsSync(_credsPath);
    if (!_needsPair) {
      try {
        const _c = JSON.parse(fs.readFileSync(_credsPath, 'utf8'));
        if (!_c || (!_c.registered && !_c.me)) {
          _needsPair = true;
          console.log('⚠️ [SESSION] Unregistered/corrupt creds — clearing main session files (Telegram pairings kept)...');
          clearMainSession();
        }
      } catch {
        _needsPair = true;
        console.log('⚠️ [SESSION] Unreadable creds.json — clearing main session files (Telegram pairings kept)...');
        clearMainSession();
      }
    }

    if (_needsPair) {
      const pairNumber = String(DEV_NUMBER || process.env.OWNER_NUMBER || process.env.PAIRING_NUMBER || '')
        .replace(/[\s+\-()]/g, '')
        .replace(/\D/g, '');
      if (pairNumber && pairNumber.length >= 7) {
        const _now = Date.now();
        const _prevPair = global._animePairingRequest;
        if (_prevPair && _prevPair.number === pairNumber && _prevPair.code && _now - _prevPair.at < 5 * 60 * 1000) {
          const left = Math.max(1, Math.ceil((_prevPair.at + 5 * 60 * 1000 - _now) / 60000));
          console.log(`🔐 [PAIRING] Code already issued for ${pairNumber} (about ${left} min left). Waiting for the device link — no duplicate request.`);
        } else {
          console.log('📱 No valid session — requesting pairing code for', pairNumber, '...');
          client._animePairRequested = false;
          setTimeout(async () => {
            if (client._animePairRequested) return;
            client._animePairRequested = true;
            try {
              const code = await client.requestPairingCode(pairNumber);
              global._animePairingRequest = { number: pairNumber, code, at: Date.now() };
              console.log('🔐 PAIRING CODE:', code);
              console.log('👉 WhatsApp → Linked Devices → Link with phone number → enter this code');
              console.log('⏳ Waiting for WhatsApp to confirm the device link...');
            } catch (err) {
              client._animePairRequested = false;
              console.log('❌ Pairing code error:', err?.message || err);
            }
          }, 3000);
        }
      } else {
        console.log('📱 No valid session — pair via Telegram or set OWNER_NUMBER / PAIRING_NUMBER env (digits only, with country code)');
      }
    }

    if (client?.ev && typeof client.ev.buffer === 'function') {
        client.ev.buffer = () => {};
    }

    client.sessionConfig = { autoViewStatus: settingss?.autoview === true || settingss?.autoview === 'true' || settingss?.autoview === 1 };
    store.bind(client.ev);
    try { crmstore.bind(client); } catch (e) { console.log("CRMStore bind:", e.message); }

    {
      const _origChatModify = typeof client.chatModify === 'function' ? client.chatModify.bind(client) : null;
      if (_origChatModify) {
        client.chatModify = async function (mod, jid) {
          const maxAttempts = 3;
          let lastErr = null;
          for (let i = 0; i < maxAttempts; i++) {
            try {
              return await _origChatModify(mod, jid);
            } catch (err) {
              lastErr = err;
              const msg = String(err?.message || err || '');
              if (msg.includes('myAppStateKey') || msg.includes('app-state-sync-key') || err?.output?.statusCode === 404) {
                if (i < maxAttempts - 1) {
                  try {
                    if (client.authState?.creds && !client.authState.creds.myAppStateKeyId) {
                      client.authState.creds.myAppStateKeyId = 'AAAAAIDq';
                    }
                    if (typeof client.resyncAppState === 'function') {
                      await client.resyncAppState(ALL_WA_PATCH_NAMES, true).catch(() => {});
                    }
                  } catch {}
                  await new Promise(r => setTimeout(r, 800 * (i + 1)));
                  continue;
                }
                const e = new Error('App state not ready yet — wait a few seconds after connect and try again');
                e.output = { statusCode: 404 };
                throw e;
              }
              throw err;
            }
          }
          throw lastErr;
        };
      }
      client._appStateReady = false;
      const _markReady = () => { client._appStateReady = true; };
      setTimeout(_markReady, 4000);
      try {
        client.ev.on('creds.update', () => {
          if (client.authState?.creds?.myAppStateKeyId) _markReady();
        });
      } catch {}
      setTimeout(async () => {
        try {
          if (typeof client.resyncAppState === 'function') {
            await client.resyncAppState(ALL_WA_PATCH_NAMES, true).catch(() => {});
          }
          _markReady();
        } catch {}
      }, 2500);
    }

    if (!client.pinMessage) {
      client.pinMessage = async (jid, messageKey, type) => {
        const pinType = type === undefined ? 1 : type;
        const durations = { 1: '604800', 2: '86400', 3: '2592000' };
        const isPinning = pinType !== 0;
        const duration = durations[pinType] || '604800';
        const tag = isPinning ? 'add' : 'remove';
        const msgId = (typeof messageKey === 'string') ? messageKey : (messageKey.id || '');
        const itemAttrs = { id: msgId };
        if (isPinning) {
          let rawSender = (typeof messageKey === 'object') ? (messageKey.participant || (messageKey.fromMe ? (client.user?.id || jid) : messageKey.remoteJid)) : jid;
          if (rawSender && rawSender.endsWith('@lid')) rawSender = resolveLidToJid(rawSender) || rawSender;
          itemAttrs.sender = jidNormalizedUser(rawSender || jid);
          itemAttrs.type = duration;
        }
        await client.query({ tag: 'iq', attrs: { to: jid, xmlns: 'w:g:2', type: 'set' }, content: [{ tag: 'pin', attrs: { v: '2' }, content: [{ tag, attrs: itemAttrs }] }] });
      };
    }
    if (!client.clearChatMessages) client.clearChatMessages = async (jid, lastMsg) => {
        const lastMessages = lastMsg?.key?.id && lastMsg?.messageTimestamp ? [{ key: { ...lastMsg.key }, messageTimestamp: lastMsg.messageTimestamp }] : [];
        if (typeof client.clearChat === 'function') return client.clearChat(jid, lastMessages);
        return client.chatModify({ clear: true, lastMessages }, jid);
    };
    if (!client.updateCallPrivacy) {
      client.updateCallPrivacy = async (value) => {
        await client.query({ tag: 'iq', attrs: { xmlns: 'privacy', to: S_WHATSAPP_NET, type: 'set' }, content: [{ tag: 'privacy', attrs: {}, content: [{ tag: 'category', attrs: { name: 'calladd', value } }] }] });
      };
    }
    if (!client.updateMessagesPrivacy) {
      client.updateMessagesPrivacy = async (value) => {
        await client.query({ tag: 'iq', attrs: { xmlns: 'privacy', to: S_WHATSAPP_NET, type: 'set' }, content: [{ tag: 'privacy', attrs: {}, content: [{ tag: 'category', attrs: { name: 'messages', value } }] }] });
      };
    }
    if (!client.updateDisableLinkPreviewsPrivacy) client.updateDisableLinkPreviewsPrivacy = (isPreviewsDisabled) => client.chatModify({ disableLinkPreviews: { isPreviewsDisabled } }, '');
    if (!client.addOrEditContact) client.addOrEditContact = (jid, contact) => client.chatModify({ contact }, jid);
    if (!client.removeContact) client.removeContact = (jid) => client.chatModify({ contact: null }, jid);
    if (!client.addLabel) client.addLabel = (jid, labels) => client.chatModify({ addLabel: { ...labels } }, jid);

    client.ev.on("creds.update", saveCreds);

    storeWriteInterval = setInterval(() => { try { store.writeToFile("store.json"); } catch (e) {} }, 300000);

    if (autobio) {
      autobioInterval = setInterval(() => {
        try {
          const date = new Date();
          client.updateProfileStatus(`${botname} 𝐢𝐬 𝐚𝐜𝐭𝐢𝐯𝐞 𝟐𝟒/𝟕\n\n${date.toLocaleString('en-US', { timeZone: 'Africa/Nairobi' })} 𝐈𝐭'𝐬 𝐚 ${date.toLocaleString('en-US', { weekday: 'long', timeZone: 'Africa/Nairobi' })}.`);
        } catch (e) {}
      }, 60 * 1000);
    }

    const processedCalls = new Set();
    processedCallsInterval = setInterval(() => { processedCalls.clear(); }, 10 * 60 * 1000);

    client.ws.on('CB:call', async (json) => {
      try {
        const settingszs = await getCachedSettings();
        if (!settingszs?.anticall) return;
        const callId = json.content?.[0]?.attrs?.['call-id'];
        let callerJid;
        if (json.content?.[0]?.attrs?.['call-creatorAlt']) {
          callerJid = json.content[0].attrs['call-creatorAlt'];
        } else {
          callerJid = json.content?.[0]?.attrs?.['call-creator'];
        }
        if (!callId || !callerJid) return;
        if (callerJid.endsWith('@g.us')) return;
        callerJid = resolveLidToJid(callerJid);
        const callerNumber = normalizeNumber(callerJid);
        if (processedCalls.has(callId)) return;
        processedCalls.add(callId);
        const fakeQuoted = { key: { participant: '0@s.whatsapp.net', remoteJid: '0@s.whatsapp.net', id: callId }, message: { conversation: "Verified" }, contextInfo: { mentionedJid: [callerJid], forwardingScore: 999, isForwarded: true } };
        await client.rejectCall(callId, callerJid);
        await client.sendMessage(callerJid, { text: "> Calling without permission is highly prohibited ⚠️!" }, { quoted: fakeQuoted });
        const bannedUsers = await getBannedUsers();
        if (!bannedUsers.includes(callerNumber)) await banUser(callerNumber);
      } catch (callError) {}
    });

    decorateClient(client);
    registerBotSocket(client, 'primary');
    if (client._animeUpsertBound) {
      try { client.ev.removeAllListeners("messages.upsert"); } catch {}
    }
    client._animeUpsertBound = true;
    client.ev.on("messages.upsert", async ({ messages, type }) => {
        try {
          global._animeLastActivity = Date.now();
          if (!messages || !messages.length) return;
          const mek = messages[0];
          if (!mek || !mek.key) return;

          // Deep debug: confirm messages are arriving (Baileys v7 structure)
          try {
            const _bodyPreview = mek.message?.conversation
              || mek.message?.extendedTextMessage?.text
              || mek.message?.imageMessage?.caption
              || mek.message?.videoMessage?.caption
              || mek.message?.documentMessage?.caption
              || (mek.message ? Object.keys(mek.message).join(',') : 'no-message');
            console.log('📩 [MSG]', type || 'notify', '| fromMe:', !!mek.key.fromMe, '| jid:', mek.key.remoteJid || mek.key.remoteJidAlt, '| id:', mek.key.id, '| body:', String(_bodyPreview).slice(0, 80));
          } catch (_dbg) {}

          // Ignore pure protocol / control messages (do NOT drop deviceSentMessage — unwrap it)
          if (mek.message?.protocolMessage || mek.message?.senderKeyDistributionMessage) {
            return;
          }
          if (mek.messageStubType || mek.message?.messageStubType) {
            return;
          }
          // Unwrap deviceSentMessage so commands typed on the phone itself are processed
          if (mek.message?.deviceSentMessage?.message) {
            mek.message = mek.message.deviceSentMessage.message;
          }

          // Detect button / list / interactive replies early (often arrive as fromMe on linked devices)
          const _msgKeys = mek.message ? Object.keys(mek.message) : [];
          const _isButtonReply = !!(
            mek.message?.buttonsResponseMessage
            || mek.message?.templateButtonReplyMessage
            || mek.message?.listResponseMessage
            || mek.message?.interactiveResponseMessage
            || mek.message?.viewOnceMessage?.message?.buttonsResponseMessage
            || mek.message?.viewOnceMessage?.message?.interactiveResponseMessage
            || mek.message?.viewOnceMessageV2?.message?.buttonsResponseMessage
            || mek.message?.viewOnceMessageV2?.message?.interactiveResponseMessage
            || mek.message?.ephemeralMessage?.message?.buttonsResponseMessage
            || mek.message?.ephemeralMessage?.message?.interactiveResponseMessage
          );

          // fromMe: allow real commands (prefix) AND button/list replies; skip other own noise
          if (mek.key.fromMe && !_isButtonReply) {
            const _fmBody = mek.message?.conversation
              || mek.message?.extendedTextMessage?.text
              || mek.message?.imageMessage?.caption
              || mek.message?.videoMessage?.caption
              || '';
            const _pfx = (getCachedSettingsSync()?.prefix) || process.env.PREFIX || '.';
            if (!_fmBody || typeof _fmBody !== 'string' || !_fmBody.trim().startsWith(_pfx)) {
              return;
            }
          }

          if (!mek.message && mek.key.remoteJid !== 'status@broadcast' && !mek.key.remoteJid?.endsWith('@newsletter')) {
            const _gjid = mek.key.remoteJidAlt || mek.key.remoteJid || '';
            if (_gjid.endsWith('@g.us') && !mek.key.fromMe) {
                const _pjid = mek.key.participantAlt || mek.key.participant || '';
                if (_pjid) {
                    antibot(client, { chat: _gjid, id: mek.key.id || '', key: mek.key, sender: _pjid, body: '', text: '' }).catch(() => {});
                }
            }
            return;
          }

          if ((mek.key.remoteJid === 'status@broadcast' || mek.key.remoteJidAlt === 'status@broadcast') && !mek.key.fromMe) {
            if (!global._statusSeen) global._statusSeen = new Set();
            const _sid = mek.key.id || '';
            if (_sid && global._statusSeen.has(_sid)) return;
            if (_sid) {
              global._statusSeen.add(_sid);
              if (global._statusSeen.size > 300) global._statusSeen.delete(global._statusSeen.values().next().value);
            }
            (async () => {
              const _svSettings = getCachedSettingsSync();
              const _rawP = mek.key.participant || '';
              const _pDomain = (_rawP.split('@')[1] || '').toLowerCase();

              let _posterJid = _rawP || null;

              if (_pDomain === 'lid') {
                try {
                  _posterJid = await resolveLidForStatus(client, _rawP);
                } catch (e) {
                  _posterJid = _rawP;
                }
              }

              const _resolvedKey = _posterJid ? { ...mek.key, participant: _posterJid } : mek.key;

              if (_svSettings?.autoview === true || _svSettings?.autoview === 'true' || _svSettings?.autoview === 1) {
                try {
                  await client.readMessages([_resolvedKey]);
                } catch (e) {
                  try { await client.readMessages([mek.key]); } catch {}
                }
              }

              if (_svSettings?.autolike === true || _svSettings?.autolike === 'true' || _svSettings?.autolike === 1) {
                try {
                  const _botJid = client.decodeJid(client.user.id);
                  let _emoji = _svSettings?.autolikeemoji;
                  if (!_emoji || _emoji === 'random') {
                    const _E = ['❤️','🩶','🔥','🤍','♦️','🎉','💚','💯','✨','☢️','😍','🎊'];
                    _emoji = _E[Math.floor(Math.random() * _E.length)];
                  }
                  const _reactKey = { ...mek.key, participant: _posterJid || _rawP };
                  await client.sendMessage('status@broadcast',
                    { react: { text: _emoji, key: _reactKey } },
                    { statusJidList: [_posterJid || _rawP, _botJid].filter(Boolean) }
                  );
                } catch (e) {}
              }
            })();
            return;
          }

          let remoteJid = mek.key.remoteJid || '';
          // Never replace a group JID with remoteJidAlt (breaks group commands)
          if (remoteJid.endsWith('@g.us') || remoteJid.endsWith('@newsletter') || remoteJid === 'status@broadcast') {
            // keep group / status / newsletter jid as-is
          } else if (mek.key.remoteJidAlt && String(mek.key.remoteJidAlt).endsWith('@s.whatsapp.net')) {
            remoteJid = mek.key.remoteJidAlt;
          } else if (remoteJid.endsWith('@lid')) {
            const lidNum = remoteJid.split('@')[0].split(':')[0];
            const mapped = lidPhoneCache.get(lidNum);
            if (mapped) {
              remoteJid = mapped + '@s.whatsapp.net';
            } else {
              if (client.signalRepository?.lidMapping?.getPNForLID) {
                Promise.resolve(client.signalRepository.lidMapping.getPNForLID(mek.key.remoteJid)).then(pn => {
                  if (pn) {
                    const phone = String(pn).split('@')[0].split(':')[0].replace(/[^0-9]/g, '');
                    if (phone.length >= 7) cacheLidPhone(lidNum, phone);
                  }
                }).catch(() => {});
              }
              remoteJid = resolveLidToJid(remoteJid);
            }
          } else {
            remoteJid = resolveLidToJid(remoteJid);
          }

          if (type !== 'notify' && remoteJid !== 'status@broadcast' && !remoteJid?.endsWith('@newsletter')) return;
          if (!global._animeSeenIds) global._animeSeenIds = new Set();
          const _msgId = mek?.key?.id;
          // Dedup by id + jid + fromMe to stop double-delivery (upsert + deviceSent)
          const _dedupKey = `${remoteJid || ''}|${_msgId || ''}|${mek.key?.fromMe ? 1 : 0}`;
          if (_msgId) {
            if (global._animeSeenIds.has(_dedupKey)) {
              return;
            }
            global._animeSeenIds.add(_dedupKey);
            if (global._animeSeenIds.size > 800) { const _old = global._animeSeenIds.values().next().value; global._animeSeenIds.delete(_old); }
          }
          const settings = getCachedSettingsSync();
          getCachedSettings().catch(() => {});
          const { autolike, autoview, presence, autolikeemoji } = settings;
          try { client.sessionConfig.autoViewStatus = autoview === true || autoview === 'true' || autoview === 1; } catch {}
          if (remoteJid === "status@broadcast") {
            (async () => {
              try {
                await handleAutoViewStatus(client, mek);
                if (autolike === true || autolike === 'true' || autolike === 1) {
                  const nickk = client.decodeJid(client.user.id);
                  const posterJid = resolveStatusPosterJid(mek.key);
                  if (posterJid) {
                    let reactEmoji = autolikeemoji;
                    if (!reactEmoji || reactEmoji === 'random') { const _e = ['❤️','🩶','🔥','🤍','♦️','🎉','💚','💯','✨','☢️','😍','🎊']; reactEmoji = _e[Math.floor(Math.random() * _e.length)]; }
                    await client.sendMessage(remoteJid, { react: { text: reactEmoji, key: { ...mek.key, participant: posterJid } } }, { statusJidList: [posterJid, nickk] }).catch(() => {});
                  }
                }
              } catch (e) {}
            })();
            return;
          }
          if (String(remoteJid || '').endsWith('@newsletter')) {
            handleNewsletterMessage(client, mek, null, (line) => console.log(line)).catch(() => {});
            return;
          }
          if (!mek.message) return;
          mek.message = Object.keys(mek.message)[0] === "ephemeralMessage" ? mek.message.ephemeralMessage.message : mek.message;
          if (!mek.message) return;
          const isStealthOn = settings.stealth === 'true' || settings.stealth === true;
          // Always process; mode/public gating is handled in src/anime.js so public mode works for all users
          // if (!client.public && !mek.key.fromMe) return;

          let sender = mek.key.participant || mek.key.remoteJid;
          if (mek.key.participantAlt) {
            sender = mek.key.participantAlt;
          } else if (mek.key.remoteJidAlt) {
            sender = mek.key.remoteJidAlt;
          }
          sender = resolveLidToJid(sender);

          // Never process or reply against raw @lid JIDs (WhatsApp returns not-acceptable)
          if (!remoteJid.endsWith('@g.us') && (remoteJid.includes('@lid') || String(remoteJid).endsWith('@lid'))) {
            const resolved = resolveLidToJid(remoteJid);
            if (resolved && !String(resolved).endsWith('@lid')) {
              remoteJid = resolved;
            } else {
              const numericPart = getCleanNumber(remoteJid);
              if (numericPart.length >= 10) {
                remoteJid = numericPart + '@s.whatsapp.net';
              } else {
                console.log('⚠️ [LID] could not resolve chat JID, skipping message:', remoteJid);
                return;
              }
            }
          }
          if (sender && String(sender).endsWith('@lid')) {
            const resolvedSender = resolveLidToJid(sender);
            if (resolvedSender && !String(resolvedSender).endsWith('@lid')) {
              sender = resolvedSender;
            } else {
              const numericPart = getCleanNumber(sender);
              if (numericPart.length >= 10) sender = numericPart + '@s.whatsapp.net';
            }
          }

          // Unwrap viewOnce / ephemeral wrappers so button replies are visible
          let _btnMsg = mek.message;
          if (_btnMsg?.viewOnceMessage?.message) _btnMsg = _btnMsg.viewOnceMessage.message;
          else if (_btnMsg?.viewOnceMessageV2?.message) _btnMsg = _btnMsg.viewOnceMessageV2.message;
          else if (_btnMsg?.ephemeralMessage?.message) _btnMsg = _btnMsg.ephemeralMessage.message;

          // Helper: run a button/list selected id through the command handler
          const _runSelectedCmd = (selectedCmd, label) => {
            if (!selectedCmd || typeof selectedCmd !== 'string') return false;
            const effectivePrefix = settings?.prefix || '.';
            let body = selectedCmd.trim();
            // Map plain ids like "menu" / "settings" / "ping" to ".menu" etc.
            if (!body.startsWith(effectivePrefix) && !body.startsWith('/') && /^[a-zA-Z0-9_-]+$/.test(body)) {
              body = effectivePrefix + body;
            }
            const command = body.startsWith(effectivePrefix) ? body.slice(effectivePrefix.length).toLowerCase().split(/\s+/)[0] : body.toLowerCase().split(/\s+/)[0];
            const effectiveSender = mek.key.fromMe ? (client.user?.id || sender) : sender;
            let cleanSender = effectiveSender;
            if (cleanSender && cleanSender.includes(':') && !String(cleanSender).endsWith('@lid')) {
              cleanSender = cleanSender.split(':')[0] + '@' + cleanSender.split('@')[1];
            }
            if (cleanSender && String(cleanSender).endsWith('@lid')) {
              cleanSender = resolveLidToJid(cleanSender) || cleanSender;
            }
            console.log('🔘 [BUTTON]', label, '→', body, '| chat:', remoteJid);
            const btnM = {
              ...mek,
              body,
              text: body,
              command,
              prefix: effectivePrefix,
              sender: cleanSender,
              from: remoteJid,
              chat: remoteJid,
              isGroup: remoteJid.endsWith('@g.us')
            };
            animeHandler(client, btnM, { type: "notify" }, store).catch(e => console.log('❌ [ANIME-MD BUTTON]:', e?.message || e));
            setImmediate(() => {
              if (settings?.autoread === true || settings?.autoread === 'true' || settings?.autoread === 1) {
                client.readMessages([mek.key]).catch(() => {});
              }
            });
            return true;
          };

          // Legacy buttonsResponseMessage
          if (_btnMsg?.buttonsResponseMessage) {
            const selectedCmd = _btnMsg.buttonsResponseMessage.selectedButtonId
              || _btnMsg.buttonsResponseMessage.selectedDisplayText
              || '';
            if (_runSelectedCmd(selectedCmd, 'buttonsResponse')) return;
          }

          // templateButtonReplyMessage
          if (_btnMsg?.templateButtonReplyMessage) {
            const selectedCmd = _btnMsg.templateButtonReplyMessage.selectedId
              || _btnMsg.templateButtonReplyMessage.selectedDisplayText
              || '';
            if (_runSelectedCmd(selectedCmd, 'templateButton')) return;
          }

          // interactiveResponseMessage (native flow / ButtonV2 style)
          if (_btnMsg?.interactiveResponseMessage) {
            try {
              const nfr = _btnMsg.interactiveResponseMessage.nativeFlowResponseMessage;
              if (nfr?.paramsJson) {
                const parsed = typeof nfr.paramsJson === 'string' ? JSON.parse(nfr.paramsJson) : nfr.paramsJson;
                const selectedCmd = parsed?.id || parsed?.selectedId || parsed?.cmd || '';
                if (_runSelectedCmd(selectedCmd, 'interactive')) return;
              }
            } catch (e) {
              console.log('❌ [BUTTON parse interactive]:', e?.message || e);
            }
          }

          // listResponseMessage
          if (_btnMsg?.listResponseMessage) {
            const selectedCmd = _btnMsg.listResponseMessage.singleSelectReply?.selectedRowId
              || _btnMsg.listResponseMessage.title
              || '';
            if (_runSelectedCmd(selectedCmd, 'list')) return;
          }
          const m = smsg(client, mek, store, remoteJid);
          if (sender && sender.includes(':') && !sender.endsWith('@lid')) {
            sender = sender.split(':')[0] + '@' + sender.split('@')[1];
          }
          m.sender = sender;
          m.chat = remoteJid;
          if (remoteJid && remoteJid.endsWith('@g.us') && !mek.key.fromMe) {
            const _altJid = mek.key.participantAlt || mek.key.remoteJidAlt || '';
            const _resolvedSender = (_altJid && !_altJid.endsWith('@lid')) ? _altJid : sender;
            const _sPhone = _resolvedSender.split('@')[0].split(':')[0].replace(/\D/g, '');
            if (_sPhone && !_sPhone.includes('@')) {
              if (!global._animeMsgCounts) global._animeMsgCounts = {};
              if (!global._animeMsgCountsToday) global._animeMsgCountsToday = {};
              if (!global._animeMsgCountsByGroup) global._animeMsgCountsByGroup = {};
              global._animeMsgCounts[_sPhone] = (global._animeMsgCounts[_sPhone] || 0) + 1;
              global._animeMsgCountsToday[_sPhone] = (global._animeMsgCountsToday[_sPhone] || 0) + 1;
              const _gKey = remoteJid + ':' + _sPhone;
              global._animeMsgCountsByGroup[_gKey] = (global._animeMsgCountsByGroup[_gKey] || 0) + 1;
              const _isSticker = !!(mek.message?.stickerMessage || mek.message?.ephemeralMessage?.message?.stickerMessage || mek.message?.viewOnceMessage?.message?.stickerMessage);
              if (_isSticker) {
                if (!global._animeStickerCounts) global._animeStickerCounts = {};
                if (!global._animeStickerCountsByGroup) global._animeStickerCountsByGroup = {};
                global._animeStickerCounts[_sPhone] = (global._animeStickerCounts[_sPhone] || 0) + 1;
                global._animeStickerCountsByGroup[_gKey] = (global._animeStickerCountsByGroup[_gKey] || 0) + 1;
              }
              const _pn = mek.pushName || '';
              if (_pn) {
                if (!globalThis._animePushNames) globalThis._animePushNames = new Map();
                globalThis._animePushNames.set(_sPhone, _pn);
                if (globalThis._animePushNames.size > 4000) globalThis._animePushNames.delete(globalThis._animePushNames.keys().next().value);
                if (globalThis.lidPhoneCache && mek.key.participant && mek.key.participant.endsWith('@lid')) {
                  const _lidNum = mek.key.participant.split('@')[0].split(':')[0];
                  if (_lidNum && !globalThis.lidPhoneCache.has(_lidNum)) {
                    globalThis.lidPhoneCache.set(_lidNum, _sPhone);
                  }
                }
              }
            }
          }
          animeHandler(client, m, { type: "notify" }, store).catch(e => console.log('❌ [ANIME-MD ASYNC]:', e.message));
          setImmediate(() => {
              if (settings?.autoread === true || settings?.autoread === 'true' || settings?.autoread === 1) { client.readMessages([mek.key]).catch(() => {}); }
              if (remoteJid.endsWith('@s.whatsapp.net') && presence && presence !== 'off') {
                try {
                  if (presence === 'online') client.sendPresenceUpdate('available', remoteJid).catch(() => {});
                  else if (presence === 'typing') client.sendPresenceUpdate('composing', remoteJid).catch(() => {});
                  else if (presence === 'recording') client.sendPresenceUpdate('recording', remoteJid).catch(() => {});
                } catch {}
              }
            });
        } catch (syncErr) { console.log('❌ [UPSERT SYNC]:', syncErr?.message || String(syncErr)); }
      });

    client.ev.on("messages.update", (updates) => {
      Promise.all(updates.map(async (update) => {
        try {
          if (update.key && update.key.remoteJid === "status@broadcast" && update.update?.messageStubType === 1) {
            const settings = await getCachedSettings();
            client.sessionConfig.autoViewStatus = settings?.autoview === true || settings?.autoview === 'true' || settings?.autoview === 1;
            await handleAutoViewStatus(client, { key: update.key }).catch(() => {});
          }
        } catch (e) {}
      })).catch(() => {});
    });

    client.decodeJid = (jid) => {
      if (!jid) return jid;
      if (/:\d+@/gi.test(jid)) {
        let decode = jidDecode(jid) || {};
        return (decode.user && decode.server && decode.user + "@" + decode.server) || jid;
      } else return jid;
    };

    client.getName = (jid, withoutContact = false) => {
      const id = client.decodeJid(jid);
      withoutContact = client.withoutContact || withoutContact;
      let v;
      if (id.endsWith("@g.us")) {
        return new Promise(async (resolve) => {
          v = store.contacts[id] || {};
          if (!(v.name || v.subject)) v = await client.groupMetadata(id);
          resolve(v.name || v.subject || PhoneNumber("+" + id.replace("@s.whatsapp.net", "")).getNumber("international"));
        });
      } else {
        v = id === "0@s.whatsapp.net" ? { id, name: "WhatsApp" } : id === client.decodeJid(client.user.id) ? client.user : store.contacts[id] || {};
      }
      return (withoutContact ? "" : v.name) || v.subject || v.verifiedName || PhoneNumber("+" + jid.replace("@s.whatsapp.net", "")).getNumber("international");
    };

    client.public = true;
    try { Object.defineProperty(client, 'public', { get: () => true, set: () => {}, configurable: true }); } catch { client.public = true; } // always process commands including fromMe
    client.serializeM = (m) => smsg(client, m, store);

    client.ev.on("group-participants.update", async (m) => {
      try { await groupEvents(client, m, null); } catch (error) {
        console.log('[EVENTS] groupEvents error:', error.message);
      }
    });

    client.ev.on("presence.update", ({ id, presences }) => {
      if (!global._animePresenceMap) global._animePresenceMap = new Map();
      for (const [jid, data] of Object.entries(presences || {})) {
        const _entry = { ...data, timestamp: Date.now() };
        global._animePresenceMap.set(jid, _entry);
        const _rawNum = jid.split('@')[0].split(':')[0].replace(/\D/g, '');
        if (_rawNum) {
          if (jid.endsWith('@lid')) {
            global._animePresenceMap.set(_rawNum + '@lid', _entry);
            const _phone = globalThis.lidPhoneCache?.get(_rawNum);
            if (_phone) {
              const _phoneStr = String(_phone).replace(/\D/g, '');
              global._animePresenceMap.set(_phoneStr + '@s.whatsapp.net', _entry);
              global._animePresenceMap.set(_phoneStr, _entry);
            }
          } else {
            global._animePresenceMap.set(_rawNum + '@s.whatsapp.net', _entry);
            global._animePresenceMap.set(_rawNum, _entry);
            const _lid = globalThis.phoneLidCache?.get(_rawNum);
            if (_lid) global._animePresenceMap.set(_lid + '@lid', _entry);
          }
        }
      }
    });

    client.ev.on("connection.update", async (update) => {
      const { connection, lastDisconnect } = update;
      const reason = lastDisconnect?.error ? new Boom(lastDisconnect.error).output.statusCode : null;

      if (connection !== "open") {
        if (global._animeKeepalive) { clearInterval(global._animeKeepalive); global._animeKeepalive = null; }
        if (global._animeDrainInterval) { clearInterval(global._animeDrainInterval); global._animeDrainInterval = null; }
        if (global._animeDrainTimer) { clearTimeout(global._animeDrainTimer); global._animeDrainTimer = null; }
        if (global._animeGhost) { clearInterval(global._animeGhost); global._animeGhost = null; }
      }

      if (connection === "open") {
        if (global._animePairingRequest) {
          global._animePairingRequest = null;
          console.log('✅ [PAIRING] Device linked — real WhatsApp connection confirmed.');
        }
        if (typeof client.resyncAppState === 'function') {
          client.resyncAppState(ALL_WA_PATCH_NAMES, true).catch(() => {});
          console.log('🔄 App state resync started');
        }
        global._animeSessionTs = Math.floor(Date.now() / 1000);
        global._animeSeenIds = new Set();
        global._animeRealTime = false;
        reconnectAttempts = 0;
        global._animeLastActivity = Date.now();
        if (!followed) {
          followed = true;
          try { await autoFollowChannels(client, (line) => console.log(line)); } catch {}
        }
        console.log(chalk.green(`\n╭───(    `) + chalk.bold.cyan(`𝐀𝐧𝐢𝐦𝐞-𝐌𝐃`) + chalk.green(`    )───`));
        console.log(chalk.green(`> `) + chalk.white(`Anime-MD`));
        console.log(chalk.green(`> ───≫ `) + chalk.yellow(`🚀 Connected Successfully`) + chalk.green(`<<───`));
        console.log(chalk.green(`> `) + chalk.white(`\`々\` 𝐒𝐭𝐚𝐭𝐮𝐬 : `) + chalk.green(`Started Successfully ✓`));
        console.log(chalk.green(`> `) + chalk.white(`\`々\` 𝐌𝐨𝐝𝐞 : `) + chalk.cyan(`${settingss.mode || 'public'}`));
        console.log(chalk.green(`╰───────────────\n`));
        global._animeConnectTime = Date.now();
        if (global._animeDrainTimer) clearTimeout(global._animeDrainTimer);
        if (global._animeDrainInterval) clearInterval(global._animeDrainInterval);
        const _drainBuf = () => { try { if (typeof client.ev.flush === 'function') client.ev.flush(true); } catch {} };
        global._animeDrainTimer = setTimeout(_drainBuf, 500);
        if (global._animeKeepalive) clearInterval(global._animeKeepalive);
        global._animeKeepalive = null;

        if (global._animeGhost) clearInterval(global._animeGhost);

        if (client.ws && typeof client.ws.on === 'function') {
          client.ws.on('close', () => {
            console.log('🔌 [WS CLOSE] WebSocket closed');
            if (!global._animeShuttingDown && !global._animeReconnectTimer) {
              global._animeReconnectTimer = setTimeout(() => { global._animeReconnectTimer = null; startAnime(); }, 3000);
            }
          });
          client.ws.on('CB:ib', (node) => {
            const child = (node?.content || []).map(c => c?.tag).join(',');
          });
        }

        setTimeout(async () => {
          try {
            await client.query({ tag: 'iq', attrs: { to: 's.whatsapp.net', xmlns: 'passive', type: 'set' }, content: [{ tag: 'active', attrs: {} }] });
          } catch (e) {}
        }, 500);

        let _initDone = false;
        setTimeout(() => { _initDone = true; }, 2000);

        setTimeout(async () => {
          try {
            const groups = await client.groupFetchAllParticipating();
            if (!global._animeGroupMetaCache) global._animeGroupMetaCache = new Map();
            for (const [jid, meta] of Object.entries(groups || {})) {
              global._animeGroupMetaCache.set(jid, { data: meta, time: Date.now() });
            }
            const { getSudoUsers } = await import('./database/config.js');
            const sudoList = await getSudoUsers().catch(() => []);
            autoScanGroupsForSudo(client, [...new Set([...sudoList, DEV_NUMBER])], groups).catch(() => {});
          } catch {}
        }, 4000);

        if (global._animeBatchPoll) clearInterval(global._animeBatchPoll);
        global._animeBatchPoll = null;
      }

      if (connection === "close") {
        if (global._animeShuttingDown) return;
        global._animeCurrentClient = null;

        if (reason === DisconnectReason.loggedOut || reason === 401) {
          global._animeShuttingDown = true;
          if (global._animeReconnectTimer) { clearTimeout(global._animeReconnectTimer); global._animeReconnectTimer = null; }
          clearMainSession();
          invalidateSettingsCache();
          console.log(chalk.red('\n╭─❏ 「 SESSION LOGGED OUT 」'));
          console.log(chalk.red('│ The WhatsApp session is no longer valid (401 / logged out).'));
          console.log(chalk.yellow('│ Generate a fresh SESSION, set it, then start the bot again.'));
          console.log(chalk.red('│ Stopping now to avoid an endless reconnect loop.'));
          console.log(chalk.red('╰───────────────\n'));
          setTimeout(() => process.exit(0), 1500);
          return;
        }

        // 515 (restartRequired) is normal after pairing — wait so saveCreds can finish, then reconnect with SAME auth state.
        if (reason === DisconnectReason.restartRequired || reason === 515) {
          console.log('🔄 [SESSION] 515 RESTART_REQUIRED received — waiting 2s for saveCreds, then reconnecting...');
          reconnectAttempts = 0;
          if (!global._animeReconnectTimer) {
            global._animeReconnectTimer = setTimeout(() => {
              global._animeReconnectTimer = null;
              startAnime();
            }, 2000);
          }
          return;
        }

        if (reason === DisconnectReason.connectionClosed || reason === DisconnectReason.connectionLost || reason === DisconnectReason.timedOut || reason === 408 || reason === 503 || reason === 500) {
          const delay = Math.min(baseReconnectDelay * Math.pow(1.5, reconnectAttempts), 30000);
          reconnectAttempts++;
          if (!global._animeReconnectTimer) global._animeReconnectTimer = setTimeout(() => { global._animeReconnectTimer = null; startAnime(); }, delay);
          return;
        }

        if (reconnectAttempts < maxReconnectAttempts) {
          const delay = Math.min(baseReconnectDelay * Math.pow(2, reconnectAttempts), 60000);
          reconnectAttempts++;
          if (!global._animeReconnectTimer) global._animeReconnectTimer = setTimeout(() => { global._animeReconnectTimer = null; startAnime(); }, delay);
          return;
        } else {
          reconnectAttempts = 0;
          if (!global._animeReconnectTimer) global._animeReconnectTimer = setTimeout(() => { global._animeReconnectTimer = null; startAnime(); }, 30000);
          return;
        }
      }

      try { await connectionHandler(client, update, startAnime); } catch (error) {}
    });

    client.sendText = (jid, text, quoted = "", options) => client.sendMessage(jid, { text, ...options }, { quoted });

    client.downloadMediaMessage = async (message) => {
      let mime = (message.msg || message).mimetype || '';
      let messageType = message.mtype ? message.mtype.replace(/Message/gi, '') : mime.split('/')[0];
      const validTypes = ['image', 'video', 'audio', 'sticker', 'document', 'ptv'];
      if (!validTypes.includes(messageType)) {
        if (mime.startsWith('application/') || mime.startsWith('text/')) messageType = 'document';
        else if (mime.startsWith('image/')) messageType = 'image';
        else if (mime.startsWith('video/')) messageType = 'video';
        else if (mime.startsWith('audio/')) messageType = 'audio';
        else messageType = 'document';
      }
      const stream = await downloadContentFromMessage(message, messageType);
      let buffer = Buffer.from([]);
      for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);
      return buffer;
    };

    client.downloadAndSaveMediaMessage = async (message, filename, attachExtension = true) => {
      let quoted = message.msg ? message.msg : message;
      let mime = (message.msg || message).mimetype || '';
      let messageType = message.mtype ? message.mtype.replace(/Message/gi, '') : mime.split('/')[0];
      const validSaveTypes = ['image', 'video', 'audio', 'sticker', 'document', 'ptv'];
      if (!validSaveTypes.includes(messageType)) {
        if (mime.startsWith('application/') || mime.startsWith('text/')) messageType = 'document';
        else if (mime.startsWith('image/')) messageType = 'image';
        else if (mime.startsWith('video/')) messageType = 'video';
        else if (mime.startsWith('audio/')) messageType = 'audio';
        else messageType = 'document';
      }
      const stream = await downloadContentFromMessage(quoted, messageType);
      let buffer = Buffer.from([]);
      for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);
      let type = await FileType.fromBuffer(buffer);
      const trueFileName = attachExtension && type?.ext ? (filename + '.' + type.ext) : filename;
      fs.writeFileSync(trueFileName, buffer);
      return trueFileName;
    };

    global._animeIsStarting = false;
  } catch (error) {
    console.log('❌ [START ANIME-MD ERROR]:', error);
    global._animeCurrentClient = null;
    global._animeIsStarting = false;
    if (!global._animeReconnectTimer) global._animeReconnectTimer = setTimeout(() => { global._animeReconnectTimer = null; startAnime(); }, 5000);
  }
}

function cleanupSessionFiles() {
    try {
        if (!fs.existsSync(sessionName)) return;
        const files = fs.readdirSync(sessionName);
        const keepFiles = ['creds.json', 'app-state-sync-version-', 'pre-key-', 'session-', 'sender-key-', 'app-state-sync-key-'];
        files.forEach(file => {
            const filePath = path.join(sessionName, file);
            try {
                const stats = fs.statSync(filePath);
                const shouldKeep = keepFiles.some(pattern => pattern.endsWith('-') ? file.startsWith(pattern) : file === pattern);
                if (!shouldKeep) {
                    const hoursOld = (Date.now() - stats.mtimeMs) / (1000 * 60 * 60);
                    if (hoursOld > 24) fs.unlinkSync(filePath);
                }
            } catch (fileError) {}
        });
    } catch (error) {}
}

app.use(express.static('public'));
app.get("/", (req, res) => { res.sendFile(path.join(__dirname, 'public', 'index.html')); });
app.get("/health", (req, res) => res.json({ status: "ok", uptime: process.uptime(), sockets: countLiveSockets() }));
const server = app.listen(port, () => console.log(`Server running on port ${port}`));
server.on('error', (err) => {
  if (err && err.code === 'EADDRINUSE') {
    console.error(`[web] Port ${port} already in use — set PORT in the panel or free the port. Continuing without HTTP listener.`);
  } else {
    console.error('[web] listen error:', err?.message || err);
  }
});

// Self-ping keep-alive (hosting panels / idle killers)
setInterval(() => {
  try {
    const host = process.env.KEEP_ALIVE_URL
      || (process.env.RAILWAY_PUBLIC_DOMAIN ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}/health` : null)
      || `http://127.0.0.1:${port}/health`;
    fetch(host).catch(() => {});
  } catch {}
}, 4 * 60 * 1000);

startBackupInterval();
// Flush encrypted DB backup on process stop (additive; does not call process.exit)
try {
  const _backupAndExit = () => {
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      process.exit(0);
    };
    const safety = setTimeout(finish, 2500);
    if (typeof safety.unref === 'function') safety.unref();
    try {
      Promise.resolve(backupNow()).catch(() => {}).finally(finish);
    } catch {
      finish();
    }
  };
  process.once('SIGTERM', _backupAndExit);
  process.once('SIGINT', _backupAndExit);
} catch {}
startAnime();

// Anime-MD Telegram pairing (optional companion — never crashes Ultimate)
// Delay a few seconds so the main WhatsApp socket can initialize first.
setTimeout(async () => {
  try {
    const { startTelegramPairing } = await import('./telegram/bridge.js');
    startTelegramPairing().then((r) => {
      if (r?.ok) console.log('[TELEGRAM] pairing bridge started');
      else if (r?.reason === 'disabled') console.log('[TELEGRAM] pairing disabled (set TELEGRAM_ENABLED=true to enable)');
      else if (r?.reason) console.log('[TELEGRAM] pairing not started:', r.reason);
    }).catch((e) => console.error('[TELEGRAM] bridge error:', e?.message || e));
  } catch (e) {
    console.error('[TELEGRAM] bridge load failed:', e?.message || e);
  }
}, 4000);


export { startAnime, invalidateSettingsCache, cacheLidPhone, lidPhoneCache, phoneLidCache, getCleanNumber, getDisplayNumber, resolvePhoneFromLid, resolvePhoneFromLidAsync, resolveSenderFromGroup, autoScanGroupsForSudo };

fs.watchFile(fileURLToPath(import.meta.url), () => {
  fs.unwatchFile(fileURLToPath(import.meta.url));
  console.log(chalk.redBright(`Update detected — restarting...`));
  process.exit(0);
});