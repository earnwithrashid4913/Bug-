import { getSettings, updateSetting } from '../../database/config.js';
import ownerMiddleware from '../../utils/botUtil/Ownermiddleware.js';
import { LOGO_URL, PROJECT_NAME, FOOTER } from '../../lib/brand.js';

const MODES = {
    public:  { label: 'PUBLIC',  access: 'Everyone (Groups + Private)' },
    group:   { label: 'GROUP',   access: 'Groups Only (Public users)' },
    private: { label: 'PRIVATE', access: 'Owner Only' },
    inbox:   { label: 'INBOX',   access: 'Private Chats Only' }
};

const buildCaption = (modeKey) => {
    const m = MODES[modeKey] || MODES.public;
    return `╭───────────────────
│  ${PROJECT_NAME}
│
│  ⚙️ *SYSTEM CONFIGURATION*
│  📌 *Status:* ${m.label} MODE
│  🟢 *Access:* ${m.access}
│
│  ${FOOTER}
╰───────────────────`;
};

export default {
    name: 'mode',
    aliases: ['botmode', 'setmode', 'changemode', 'switchmode'],
    description: 'Owner-only: public / group / private / inbox',
    run: async (context) => {
        await ownerMiddleware(context, async () => {
            const { client, m, args } = context;
            await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});
            try {
                const settings = await getSettings();
                const current = (settings.mode || 'public').toLowerCase();
                const input = (args[0] || '').toLowerCase();
                const sendImageUI = async (modeKey) => {
                    const caption = buildCaption(modeKey);
                    try {
                        await client.sendMessage(m.chat, { image: { url: LOGO_URL }, caption }, { quoted: m });
                    } catch {
                        await client.sendMessage(m.chat, { text: caption }, { quoted: m });
                    }
                };
                if (MODES[input]) {
                    if (current !== input) await updateSetting('mode', input);
                    await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
                    await sendImageUI(input);
                    return;
                }
                await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
                await sendImageUI(current);
            } catch (e) {
                await client.sendMessage(m.chat, {
                    text: `╭───────────────────\n│  ${PROJECT_NAME}\n│\n│  ⚙️ Failed to update mode.\n│  ${String(e.message || e).slice(0, 80)}\n│\n│  ${FOOTER}\n╰───────────────────`
                }, { quoted: m }).catch(() => {});
            }
        });
    }
};
