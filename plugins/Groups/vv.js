import { FOOTER } from '../../lib/brand.js';
import { sendInteractive } from '../../lib/sendInteractive.js';
import { downloadContentFromMessage } from '@whiskeysockets/baileys';

const MESSAGE_WRAPPERS = [
    'viewOnceMessageV2Extension',
    'viewOnceMessageV2',
    'viewOnceMessage',
    'ephemeralMessage',
    'documentWithCaptionMessage',
    'deviceSentMessage',
    'editedMessage',
    'futureProofMessage',
];

const box = (title, body) => {
    const lines = String(body).split('\n').map(l => l.startsWith('│') ? l : `│ ${l}`).join('\n');
    return `╭─❏ 「 ${title} 」\n${lines}\n╰───────────────\n${FOOTER}`;
};

const unwrapVO = (msg) => {
    let current = msg;
    for (let i = 0; i < 15 && current && typeof current === 'object'; i++) {
        const key = MESSAGE_WRAPPERS.find((name) => current[name]?.message);
        if (!key) break;
        current = current[key].message;
    }
    return current || null;
};

const mediaKind = (inner) => {
    if (!inner) return null;
    if (inner.imageMessage) return 'image';
    if (inner.videoMessage) return 'video';
    if (inner.audioMessage) return 'audio';
    return null;
};

const hasKeys = (mm) => !!(mm && (mm.url || mm.directPath || mm.mediaKey));

async function downloadMedia(client, media, kind) {
    let lastError = null;
    try {
        const stream = await downloadContentFromMessage(media, kind);
        const chunks = [];
        for await (const chunk of stream) chunks.push(chunk);
        const buffer = Buffer.concat(chunks);
        if (buffer.length) return buffer;
    } catch (error) {
        lastError = error;
    }

    for (const payload of [{ message: { [`${kind}Message`]: media } }, media]) {
        try {
            const buffer = await client.downloadMediaMessage(payload);
            if (buffer?.length) return buffer;
        } catch (error) {
            lastError = error;
        }
    }
    return { error: lastError };
}

export default {
    name: 'vv',
    aliases: ['viewonce', 'getvv', 'vvd'],
    description: 'Save a view-once image, video or voice note',
    run: async (context) => {
        const { client, m } = context;
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});

        if (!m.quoted) {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m, box('Vɪᴇᴡ Oɴᴄᴇ', 'Reply to a view-once image, video or audio.\n│ I will download it with that message\u2019s own keys.'));
        }

        const fail = async (text) => {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m, box('Vɪᴇᴡ Oɴᴄᴇ', text));
        };

        try {
            const quoted = m.msg?.contextInfo?.quotedMessage || null;
            const inner = unwrapVO(quoted);
            const kind = mediaKind(inner);
            const media = kind ? inner[kind + 'Message'] : null;

            let buffer = null;
            let downloadError = null;
            let usedKind = kind;
            let usedMedia = media;
            if (media && hasKeys(media)) {
                const result = await downloadMedia(client, media, kind);
                if (Buffer.isBuffer(result)) buffer = result;
                else downloadError = result.error;
            }

            if (!buffer || !buffer.length) {
                try {
                    const full = await m.getQuotedObj?.();
                    const fullInner = unwrapVO(full?.message || null);
                    const fullKind = mediaKind(fullInner);
                    const fullMedia = fullKind ? fullInner[fullKind + 'Message'] : null;
                    if (fullMedia && hasKeys(fullMedia)) {
                        const result = await downloadMedia(client, fullMedia, fullKind);
                        if (Buffer.isBuffer(result)) {
                            buffer = result;
                            usedKind = fullKind;
                            usedMedia = fullMedia;
                        } else {
                            downloadError = result.error || downloadError;
                        }
                    }
                } catch (e) {}
            }

            if (!buffer || !buffer.length) {
                const detail = downloadError?.message ? `\n│ ${String(downloadError.message).slice(0, 100)}` : '';
                return await fail(`Could not download this view-once media. WhatsApp may have removed its media keys, or the connection may have failed.${detail}\n│ Turn .antiviewonce on before a message arrives to save a copy.`);
            }

            const caption = box('Vɪᴇᴡ Oɴᴄᴇ', 'Here is your media.');
            if (usedKind === 'image') {
                await client.sendMessage(m.chat, { image: buffer, caption });
            } else if (usedKind === 'video') {
                await client.sendMessage(m.chat, { video: buffer, caption });
            } else {
                const mime = usedMedia?.mimetype || 'audio/ogg; codecs=opus';
                const isPtt = usedMedia?.ptt !== false;
                await client.sendMessage(m.chat, { audio: buffer, ptt: isPtt, mimetype: mime });
            }
            await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
        } catch (error) {
            console.error('[VV2]', error?.message || error);
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m, box('Vɪᴇᴡ Oɴᴄᴇ', `Something broke. Please try again.\n│ ${String(error?.message || error).slice(0, 80)}`));
        }
    }
};
