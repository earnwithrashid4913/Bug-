// file: plugins/General/menu.js
import fs from 'fs';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
import { getDeviceMode } from '../../lib/deviceMode.js';
import { sendInteractive } from '../../lib/sendInteractive.js';
import { getGreeting } from '../../lib/language.js';
import {
  commands,
  aliases,
  totalCommands,
  commandsReady,
} from '../../handlers/commandHandler.js';
import { BOT_NAME, PROJECT_NAME, LOGO_PATH, LOGO_URL, FOOTER } from '../../lib/brand.js';
import { sendButtons, sendCarousel } from '../../utils/buttonHelper.js';
import { getMenuHtml } from '../../lib/menuHtml.js';
import { sendHtmlView } from '../../lib/WABuilder.js';

const FULL_FOOTER =
  FOOTER ||
  `★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔛𝔄 ★
𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖`;

const HTML_BYTE_LIMIT = 1_500_000;

let BOT_VERSION = '2.0.1';
try {
  const _pkg = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', '..', 'package.json'), 'utf8'));
  if (_pkg?.version) BOT_VERSION = String(_pkg.version);
} catch {}

/** Real live status for the WebView: open, logged-in sockets + server facts. */
function collectLiveInfo(client, mode) {
  let sockets = [];
  try {
    const list = Array.isArray(global.botSockets) ? global.botSockets : [];
    sockets = list.filter((sock) => {
      try {
        if (!sock || !sock.user?.id || !sock.ws || sock.ws.isOpen === false) return false;
        return sock.ws.readyState == null || sock.ws.readyState === 1;
      } catch {
        return false;
      }
    });
  } catch {}
  const socketIds = [];
  for (const sock of sockets) {
    try {
      let id = String(sock.user.id).split(':')[0].split('@')[0];
      if (id && !socketIds.includes(id)) socketIds.push(id);
    } catch {}
  }
  let botJid = '';
  let botNumber = '';
  try {
    botJid = client?.user?.id ? String(client.user.id) : '';
    botNumber = botJid.split(':')[0].split('@')[0];
  } catch {}
  let memoryMB = null;
  try { memoryMB = Math.round(process.memoryUsage().rss / 1024 / 1024); } catch {}
  return {
    serviceOnline: true,
    sockets: sockets.length,
    socketIds,
    botJid,
    botNumber,
    uptimeSeconds: Math.floor(process.uptime()),
    memoryMB,
    nodeVersion: process.version,
    platform: `${process.platform}/${process.arch}`,
    pid: process.pid,
    hostname: (() => { try { return os.hostname(); } catch { return ''; } })(),
    serverTime: new Date().toISOString(),
    mode: String(mode || 'public'),
    version: BOT_VERSION,
    snapshotAt: Date.now(),
  };
}

const getTimeGreeting = () => {
  try {
    return getGreeting();
  } catch {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return 'Good morning';
    if (hour >= 12 && hour < 17) return 'Good afternoon';
    if (hour >= 17 && hour < 21) return 'Good evening';
    return 'Good night';
  }
};

function loadPict() {
  const candidates = [
    path.resolve(process.cwd(), LOGO_PATH || './media/anime-md-logo.png'),
    path.join(__dirname, '..', '..', 'media', 'anime-md-logo.png'),
    path.join(process.cwd(), 'media', 'anime-md-logo.png'),
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) return fs.readFileSync(p);
    } catch {}
  }
  return null;
}

async function loadAvatarBase64() {
  try {
    const candidates = [
      path.resolve(process.cwd(), LOGO_PATH || './media/anime-md-logo.png'),
      path.join(__dirname, '..', '..', 'media', 'anime-md-logo.png'),
      path.join(process.cwd(), 'media', 'anime-md-logo.png'),
    ];
    let buf = null;
    for (const p of candidates) {
      try {
        if (fs.existsSync(p)) {
          buf = fs.readFileSync(p);
          break;
        }
      } catch {}
    }
    if (!buf) return '';
    try {
      const { createCanvas, loadImage } = await import('@napi-rs/canvas');
      const img = await loadImage(buf);
      const size = 96;
      const c = createCanvas(size, size);
      c.getContext('2d').drawImage(img, 0, 0, size, size);
      return c.toDataURL('image/png');
    } catch {
      return `data:image/png;base64,${buf.toString('base64')}`;
    }
  } catch {
    return '';
  }
}

/* Sender avatar — short TTL cache, downloaded and embedded so nothing is hotlinked. */
const AVATAR_TTL_MS = 5 * 60 * 1000;
const AVATAR_CACHE_MAX = 200;
const avatarCache = new Map();

async function imageUrlToDataUri(url) {
  if (!url) return '';
  const raw = String(url).trim();
  if (!raw) return '';
  if (/^data:image\//i.test(raw)) return raw;
  if (!/^https?:\/\//i.test(raw)) return '';
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(raw, {
      signal: controller.signal,
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; Anime-MD/2.0)' },
    }).finally(() => clearTimeout(timer));
    if (!res?.ok) return '';
    const type = String(res.headers.get('content-type') || 'image/jpeg').split(';')[0].trim();
    if (!/^image\//i.test(type)) return '';
    const length = Number(res.headers.get('content-length') || 0);
    if (length && length > 2_000_000) return '';
    const buf = Buffer.from(await res.arrayBuffer());
    if (!buf.length || buf.length > 2_000_000) return '';
    try {
      const { createCanvas, loadImage } = await import('@napi-rs/canvas');
      const img = await loadImage(buf);
      const side = Math.min(img.width || 0, img.height || 0);
      if (!side) throw new Error('empty image');
      const size = 128;
      const canvas = createCanvas(size, size);
      canvas
        .getContext('2d')
        .drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
      return canvas.toDataURL('image/jpeg', 0.82);
    } catch {
      // Keep the whole document well under the WebView byte cap.
      if (buf.length > 600_000) return '';
      return `data:${type};base64,${buf.toString('base64')}`;
    }
  } catch {
    return '';
  }
}

async function getSenderAvatarData(client, jid) {
  const key = String(jid || '');
  if (!key) return '';
  const now = Date.now();
  const cached = avatarCache.get(key);
  if (cached && now - cached.ts < AVATAR_TTL_MS) return cached.value;
  let url = '';
  for (const type of ['image', undefined]) {
    try {
      url = await client.profilePictureUrl(key, type);
      if (url) break;
    } catch {}
  }
  const value = url ? await imageUrlToDataUri(url) : '';
  if (avatarCache.size >= AVATAR_CACHE_MAX) {
    const oldest = avatarCache.keys().next().value;
    if (oldest !== undefined) avatarCache.delete(oldest);
  }
  avatarCache.set(key, { value, ts: now });
  return value;
}

/** R3 side-map: category from plugins/<Folder>/ layout (not commands[name].category). */
const FOLDER_CAT = {
  AI: 'AI',
  Anime: 'Anime',
  Downloads: 'Downloads',
  Editing: 'Editing',
  Effects: 'Effects',
  General: 'General',
  Groups: 'Groups',
  Owner: 'Owner',
  Privacy: 'Privacy',
  Reactions: 'Reactions',
  Search: 'Search',
  Settings: 'Settings',
  Utils: 'Utils',
  Coding: 'Coding',
  Heroku: 'Owner',
};

function buildFolderCategoryMap() {
  const map = Object.create(null);
  const pluginsRoot = path.join(__dirname, '..');
  function walk(dir, categoryHint) {
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const ent of entries) {
      if (ent.name === 'node_modules' || ent.name.startsWith('_')) continue;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        walk(full, FOLDER_CAT[ent.name] || categoryHint || 'Other');
      } else if (/\.(js|cjs)$/i.test(ent.name)) {
        const base = ent.name.replace(/\.(js|cjs)$/i, '').toLowerCase();
        if (base && categoryHint) map[base] = categoryHint;
      }
    }
  }
  walk(pluginsRoot, null);
  return map;
}

function categorizeCommands(folderMap) {
  const cats = {
    AI: [], Anime: [], Downloads: [], Editing: [], Effects: [],
    General: [], Groups: [], Owner: [], Privacy: [], Reactions: [],
    Search: [], Settings: [], Utils: [], Coding: [], Other: [],
  };
  const nameHints = {
    ai: 'AI', anime: 'Anime', download: 'Downloads', downloads: 'Downloads',
    edit: 'Editing', effect: 'Effects', group: 'Groups', groups: 'Groups',
    owner: 'Owner', privacy: 'Privacy', reaction: 'Reactions', search: 'Search',
    setting: 'Settings', util: 'Utils', coding: 'Coding', heroku: 'Owner',
  };
  for (const name of Object.keys(commands || {})) {
    const n = String(name).toLowerCase();
    let cat = folderMap[n] || null;
    if (!cat) {
      for (const [k, v] of Object.entries(nameHints)) {
        if (n.includes(k)) { cat = v; break; }
      }
    }
    if (!cat) cat = 'Other';
    if (!cats[cat]) cats[cat] = [];
    cats[cat].push(name);
  }
  for (const k of Object.keys(cats)) cats[k] = [...new Set(cats[k])].sort();
  return cats;
}

const CAT_ICONS = {
  AI: '🤖', Anime: '🎌', Downloads: '📥', Editing: '✏️', Effects: '✨',
  General: '📋', Groups: '👥', Owner: '👑', Privacy: '🔒', Reactions: '💬',
  Search: '🔍', Settings: '⚙️', Utils: '🛠️', Coding: '💻', Other: '📦',
};

/** Every registered command → webview payload (R3 folder side-map). */
function buildCommandsData(folderMap) {
  const byCategory = {};
  const categories = {};
  const all = [];
  const reverseAliases = {};
  for (const [alias, target] of Object.entries(aliases || {})) {
    if (!reverseAliases[target]) reverseAliases[target] = [];
    reverseAliases[target].push(alias);
  }
  const cats = categorizeCommands(folderMap);
  for (const [cat, names] of Object.entries(cats)) {
    if (!names.length) continue;
    byCategory[cat] = names.map((name) => {
      const entry = (commands && commands[name]) || {};
      const FORCE_DESC = { play: 'Download high-quality audio. Usage: .play [song name]', video: 'Download HD video. Usage: .video [video name]' };
      let desc = (entry.description || entry.desc || '').toString().trim() || 'No description';
      if (FORCE_DESC[name] && (desc === 'No description' || desc.length < 8)) desc = FORCE_DESC[name];
      return {
        name,
        aliases: (reverseAliases[name] || []).slice(0, 12),
        description: desc.slice(0, 160),
        category: cat,
      };
    });
    categories[cat] = byCategory[cat].length;
    all.push(...byCategory[cat]);
  }
  all.sort((a, b) => a.name.localeCompare(b.name));
  return { categories, byCategory, all };
}

async function sendTextMenuFallback(context, header, catEntries) {
  const { client, m, prefix } = context;
  const pict = loadPict();
  try {
    if (pict) {
      await client.sendMessage(m.chat, { image: pict, caption: header, mentions: [m.sender] }, { quoted: m });
    } else {
      await client
        .sendMessage(
          m.chat,
          { image: { url: LOGO_URL }, caption: header, mentions: [m.sender] },
          { quoted: m }
        )
        .catch(() => sendInteractive(client, m, header));
    }
  } catch {
    await sendInteractive(client, m, header);
  }
  try {
    const device = await getDeviceMode().catch(() => 'android');
    if (device === 'ios') {
      const lines = catEntries.slice(0, 6).map(([n]) => `• ${prefix}${n.toLowerCase()}menu`).join('\n');
      await sendInteractive(client, m, `${lines}\n\n${FULL_FOOTER}`);
    } else {
      try {
        await sendButtons(
          client,
          m.chat,
          `*${PROJECT_NAME}*`,
          FULL_FOOTER,
          [
            { text: 'General', id: `${prefix}generalmenu` },
            { text: 'Settings', id: `${prefix}settingsmenu` },
            { text: 'Groups', id: `${prefix}groupmenu` },
          ],
          { quoted: m }
        );
      } catch {
        await sendCarousel(client, m.chat, {
          header: PROJECT_NAME,
          cards: catEntries.slice(0, 6).map(([name, arr]) => ({
            title: `${CAT_ICONS[name] || ''} ${name}`,
            body: `${arr.length} plugins`.slice(0, 160),
            image: LOGO_URL,
            buttons: [{ id: `${prefix}${name.toLowerCase()}menu`, text: `Open ${name}` }],
          })),
          quoted: m,
          maxCards: 6,
        }).catch(() => {});
      }
    }
  } catch {}
}

export default {
  name: 'menu',
  aliases: ['help', 'cmds', 'commands', 'list', 'm', 'cmd', 'commandlist', 'allcmds', 'fullmenu'],
  description: 'Main menu — interactive WebView of all registered commands',
  run: async (context) => {
    const { client, m, prefix, args, mode, botname } = context;
    const reactKey = m.reactKey || m.key;
    await client.sendMessage(m.chat, { react: { text: '⌛', key: reactKey } }).catch(() => {});

    // R4
    try {
      await commandsReady;
    } catch {}

    const parts = (args || []).map(String);
    const firstWord = (parts[0] || '').toLowerCase();
    const query = (
      ['menu', 'help', 'cmds', 'commands', 'list', 'm', 'cmd', 'commandlist', 'allcmds', 'fullmenu'].includes(firstWord)
        ? parts.slice(1).join(' ').toLowerCase()
        : parts.join(' ').toLowerCase()
    );

    const folderMap = buildFolderCategoryMap();
    const cats = categorizeCommands(folderMap);
    const catEntries = Object.entries(cats).filter(([, arr]) => arr.length > 0);
    const total =
      typeof totalCommands === 'number' && totalCommands > 0
        ? totalCommands
        : Object.keys(commands || {}).length;

    const greeting = getTimeGreeting();
    const runtime = process.uptime();
    const hrs = Math.floor(runtime / 3600);
    const mins = Math.floor((runtime % 3600) / 60);
    const botJid = client.user?.id ? String(client.user.id).split(':')[0] : 'unknown';

    // R11 — text search path (name + alias, alpha, cap 30)
    if (query) {
      const hits = [];
      for (const name of Object.keys(commands || {})) {
        const n = String(name).toLowerCase();
        const description = String(commands[name]?.description || commands[name]?.desc || '').toLowerCase();
        const als = Object.entries(aliases || {})
          .filter(([, v]) => v === name)
          .map(([a]) => a);
        if (n.includes(query) || description.includes(query) || als.some((a) => String(a).toLowerCase().includes(query))) {
          hits.push({ name, aliases: als.slice(0, 4) });
        }
      }
      hits.sort((a, b) => a.name.localeCompare(b.name));
      if (!hits.length) {
        return sendInteractive(
          client,
          m,
          `▶ No commands matched *${query}*\nTry: ${prefix}menu download\n\n${FULL_FOOTER}`
        );
      }
      const lines = hits.slice(0, 30).map((h) => {
        const a = h.aliases.length ? ` (${h.aliases.map((x) => prefix + x).join(', ')})` : '';
        return `• ${prefix}${h.name}${a}`;
      });
      const more = hits.length > 30 ? `\n…and ${hits.length - 30} more` : '';
      const text = `*${PROJECT_NAME}*\nSearch: ${query}\nResults: ${hits.length}\n\n${lines.join('\n')}${more}\n\n${FULL_FOOTER}`;
      await sendInteractive(client, m, text);
      await client.sendMessage(m.chat, { react: { text: '✅', key: reactKey } }).catch(() => {});
      return;
    }

    const catLines = catEntries
      .map(([name, arr]) => `│ ${CAT_ICONS[name] || '•'} ${name}: ${arr.length}`)
      .join('\n');
    const header = `╭━━〔 𝐀𝐍𝐈𝐌𝐄 𝐌𝐃 • 𝐌𝐄𝐍𝐔 〕━╮
┃
┃ ${greeting}
┃ ✦ ${PROJECT_NAME}
┃
┃ Bot: ${botname || BOT_NAME}
┃ Prefix: ${prefix || '.'}
┃ Mode: ${mode || 'public'}
┃ Plugins: ${total}
┃ Runtime: ${hrs}h ${mins}m
┃ Account: ${botJid}
┃
┃ Categories:
${catLines}
┃
┃ Tip: ${prefix}menu <search>
┃
╰━━━━━━━━━━━━━━━━━━━━━━━━╯
${FULL_FOOTER}`;

    // R12 — one primary path: WebView, else text fallback (R9/R10)
    try {
      const commandsData = buildCommandsData(folderMap);
      const rawJid = String(m.sender || m.chat || '');
      const numericId = rawJid.replace(/@.*$/, '').split(':')[0] || '—';
      const senderAvatar = await getSenderAvatarData(client, m.sender).catch(() => '');
      const html = getMenuHtml({
        botName: botname || BOT_NAME || 'Anime-MD',
        userName: m.pushName || numericId || 'User',
        userId: numericId,
        userStatus: 'Limitless',
        prefix: prefix || '.',
        totalCommands: total,
        commandsData,
        avatarBase64: senderAvatar,
        botLogoBase64: await loadAvatarBase64(),
        botLogoUrl: LOGO_URL,
        avatarUrl: '',
        bannerUrl: process.env.MENU_BANNER_URL || 'https://files.catbox.moe/cvdoo3.png',
        live: collectLiveInfo(client, mode),
      });
      const bytes = Buffer.byteLength(html, 'utf8');
      if (bytes > HTML_BYTE_LIMIT) {
        throw new Error(`menu HTML ${bytes} bytes exceeds ${HTML_BYTE_LIMIT}`);
      }
      await sendHtmlView(client, m.chat, html, { quoted: m });
    } catch (err) {
      console.error('[menu] webview failed, text fallback:', err?.message || err);
      await sendTextMenuFallback(context, header, catEntries);
    }

    await client.sendMessage(m.chat, { react: { text: '✅', key: reactKey } }).catch(() => {});
  },
};
