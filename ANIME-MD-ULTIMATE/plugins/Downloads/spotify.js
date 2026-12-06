import { sendInteractive } from '../../lib/sendInteractive.js';

const FOOTER = `★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔁𝔄 ★
𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖`;

export default {
  name: 'spotify',
  aliases: ['spotifydl', 'spoti', 'spt'],
  description: 'Downloads songs from Spotify',
  run: async (context) => {
    const { client, m, text } = context;
    await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});
    try {
      const query = (text || '').trim();
      if (!query) {
        await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
        return sendInteractive(client, m, `▶ Provide a Spotify track URL or name.\n\n${FOOTER}`);
      }
      // API: public spotify downloader mirror
      const api = `https://api.siputzx.my.id/api/d/spotify?url=${encodeURIComponent(query)}`;
      const r = await fetch(api, { headers: { 'User-Agent': 'Mozilla/5.0' } });
      const d = await r.json();
      const data = d?.data || d?.result || d;
      const download = data?.download || data?.url || data?.link || data?.mp3;
      const title = data?.title || data?.name || 'Spotify Track';
      const artist = data?.artist || data?.artists || '';
      if (!download) throw new Error(d?.message || 'No download link returned');
      const audioRes = await fetch(download, { headers: { 'User-Agent': 'Mozilla/5.0' } });
      if (!audioRes.ok) throw new Error('Audio download failed: ' + audioRes.status);
      const buf = Buffer.from(await audioRes.arrayBuffer());
      const filename = `${title}${artist ? ' - ' + artist : ''}`.slice(0, 80);
      await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
      await client.sendMessage(m.chat, {
        audio: buf,
        mimetype: 'audio/mpeg',
        fileName: `${filename.replace(/[<>:"/\\|?*]/g, '_')}.mp3`,
        caption: `▶ *${title}*${artist ? '\n▶ ' + artist : ''}\n\n${FOOTER}`,
      }, { quoted: m });
    } catch (error) {
      console.error('Spotify error:', error);
      await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
      await sendInteractive(client, m, `▶ Spotify failed.\n${String(error.message || error).slice(0, 150)}\n\n${FOOTER}`);
    }
  },
};
