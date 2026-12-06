import { getGroupSettings } from '../../database/config.js';
import ownerMiddleware from '../../utils/botUtil/Ownermiddleware.js';
import { sendInteractive } from '../../lib/sendInteractive.js';

export default async (context) => {
    await ownerMiddleware(context, async () => {
        const { client, m } = context;

        const jid = m.chat;

        if (!jid.endsWith('@g.us')) {
            await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            return await sendInteractive(client, m, `╭─❏ 「 GCSETTINGS 」
│ This command is for groups only, you fool.\n╰───────────────\n★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔁𝔄 ★
𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖`);
        }

        await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } });
        let groupSettings = await getGroupSettings(jid);

        if (!groupSettings) {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            return await sendInteractive(client, m, `╭─❏ 「 GCSETTINGS 」
│ No group settings found. Configure something first!\n╰───────────────\n★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔁𝔄 ★
𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖`);
        }

        const on = (v) => (v ? '✅ ON' : '❌ OFF');
        const mode = (v) => (!v || v === 'off' ? '❌ OFF' : `✅ ${String(v).toUpperCase()}`);
        let response = `╭─❏ 「 GROUP SETTINGS」
`;
        response += `│ Antilink: ${mode(groupSettings.antilink)}\n`;
        response += `│ Antidelete: ${on(groupSettings.antidelete)}\n`;
        response += `│ Events: ${on(groupSettings.events)}\n`;
        response += `│ Antitag: ${on(groupSettings.antitag)}\n`;
        response += `│ GCPresence: ${on(groupSettings.gcpresence)}\n`;
        response += `│ Antiforeign: ${on(groupSettings.antiforeign)}\n`;
        response += `│ Antidemote: ${on(groupSettings.antidemote)}\n`;
        response += `│ Antipromote: ${on(groupSettings.antipromote)}\n`;
        response += `│ Welcome: ${on(groupSettings.welcome)}\n`;
        response += `│ Goodbye: ${on(groupSettings.goodbye)}\n`;
        response += `│ Antibadword: ${mode(groupSettings.antibadword)}\n`;
        response += `│ Antigroupstatus: ${mode(groupSettings.antigroupstatus)}\n`;
        response += `╰───────────────\n★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔁𝔄 ★
𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖`;

        await sendInteractive(client, m, response);
        await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } });
    });
};
