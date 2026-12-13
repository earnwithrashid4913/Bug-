import { downloadMediaMessage, normalizeMessageContent } from '@whiskeysockets/baileys';
import { FOOTER } from '../../lib/brand.js';
import { findMedia } from '../../lib/mediaFinder.js';
import { sendInteractive } from '../../lib/sendInteractive.js';

const box = (msg) => `╭─❏ 「 VIEW ONCE」
│ ${msg}
╰───────────────
${FOOTER}`;

export default {
    name: 'vv',
    aliases: ['viewonce', 'getvv', 'vvd'],
    description: 'Save a view-once image, video or voice note',
    run: async (context) => {
        const { client, m } = context;
        const react = (text) => client.sendMessage(m.chat, { react: { text, key: m.reactKey } }).catch(() => {});

        if (!m.quoted) {
            await react('❌');
            return sendInteractive(client, m, box('Reply to a view-once message with .vv'));
        }

        await react('⏳');

        try {
            // Raw quoted message: fakeObj keeps every wrapper that m.quoted already stripped
            const ctx = m.msg?.contextInfo || {};
            const rawQuoted = m.quoted?.fakeObj?.message || ctx.quotedMessage || m.quoted;
            let normalize = null;
            try { normalize = typeof normalizeMessageContent === 'function' ? normalizeMessageContent : null; } catch {}
            const found = normalize ? findMedia(rawQuoted, normalize) : findMedia(rawQuoted);

            if (!found) {
                await react('❌');
                return sendInteractive(client, m, box('No image, video or audio inside this message.'));
            }

            const { mediaType, media, viewOnce } = found;

            if (media.url === 'unavailable' && !media.directPath) {
                await react('❌');
                return sendInteractive(client, m, box('This media is expired or deleted (url unavailable).'));
            }

            const quotedId = ctx.stanzaId || m.quoted?.id;
            const quotedSender = ctx.participant || m.quoted?.sender || m.chat;
            const mediaKey = {
                id: quotedId,
                remoteJid: ctx.remoteJid || m.chat,
                fromMe: false,
                ...(quotedSender ? { participant: quotedSender } : {}),
            };

            let buffer = null;
            try {
                buffer = await downloadMediaMessage(
                    { message: { [mediaType]: media }, key: mediaKey },
                    'buffer',
                    {},
                    { logger: console, reuploadRequest: client.updateMediaMessage }
                );
            } catch (e) {
                console.log('⚠️ [VV] baileys download failed:', e?.message || e);
            }

            // Second try: bot's own downloader (downloadContentFromMessage)
            if (!buffer || !buffer.length) {
                try {
                    buffer = await client.downloadMediaMessage(media);
                } catch (e) {
                    console.log('⚠️ [VV] fallback download failed:', e?.message || e);
                }
            }

            if (!buffer || !buffer.length) {
                await react('❌');
                return sendInteractive(client, m, box('Download failed. WhatsApp link is dead or the media expired.'));
            }

            const label = viewOnce ? 'View Once' : 'Media';
            const caption = media.caption || `✅ ${label} ${mediaType.replace('Message', '')}`;
            const send = { caption };

            if (mediaType === 'imageMessage') {
                await client.sendMessage(m.chat, { image: buffer, ...send });
            } else if (mediaType === 'videoMessage') {
                await client.sendMessage(m.chat, {
                    video: buffer,
                    mimetype: media.mimetype || 'video/mp4',
                    ...(media.gifPlayback ? { gifPlayback: true } : {}),
                    ...send,
                });
            } else {
                await client.sendMessage(m.chat, {
                    audio: buffer,
                    mimetype: media.mimetype || 'audio/ogg; codecs=opus',
                    ptt: media.ptt !== false,
                });
            }

            await react('✅');
        } catch (error) {
            console.error('🚨 [VV Error]:', error);
            await react('❌');
            return sendInteractive(client, m, box('Failed. Could not read this WhatsApp message format.'));
        }
    },
};
