/**
 * video.js
 * GROUP → one carousel (search only)
 * DM    → direct first result video
 * Button .video <videoId> → that exact video
 * Video pipeline: local yt-dlp + authorized cookies.txt + FFmpeg H.264/AAC MP4.
 */
import yts from 'yt-search';
import { sendInteractive } from '../../lib/sendInteractive.js';
import { FOOTER } from '../../lib/brand.js';
import { themeUsage } from '../../lib/theme.js';
import { sendCarousel } from '../../utils/buttonHelper.js';
import { putMediaPick, getMediaPick } from '../../lib/mediaPickStore.js';
import { ytVideoLocal } from '../../lib/ytdlpLocal.js';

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
      title: String(v.title || 'Video').slice(0, 80),
      duration: v.timestamp || v.duration?.timestamp || '—',
      channel: v.author?.name || '—',
      thumbnail: thumbFor(videoId),
    };
    putMediaPick(videoId, item);
    out.push(item);
    if (out.length >= 5) break;
  }
  return out;
}

export async function downloadAndSendVideo(client, m, videoIdOrUrl) {
  const id = extractYtId(videoIdOrUrl);
  const cached = id ? getMediaPick(id) : null;
  const url = id ? watchUrl(id) : String(videoIdOrUrl);
  const thumb = cached?.thumbnail || thumbFor(id);
  const titleHint = cached?.title || '';

  const media = await ytVideoLocal(url);
  if (!media?.buffer?.length) throw new Error('Video download produced an empty file.');
  if (media.mimetype !== 'video/mp4') throw new Error('Video was not normalized to MP4.');

  const title = String(media.title || titleHint || 'Video').slice(0, 80);
  const payload = {
    video: media.buffer,
    mimetype: 'video/mp4',
    fileName: `${title.replace(/[^\w\- ]+/g, '').trim().slice(0, 40) || 'video'}.mp4`,
    caption: `🎬 *${title}*\n\n${FOOTER}`,
    gifPlayback: false,
  };
  if (thumb) {
    try {
      const res = await fetch(thumb, { signal: AbortSignal.timeout(8000) });
      if (res.ok) {
        const ab = await res.arrayBuffer();
        if (ab.byteLength > 0 && ab.byteLength < 100000) payload.jpegThumbnail = Buffer.from(ab);
      }
    } catch {}
  }
  await client.sendMessage(m.chat, payload, { quoted: m });
  return media;
}

export default {
  name: 'video',
  aliases: ['ytv', 'ytmp4', 'playvid'],
  description: 'Download video (local yt-dlp + cookies, H.264/AAC MP4). Group: carousel · DM: direct video',
  run: async (context) => {
    const { client, m, text, prefix } = context;
    const reactKey = m.reactKey || m.key;
    const pfx = prefix || '.';
    const query = (text || '').trim();
    if (!query) {
      return sendInteractive(client, m, themeUsage('VIDEO', `${pfx}video <name or YouTube link>`, `${pfx}video faded`));
    }

    if (!global._animePlayLock) global._animePlayLock = new Map();
    const lockKey = `${m.chat}|video|${query.toLowerCase()}`;
    const now = Date.now();
    if (global._animePlayLock.get(lockKey) && now - global._animePlayLock.get(lockKey) < 8000) return;
    if (global._animePlayLock.size >= 256) {
      global._animePlayLock.delete(global._animePlayLock.keys().next().value);
    }
    global._animePlayLock.set(lockKey, now);

    await client.sendMessage(m.chat, { react: { text: '⌛', key: reactKey } }).catch(() => {});

    try {
      const directId = extractYtId(query);
      if (directId || isYtUrl(query)) {
        await downloadAndSendVideo(client, m, directId || query);
        await client.sendMessage(m.chat, { react: { text: '✅', key: reactKey } }).catch(() => {});
        return;
      }

      const search = await yts(query);
      const videos = mapTop5(search?.videos || []);
      if (!videos.length) throw new Error('No results found for that search.');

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
          header: `🎬 ${query.slice(0, 40)}`,
          cards,
          quoted: m,
          maxCards: 5,
        });
        await client.sendMessage(m.chat, { react: { text: '✅', key: reactKey } }).catch(() => {});
        return;
      }

      // DM: direct first result video
      await downloadAndSendVideo(client, m, videos[0].videoId);
      await client.sendMessage(m.chat, { react: { text: '✅', key: reactKey } }).catch(() => {});
    } catch (e) {
      console.error('[video]', e?.code || '', e?.message || e);
      await client.sendMessage(m.chat, { react: { text: '❌', key: reactKey } }).catch(() => {});
      await sendInteractive(client, m, `╭─❏ 「 VIDEO ERROR」\n│ ${String(e?.message || e)}\n╰───────────────\n${FOOTER}`);
    } finally {
      if (global._animePlayLock.get(lockKey) === now) global._animePlayLock.delete(lockKey);
    }
  },
};
