/**
 * play.js
 * GROUP → one carousel (max 5), only after a real search keyword
 * DM    → direct audio of first result (no carousel spam)
 * Button .play <videoId> → that exact track
 * Audio pipeline: local yt-dlp + authorized cookies.txt + FFmpeg AAC/M4A.
 */
import yts from 'yt-search';
import { sendInteractive } from '../../lib/sendInteractive.js';
import { FOOTER } from '../../lib/brand.js';
import { themeUsage } from '../../lib/theme.js';
import { sendCarousel } from '../../utils/buttonHelper.js';
import { sendAudioSafe } from '../../lib/sendAudioSafe.js';
import { putMediaPick, getMediaPick } from '../../lib/mediaPickStore.js';
import { ytAudioLocal } from '../../lib/ytdlpLocal.js';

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

export async function downloadAndSendAudio(client, m, videoIdOrUrl) {
  const id = extractYtId(videoIdOrUrl);
  const cached = id ? getMediaPick(id) : null;
  const url = id ? watchUrl(id) : String(videoIdOrUrl);
  const titleHint = cached?.title || '';

  const result = await ytAudioLocal(url);
  if (!result?.buffer?.length) throw new Error('Audio download produced an empty file.');

  const title = String(result.title || titleHint || 'Audio').slice(0, 80);
  const caption = `🎵 *${title}*\n\n${FOOTER}`;
  await sendAudioSafe(client, m.chat, result.buffer, {
    quoted: m,
    mimetype: result.mimetype || 'audio/mp4',
    ext: result.ext || 'm4a',
    fileName: `${title.slice(0, 40)}.${result.ext || 'm4a'}`,
    ptt: false,
    caption,
  });
  return result;
}

export default {
  name: 'play',
  aliases: ['ytplay', 'song', 'music', 'p'],
  description: 'Download audio (local yt-dlp + cookies). Group: carousel · DM: direct audio',
  run: async (context) => {
    const { client, m, text, prefix } = context;
    const reactKey = m.reactKey || m.key;
    const pfx = prefix || '.';
    const query = (text || '').trim();

    if (!query) {
      return sendInteractive(client, m, themeUsage('PLAY', `${pfx}play <song name or YouTube link>`, `${pfx}play faded`));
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
      // Button click / direct link / video id → download that exact track only.
      const directId = extractYtId(query);
      if (directId || isYtUrl(query)) {
        await downloadAndSendAudio(client, m, directId || query);
        await client.sendMessage(m.chat, { react: { text: '✅', key: reactKey } }).catch(() => {});
        return;
      }

      const search = await yts(query);
      const videos = mapTop5(search?.videos || []);
      if (!videos.length) throw new Error('No results found for that search.');

      // ── GROUP: one carousel of real search results (preserved architecture) ──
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

      // ── DM: direct audio of the first real result ──
      await downloadAndSendAudio(client, m, videos[0].videoId);
      await client.sendMessage(m.chat, { react: { text: '✅', key: reactKey } }).catch(() => {});
    } catch (e) {
      console.error('[play]', e?.code || '', e?.message || e);
      await client.sendMessage(m.chat, { react: { text: '❌', key: reactKey } }).catch(() => {});
      await sendInteractive(client, m, `╭─❏ 「 PLAY ERROR」\n│ ${String(e?.message || e)}\n╰───────────────\n${FOOTER}`);
    } finally {
      if (global._animePlayLock.get(lockKey) === now) global._animePlayLock.delete(lockKey);
    }
  },
};
