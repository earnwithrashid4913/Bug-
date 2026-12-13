import { sendInteractive } from '../../lib/sendInteractive.js';

const FOOTER = `★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔁𝔄 ★
𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖`;

async function MediaFire(url) {
  const api = `https://api.agatz.xyz/api/mediafire?url=${encodeURIComponent(url)}`;
  const r = await fetch(api, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  const d = await r.json();
  const data = d?.data || d?.result || d;
  if (!data) return null;
  const items = Array.isArray(data) ? data : [data];
  return items.map((x) => ({
    link: x.link || x.url || x.download || x.dl,
    nama: x.nama || x.filename || x.name || 'file',
    mime: x.mime || x.mimetype || 'application/octet-stream',
  })).filter((x) => x.link);
}

export default {
  name: 'mediafire',
  aliases: ['mf', 'mfire'],
  description: 'Download MediaFire file',
  run: async (context) => {
    const { client, m, text, botname } = context;
    await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});
    try {
      if (!text) return sendInteractive(client, m, `▶ Provide a MediaFire link.\n\n${FOOTER}`);
      if (!text.includes('mediafire.com')) return sendInteractive(client, m, `▶ That's not a MediaFire link.\n\n${FOOTER}`);
      const fileInfo = await MediaFire(text.trim());
      if (!fileInfo?.length) return sendInteractive(client, m, `▶ File not found or link expired.\n\n${FOOTER}`);
      await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
      await client.sendMessage(m.chat, {
        document: { url: fileInfo[0].link },
        fileName: fileInfo[0].nama,
        mimetype: fileInfo[0].mime,
        caption: `▶ *File:* ${fileInfo[0].nama}\n▶ Downloaded by ${botname || 'Anime-MD'}\n\n${FOOTER}`,
      });
    } catch (error) {
      console.error('[mediafire]', error);
      await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
      await sendInteractive(client, m, `▶ MediaFire failed.\n${String(error.message || error).slice(0, 150)}\n\n${FOOTER}`);
    }
  },
};
