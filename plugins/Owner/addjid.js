import { FOOTER } from '../../lib/brand.js';
import ownerMiddleware from '../../utils/botUtil/Ownermiddleware.js';
import { sendInteractive } from '../../lib/sendInteractive.js';
import {
    addSharedChannel,
    removeSharedChannel,
    sharedChannels,
    followList,
    reactList,
    resolveChannelJid,
} from '../../lib/channel-helper.js';

const box = (title, body) => `╭─❏ 「 ${title}」
${body}
╰───────────────
${FOOTER}`;

const listBlock = (title, list) => {
    if (!list.length) return `│ ${title}: none`;
    return `│ ${title} (${list.length}):\n` + list.map((j, i) => `│ ${i + 1}. ${j}`).join('\n');
};

export default {
    name: 'addjid',
    aliases: ['addchannel', 'newsletter'],
    description: 'Owner: add a WhatsApp channel JID for auto-follow and auto-react',
    run: async (context) => {
        await ownerMiddleware(context, async () => {
            const { client, m, text } = context;
            await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

            const args = String(text || '').trim().split(/\s+/).filter(Boolean);
            const sub = (args[0] || '').toLowerCase();
            const fail = async (msg) => {
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                return sendInteractive(client, m, box('ADDJID', `│ ${msg}`));
            };

            const usage = [
                '│ .addjid <jid> — follow + react',
                '│ .addjid follow <jid> — follow only',
                '│ .addjid react <jid> — react only',
                '│ .addjid remove <jid> — remove',
                '│ .addjid list — show all',
                '│ JID looks like 120363...@newsletter',
            ].join('\n');

            if (!sub) return sendInteractive(client, m, box('ADDJID', usage));

            if (sub === 'list') {
                const shared = sharedChannels();
                const body = [
                    listBlock('Added follow', shared.follow),
                    listBlock('Added react', shared.react),
                    listBlock('Active follow (all)', followList()),
                    listBlock('Active react (all)', reactList()),
                ].join('\n│\n');
                return sendInteractive(client, m, box('ADDJID • LIST', body));
            }

            let mode = 'both';
            let raw = args[0];

            if (['follow', 'react', 'remove', 'del', 'delete'].includes(sub)) {
                mode = sub === 'del' || sub === 'delete' ? 'remove' : sub;
                raw = args[1];
            }

            if (!raw) return fail(`No JID given.\n│\n${usage}`);

            let jid;
            try {
                jid = resolveChannelJid(raw);
            } catch (e) {
                return fail(`${e.message}\n│\n${usage}`);
            }

            if (mode === 'remove') {
                removeSharedChannel(jid);
                await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } });
                return sendInteractive(client, m, box('ADDJID', `│ Removed: ${jid}\n│ The config list is not changed.`));
            }

            const follow = mode === 'both' || mode === 'follow';
            const react = mode === 'both' || mode === 'react';
            addSharedChannel(jid, { follow, react });

            const lines = [`│ Saved: ${jid}`];
            if (follow) {
                try {
                    if (typeof client.newsletterFollow === 'function') await client.newsletterFollow(jid);
                    else if (typeof client.followNewsletter === 'function') await client.followNewsletter(jid);
                    lines.push('│ Follow: ok');
                } catch (e) {
                    lines.push(`│ Follow: ${String(e?.message || e).slice(0, 120)}`);
                }
            }
            if (react) {
                if (typeof client.subscribeNewsletterUpdates === 'function') {
                    try { await client.subscribeNewsletterUpdates(jid); } catch {}
                }
                lines.push('│ React: on');
            }

            await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } });
            return sendInteractive(client, m, box('ADDJID', lines.join('\n')));
        });
    },
};
