import { getSettings } from '../../database/config.js';
import { uploadToUrl } from '../../lib/toUrl.js';
import { makePhotoEdit } from '../../lib/toxicApi.js';
import { sendInteractive } from '../../lib/sendInteractive.js';
import { FOOTER } from '../../lib/brand.js';

const box = (title, body) => {
    const lines = String(body).split('\n').map(l => l.startsWith('│') ? l : `│ ${l}`).join('\n');
    return `╭─❏ 「 ${title} 」\n${lines}\n╰───────────────\n${FOOTER}`;
};

export default {
    name: 'imgedit',
    aliases: ['photoedit', 'aiedit'],
    description: 'AI photo editor',
    category: 'Editing',
    run: async (context) => {
        const { client, m } = context;
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});
        const settings = await getSettings();
        const prefix = settings.prefix || '.';

        const quoted = m.quoted ? m.quoted : null;
        const mime = quoted?.mimetype || '';
        const prompt = (m.text || '').replace(/^\S+\s*/, '').trim();

        if (!quoted || !/image/.test(mime)) {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m, box('Iᴍɢ Eᴅɪᴛ', `Reply to an image with a prompt.\n│ Example: ${prefix}imgedit make it look like night`));
        }

        if (!prompt) {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m, box('Iᴍɢ Eᴅɪᴛ', `Add a prompt.\n│ Example: ${prefix}imgedit make it look like night`));
        }

        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});

        try {
            const media = await quoted.download();
            const imgUrl = await uploadToUrl(media);
            const resultUrl = await makePhotoEdit(imgUrl, prompt);

            await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
            await client.sendMessage(m.chat, {
                image: { url: resultUrl },
                caption: box('Aɪ Eᴅɪᴛ', `Prompt: ${prompt}`)
            });
        } catch {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            await sendInteractive(client, m, box('Iᴍɢ Eᴅɪᴛ', 'AI edit failed. Try again.'));
        }
    }
};
