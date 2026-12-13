import { sendInteractive } from '../../lib/sendInteractive.js';
import { FOOTER } from '../../lib/brand.js';

const cache = new Map();
const CACHE_TTL = 60 * 1000;

const box = (title, lines) => `╭─❏ 「 ${title} 」
${lines.map((l) => `│ ${l}`).join('\n')}
╰───────────────
${FOOTER}`;

function cleanNumber(input) {
    if (!input) return '';
    let s = String(input).trim();
    s = s.replace(/@s\.whatsapp\.net$/i, '').replace(/@lid$/i, '').replace(/@c\.us$/i, '').split(':')[0];
    return s.replace(/[^\d]/g, '');
}

function withTimeout(promise, ms, fallback = null) {
    return Promise.race([
        promise,
        new Promise((resolve) => setTimeout(() => resolve(fallback), ms)),
    ]).catch(() => fallback);
}

// Live WhatsApp lookup. No third-party API, so the answer comes from the
// same server that delivers the bot's messages.
async function waLookup(client, digits) {
    const jid = `${digits}@s.whatsapp.net`;
    const out = { jid, exists: false, lid: null, answered: false, status: null };

    for (let attempt = 0; attempt < 2 && !out.answered; attempt++) {
        try {
            const res = await withTimeout(client.onWhatsApp(jid), 15000, undefined);
            if (Array.isArray(res)) {
                out.answered = true;
                const hit = res.find((r) => r && (r.jid === jid || r.jid === digits || r.exists === true));
                if (hit) {
                    out.exists = hit.exists !== false;
                    out.lid = hit.lid || null;
                }
            }
        } catch {
            await new Promise((r) => setTimeout(r, 800));
        }
    }

    // Second signal: presence/status query. A live account answers or fails
    // with auth, while a banned/deleted account returns "not found".
    if (!out.exists) {
        try {
            const st = await withTimeout(client.fetchStatus(jid), 8000, null);
            if (st && typeof st === 'object' && ('status' in st || 'setAt' in st)) {
                out.exists = true;
                out.status = st.status || null;
            }
        } catch {}
    }

    return out;
}

export default {
    name: 'bancheck',
    aliases: ['bancheck', 'checkban', 'banned', 'isbanned', 'banstatus'],
    description: 'Check if a WhatsApp number is banned or active. Usage: .bancheck 9200000000',
    run: async (context) => {
        const { client, m, text, args, prefix } = context;
        if (typeof client.sendMessage !== 'function') return;

        const p = prefix || '.';
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});

        // Pick the target: quoted sender, mention, or typed number.
        let raw = '';
        if (m.quoted?.sender) raw = m.quoted.sender;
        else if (m.mentionedJid?.length) raw = m.mentionedJid[0];
        else raw = (Array.isArray(args) ? args.join('') : '') || text || '';

        const digits = cleanNumber(raw);
        if (!/^\d{7,15}$/.test(digits)) {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m, box('Bᴀɴ Cʜᴇᴄᴋ', [
                'Give me a number in international',
                'format, without the plus sign.',
                '',
                `Example: ${p}bancheck 9200000000`,
                'You can also quote or mention a user.',
            ]));
        }

        const cached = cache.get(digits);
        if (cached && Date.now() - cached.at < CACHE_TTL) {
            await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m, box('Bᴀɴ Cʜᴇᴄᴋ', cached.lines));
        }

        try {
            const res = await waLookup(client, digits);
            let lines;
            let verdict;

            if (!res.answered) {
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                return sendInteractive(client, m, box('Bᴀɴ Cʜᴇᴄᴋ', [
                    `Number: +${digits}`,
                    '',
                    'WhatsApp did not answer the lookup.',
                    'The bot may be reconnecting.',
                    'Try again in a few seconds.',
                ]));
            }

            if (res.exists) {
                verdict = 'NOT BANNED — active on WhatsApp';
                lines = [
                    `Number: +${digits}`,
                    'Registered on WhatsApp: YES',
                    `Verdict: ${verdict}`,
                    '',
                    'Answer comes from a live WhatsApp',
                    'server query, not a guess.',
                ];
            } else {
                verdict = 'BANNED or NOT REGISTERED';
                lines = [
                    `Number: +${digits}`,
                    'Registered on WhatsApp: NO',
                    `Verdict: ${verdict}`,
                    '',
                    'WhatsApp does not list this number.',
                    'That means it is banned, deleted',
                    'or never registered.',
                    '',
                    'Type the number with the country code',
                    "if you think it's a typo.",
                ];
            }

            cache.set(digits, { at: Date.now(), lines });
            if (cache.size > 300) cache.delete(cache.keys().next().value);

            await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m, box('Bᴀɴ Cʜᴇᴄᴋ', lines));
        } catch (e) {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m, box('Bᴀɴ Cʜᴇᴄᴋ', [
                'Check failed.',
                `Reason: ${String(e?.message || e).slice(0, 120)}`,
                'Try again in a moment.',
            ]));
        }
    },
};
