import { sendInteractive } from '../../lib/sendInteractive.js';
import { sendButtons, FOOTER as BH_FOOTER } from '../../utils/buttonHelper.js';

const FOOTER = BH_FOOTER || `★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔁𝔄 ★
𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖`;

export default {
  name: 'gctools',
  aliases: ['grouptools', 'gtool'],
  description: 'Group tools quick menu',
  run: async (context) => {
    const { client, m, prefix } = context;
    const body =
`╭━━〔 𝐀𝐍𝐈𝐌𝐄 𝐌𝐃 • 𝐆𝐂 𝐓𝐎𝐎𝐋𝐒 〕━╮
┃
┃ • ${prefix}tagall
┃ • ${prefix}hidetag
┃ • ${prefix}kick
┃ • ${prefix}promote / ${prefix}demote
┃ • ${prefix}mute / ${prefix}unmute
┃ • ${prefix}linkgc / ${prefix}revoke
┃
╰━━━━━━━━━━━━━━━━━━━━━━━━╯
${FOOTER}`;
    try {
      await sendInteractive(client, m, body);
      await sendButtons(client, m.chat, 'Group Tools', FOOTER, [
        { text: 'TagAll', id: `${prefix}tagall` },
        { text: 'Link', id: `${prefix}linkgc` },
        { text: 'Mute', id: `${prefix}mute` },
      ], { quoted: m }).catch(() => {});
    } catch (e) {
      console.error('[gctools]', e);
      await sendInteractive(client, m, body);
    }
  },
};
