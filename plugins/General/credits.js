import { sendInteractive } from '../../lib/sendInteractive.js';
import { FOOTER } from '../../lib/brand.js';

const box = (body) => {
    const lines = String(body).split('\n').map(l => l.startsWith('│') ? l : `│ ${l}`).join('\n');
    return `╭─❏ 「 Cʀᴇᴅɪᴛs 」\n${lines}\n╰───────────────\n${FOOTER}`;
};

export default async (context) => {
    const { client, m, prefix, text } = context;
    await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});

    if (text) {
        return client.sendMessage(
            m.chat,
            { text: box(`Just say ${prefix}credits.`) },
            { mentions: [m.sender] }
        );
    }

    try {
        const caption = box(
            'Bot:  Anime-MD\n│ Developer:  Only GOATS\n│ Owner:  Only FiXa\n│\n│ Every command you use here runs on my build.'
        );
        await client.sendMessage(m.chat, {
            image: { url: 'https://i.ibb.co/6PZ8Z9X/anime-md.jpg' },
            caption
        }).catch(async () => {
            await client.sendMessage(m.chat, { text: caption });
        });
        await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
    } catch (error) {
        await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
        console.error('Error in credits command:', error);
        await sendInteractive(client, m, box('Could not show credits. Try again.'));
    }
};
