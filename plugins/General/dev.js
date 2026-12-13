import { generateWAMessageFromContent, proto } from '@whiskeysockets/baileys';
import { sendInteractive } from '../../lib/sendInteractive.js';
import { FOOTER, PROJECT_NAME } from '../../lib/brand.js';

const devName = 'Only F!XA';
const devOrg = 'Only GOATS';
const devPhone = '923448170040';
const FULL_FOOTER =
  FOOTER ||
  `★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔁𝔄 ★
𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖`;

export default {
  name: 'dev',
  aliases: ['developer', 'ownerinfo', 'creator', 'owner'],
  description: 'Show developer / owner details',
  run: async (context) => {
    const { client, m } = context;
    await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});

    const bodyText =
`╭━━〔 𝐀𝐍𝐈𝐌𝐄 𝐌𝐃 • 𝐎𝐍𝐋𝐘 𝐈𝐍𝐅𝐎 〕━╮
┃
┃ 👤 NAME: ${devName}
┃ 📞 NUMBER: +92 344 8170040
┃ 🏷 PROJECT: ${PROJECT_NAME || '✦ 𝘼𝙉𝙄𝙈𝙀-𝙈𝘿 ✦'}
┃
┃ 𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖
┃
╰━━━━━━━━━━━━━━━━━━━━━━━━╯
${FULL_FOOTER}`;

    try {
      const msg = generateWAMessageFromContent(
        m.chat,
        {
          viewOnceMessage: {
            message: {
              messageContextInfo: {
                deviceListMetadata: {},
                deviceListMetadataVersion: 2,
              },
              interactiveMessage: proto.Message.InteractiveMessage.create({
                body: proto.Message.InteractiveMessage.Body.create({ text: bodyText }),
                footer: proto.Message.InteractiveMessage.Footer.create({
                  text: '✦ 𝘼𝙉𝙄𝙈𝙀-𝙈𝘿 ✦',
                }),
                nativeFlowMessage: proto.Message.InteractiveMessage.NativeFlowMessage.create({
                  buttons: [
                    {
                      name: 'cta_url',
                      buttonParamsJson: JSON.stringify({
                        display_text: '🟩 Owner Number',
                        url: `https://wa.me/${devPhone}`,
                      }),
                    },
                  ],
                }),
              }),
            },
          },
        },
        { userJid: client.user?.id }
      );
      await client.relayMessage(m.chat, msg.message, { messageId: msg.key.id });

      const vcard = `BEGIN:VCARD\nVERSION:3.0\nFN:${devName}\nORG:${devOrg};\nTEL;type=CELL;type=VOICE;waid=${devPhone}:+${devPhone}\nEND:VCARD`;
      await client.sendMessage(m.chat, {
        contacts: { displayName: devName, contacts: [{ vcard }] },
      });
      await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
    } catch (error) {
      console.error('[dev] error:', error);
      await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
      await sendInteractive(client, m, bodyText);
      const vcard = `BEGIN:VCARD\nVERSION:3.0\nFN:${devName}\nORG:${devOrg};\nTEL;type=CELL;type=VOICE;waid=${devPhone}:+${devPhone}\nEND:VCARD`;
      await client.sendMessage(m.chat, {
        contacts: { displayName: devName, contacts: [{ vcard }] },
      }).catch(() => {});
    }
  },
};
