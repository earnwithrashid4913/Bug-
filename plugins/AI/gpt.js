import { sendInteractive } from '../../lib/sendInteractive.js';
import { groqChat } from '../../lib/groqChat.js';

export default {
    name: 'gpt',
    aliases: ['ai', 'chatgpt'],
    description: 'Chat with AI',
    run: async (context) => {
        const { client, m, text, prefix } = context;
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});
        if (!text) {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m, `╭─❏ 「 GPT」
│ Example: ${prefix || '.'}gpt hello
╰───────────────
★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔁𝔄 ★
𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖`);
        }
        try {
            const { reply } = await groqChat({
                messages: [
                    { role: 'system', content: 'You are a helpful, smart AI assistant. Be clear and useful.' },
                    { role: 'user', content: text }
                ],
                temperature: 0.7,
                max_tokens: 1024
            });
            await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
            await sendInteractive(client, m, `╭─❏ 「 GPT」
│ ${reply}
╰───────────────
★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔁𝔄 ★
𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖`);
        } catch (error) {
            console.error('GPT error:', error);
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            await sendInteractive(client, m, `╭─❏ 「 GPT」
│ ${error.message || error}
╰───────────────
★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔁𝔄 ★
𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖`);
        }
    }
};
