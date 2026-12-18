/**
 * play.js
 * GROUP → one carousel (max 5), only after real search keyword
 * DM    → direct download first result (no carousel spam)
 * Button .play <videoId> → that exact track
 * cookies.txt → ytdl headers
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import yts from 'yt-search';
import ytdl from '@distube/ytdl-core';
import { sendInteractive } from '../../lib/sendInteractive.js';
import { FOOTER } from '../../lib/brand.js';
import { sendCarousel, sendButtons } from '../../utils/buttonHelper.js';
import { ryuuYoutube, downloadBuffer } from '../../lib/ryuuYt.js';
import { sendAudioSafe } from '../../lib/sendAudioSafe.js';
import { putMediaPick, getMediaPick } from '../../lib/mediaPickStore.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const COOKIE_PATHS = [
  path.resolve(process.cwd(), 'cookies.txt'),
  path.resolve(__dirname, '..', '..', 'cookies.txt'),
];

function loadCookieHeader() {
  for (const p of COOKIE_PATHS) {
    try {
      if (!fs.existsSync(p)) continue;
      const raw = fs.readFileSync(p, 'utf8');
      const pairs = [];
      for (const line of raw.split(/\r?\n/)) {
        const t = line.trim();
        if (!t || t.startsWith('#')) continue;
        const parts = t.includes('\t') ? t.split('\t') : t.split(/\s+/);
        if (parts.length < 7) continue;
        const expires = Number(parts[4]) || 0;
        if (expires > 0 && expires < Math.floor(Date.now() / 1000)) continue;
        pairs.push(`${parts[5]}=${parts.slice(6).join('\t').trim()}`);
      }
      if (pairs.length) return pairs.join('; ');
    } catch {}
  }
  return '';
}

function loadYtdlCookieArray() {
  for (const p of COOKIE_PATHS) {
    try {
      if (!fs.existsSync(p)) continue;
      const raw = fs.readFileSync(p, 'utf8');
      const out = [];
      for (const line of raw.split(/\r?\n/)) {
        const t = line.trim();
        if (!t || t.startsWith('#')) continue;
        const parts = t.includes('\t') ? t.split('\t') : t.split(/\s+/);
        if (parts.length < 7) continue;
        const [domain, , cpath, secure, expires, name, ...rest] = parts;
        const exp = Number(expires) || 0;
        if (exp > 0 && exp < Math.floor(Date.now() / 1000)) continue;
        out.push({
          name,
          value: rest.join('\t').trim(),
          domain: domain.startsWith('.') ? domain : `.${String(domain).replace(/^\./, '')}`,
          path: cpath || '/',
          secure: String(secure).toUpperCase() === 'TRUE',
          expirationDate: exp || undefined,
        });
      }
      if (out.length) return out;
    } catch {}
  }
  return [];
}

function extractYtId(input) {
  const s = String(input || '').trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  const m = s.match(
    /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|embed\/|v\/|live\/)|v=)([A-Za-z0-9_-]{11})/
  );
  return m ? m[1] : null;
}

function isYtUrl(s) {
  return /(?:https?:\/\/)?(?:youtu\.be\/|(?:www\.|m\.)?youtube\.com\/)/i.test(String(s || ''));
}

function isGroupJid(jid) {
  return String(jid || '').endsWith('@g.us');
}

function watchUrl(id) {
  return `https://www.youtube.com/watch?v=${id}`;
}

function thumbFor(videoId) {
  return videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : '';
}

function mapTop5(list) {
  const out = [];
  for (const v of list || []) {
    const videoId = v.videoId || extractYtId(v.url);
    if (!videoId) continue;
    const item = {
      videoId,
      url: watchUrl(videoId),
      title: String(v.title || 'Track').slice(0, 80),
      duration: v.timestamp || v.duration?.timestamp || '—',
      channel: v.author?.name || '—',
      views: v.views,
      thumbnail: thumbFor(videoId),
    };
    putMediaPick(videoId, item);
    out.push(item);
    if (out.length >= 5) break;
  }
  return out;
}

async function ytdlAudioBuffer(videoUrl) {
  const cookieStr = loadCookieHeader();
  const cookies = loadYtdlCookieArray();
  const agent =
    cookies.length && typeof ytdl.createAgent === 'function'
      ? ytdl.createAgent(cookies)
      : undefined;
  const headers = {
    'User-Agent':
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
    'Accept-Language': 'en-US,en;q=0.9',
  };
  if (cookieStr) headers.cookie = cookieStr;

  const info = await ytdl.getInfo(videoUrl, { agent, requestOptions: { headers } });
  const format =
    ytdl.chooseFormat(info.formats, { quality: '140' }) ||
    ytdl.chooseFormat(info.formats, { filter: 'audioonly', quality: 'highestaudio' });
  if (!format?.url) throw new Error('No audio format');
  if (String(format.mimeType || '').includes('text/html')) throw new Error('YT HTML (cookies)');

  const stream = ytdl.downloadFromInfo(info, { format, agent, requestOptions: { headers } });
  const chunks = [];
  let total = 0;
  const MAX = 25 * 1024 * 1024;
  await new Promise((resolve, reject) => {
    stream.on('data', (c) => {
      total += c.length;
      if (total > MAX) {
        stream.destroy();
        reject(new Error('Audio > 25MB'));
        return;
      }
      if (total < 2048 && !chunks.length) {
        const head = c.toString('utf8', 0, Math.min(c.length, 64)).toLowerCase();
        if (head.includes('<!doctype') || head.includes('<html')) {
          stream.destroy();
          reject(new Error('YT HTML — refresh cookies.txt'));
          return;
        }
      }
      chunks.push(c);
    });
    stream.on('end', resolve);
    stream.on('error', reject);
  });
  return {
    buffer: Buffer.concat(chunks),
    title: info.videoDetails?.title || 'YouTube Audio',
    videoId: info.videoDetails?.videoId || extractYtId(videoUrl),
  };
}

async function downloadViaRyuuAudio(url) {
  const media = await ryuuYoutube(url, 'mp3');
  const buf = await downloadBuffer(media.link);
  if (!buf?.length) throw new Error('Empty buffer');
  const head = buf.slice(0, 32).toString('utf8').toLowerCase();
  if (head.includes('<html')) throw new Error('Provider HTML');
  return { buffer: buf, title: media.title || 'YouTube Audio' };
}

export async function downloadAndSendAudio(client, m, videoIdOrUrl) {
  const id = extractYtId(videoIdOrUrl);
  const cached = id ? getMediaPick(id) : null;
  const url = id ? watchUrl(id) : String(videoIdOrUrl);
  const titleHint = cached?.title || '';

  let result;
  let lastErr;
  try {
    result = await ytdlAudioBuffer(url);
  } catch (e) {
    lastErr = e;
  }
  if (!result) {
    try {
      result = await downloadViaRyuuAudio(url);
    } catch (e2) {
      lastErr = e2;
    }
  }
  if (!result?.buffer?.length) {
    const msg = String(lastErr?.message || lastErr || 'Download failed');
    if (/html|cookie|sign in|403|bot/i.test(msg)) {
      throw new Error('YouTube block / expired cookies. Refresh cookies.txt.');
    }
    throw lastErr || new Error('Download failed');
  }

  const title = String(result.title || titleHint || 'Audio').slice(0, 80);
  const caption = `🎵 ${title}\n\n${FOOTER}`;
  if (typeof sendAudioSafe === 'function') {
    await sendAudioSafe(client, m.chat, result.buffer, {
      quoted: m,
      mimetype: 'audio/mp4',
      fileName: `${title.slice(0, 40)}.m4a`,
      ptt: false,
      caption,
    });
  } else {
    await client.sendMessage(
      m.chat,
      {
        audio: result.buffer,
        mimetype: 'audio/mp4',
        fileName: `${title.slice(0, 40)}.m4a`,
        caption,
      },
      { quoted: m }
    );
  }
  return result;
}

export default {
  name: 'play',
  aliases: ['ytplay', 'song', 'music', 'p'],
  description: 'Group: carousel · DM: direct audio',
  run: async (context) => {
    const { client, m, text, prefix } = context;
    const reactKey = m.reactKey || m.key;
    const pfx = prefix || '.';
    const query = (text || '').trim();

    // No query → help only (never carousel)
    if (!query) {
      return sendInteractive(client, m, `Usage: ${pfx}play <song name>\n\n${FOOTER}`);
    }

    const now = Date.now();
    if (!global._animePlayLock) global._animePlayLock = new Map();
    for (const [key, startedAt] of global._animePlayLock) {
      if (now - startedAt >= 8000) global._animePlayLock.delete(key);
    }
    const lockKey = `${m.chat}|play|${query.toLowerCase()}`;
    if (global._animePlayLock.has(lockKey)) return;
    if (global._animePlayLock.size >= 256) {
      global._animePlayLock.delete(global._animePlayLock.keys().next().value);
    }
    global._animePlayLock.set(lockKey, now);

    await client.sendMessage(m.chat, { react: { text: '⌛', key: reactKey } }).catch(() => {});

    try {
      // Button click or direct link/id → download that one only
      const directId = extractYtId(query);
      if (directId || isYtUrl(query)) {
        await downloadAndSendAudio(client, m, directId || query);
        await client.sendMessage(m.chat, { react: { text: '✅', key: reactKey } }).catch(() => {});
        return;
      }

      const search = await yts(query);
      const videos = mapTop5(search?.videos || []);
      if (!videos.length) throw new Error('Not found.');

      // ── GROUP: one carousel, only searched results ──
      if (isGroupJid(m.chat)) {
        const cards = videos.map((v, i) => ({
          title: `${i + 1}. ${v.title.slice(0, 48)}`,
          body: `⏱ ${v.duration}`.slice(0, 80),
          image: v.thumbnail,
          buttons: [
            { id: `${pfx}play ${v.videoId}`, text: '🎧 Audio' },
            { id: `${pfx}video ${v.videoId}`, text: '🎬 Video' },
          ],
        }));
        await sendCarousel(client, m.chat, {
          header: `🎵 ${query.slice(0, 40)}`,
          cards,
          quoted: m,
          maxCards: 5,
        });
        await client.sendMessage(m.chat, { react: { text: '✅', key: reactKey } }).catch(() => {});
        return;
      }

      // ── DM: direct first result audio (no carousel) ──
      const top = videos[0];
      await downloadAndSendAudio(client, m, top.videoId);
      await client.sendMessage(m.chat, { react: { text: '✅', key: reactKey } }).catch(() => {});
    } catch (e) {
      console.error('[play]', e);
      await client.sendMessage(m.chat, { react: { text: '❌', key: reactKey } }).catch(() => {});
      await sendInteractive(client, m, `${String(e?.message || e)}\n\n${FOOTER}`);
    } finally {
      if (global._animePlayLock.get(lockKey) === now) global._animePlayLock.delete(lockKey);
    }
  },
};
