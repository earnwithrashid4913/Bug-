/**
 * video.js
 * GROUP → one carousel (search only)
 * DM    → direct first result video
 * Button .video <videoId> → that exact video
 */
import yts from 'yt-search';
import { sendInteractive } from '../../lib/sendInteractive.js';
import { FOOTER } from '../../lib/brand.js';
import { sendCarousel } from '../../utils/buttonHelper.js';
import { ryuuYoutube, downloadBuffer } from '../../lib/ryuuYt.js';
import { putMediaPick, getMediaPick } from '../../lib/mediaPickStore.js';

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

  let media;
  try {
    media = await ryuuYoutube(url, '720');
  } catch {
    media = await ryuuYoutube(url, 'mp4');
  }
  const buf = await downloadBuffer(media.link);
  if (!buf?.length) throw new Error('Empty video buffer');
  const head = buf.slice(0, 32).toString('utf8').toLowerCase();
  if (head.includes('<html')) throw new Error('Provider HTML');

  const title = String(media.title || titleHint || 'Video').slice(0, 80);
  const payload = {
    video: buf,
    mimetype: 'video/mp4',
    fileName: `${title.slice(0, 40)}.mp4`,
    caption: `🎬 ${title}\n\n${FOOTER}`,
  };
  if (thumb) {
    try {
      const res = await fetch(thumb);
      if (res.ok) {
        const ab = await res.arrayBuffer();
        if (ab.byteLength < 100000) payload.jpegThumbnail = Buffer.from(ab);
      }
    } catch {}
  }
  await client.sendMessage(m.chat, payload, { quoted: m });
  return media;
}

export default {
  name: 'video',
  aliases: ['ytv', 'ytmp4', 'playvid'],
  description: 'Group: carousel · DM: direct video',
  run: async (context) => {
    const { client, m, text, prefix } = context;
    const reactKey = m.reactKey || m.key;
    const pfx = prefix || '.';
    const query = (text || '').trim();
    if (!query) return sendInteractive(client, m, `Usage: ${pfx}video <name>\n\n${FOOTER}`);

    if (!global._animePlayLock) global._animePlayLock = new Map();
    const lockKey = `${m.chat}|video|${query.toLowerCase()}`;
    const now = Date.now();
    if (global._animePlayLock.get(lockKey) && now - global._animePlayLock.get(lockKey) < 8000) return;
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
      if (!videos.length) throw new Error('Not found.');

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

      // DM: direct first result
      await downloadAndSendVideo(client, m, videos[0].videoId);
      await client.sendMessage(m.chat, { react: { text: '✅', key: reactKey } }).catch(() => {});
    } catch (e) {
      console.error('[video]', e);
      await client.sendMessage(m.chat, { react: { text: '❌', key: reactKey } }).catch(() => {});
      await sendInteractive(client, m, `${String(e?.message || e)}\n\n${FOOTER}`);
    }
  },
};
