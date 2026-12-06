'use strict';
const crypto = require('crypto');
const sharp = require('sharp');
const { B, say, react, fail, deny, done, card, pickMedia, download, ff, sleep, E } = require('../_core');
const dl = require('../_dl');

const COLORS = ['#1B1F3B', '#0B3D2E', '#4A148C', '#B71C1C', '#004D61', '#E65100', '#263238', '#880E4F', '#1A237E', '#33691E', '#3E2723', '#006064'];
const MAX_MB = 60;

// ── engine ────────────────────────────────────────────────────────────────
function supported() {
    try { return !B.proto || !B.proto.Message || ('groupStatusMessageV2' in B.proto.Message.prototype); } catch (_) { return true; }
}


async function postGroupStatus(sock, jid, content, opts = {}) {
    if (!B.generateWAMessageContent || !B.generateWAMessageFromContent) throw new Error('This baileys build has no message helpers.');
    if (!supported()) throw new Error('Your baileys version has no group-status support — update @itsliaaa/baileys (or baileys).');
    const inner = await B.generateWAMessageContent(content, {
        upload: sock.waUploadToServer,
        backgroundColor: opts.backgroundColor,
        font: opts.font,
        logger: sock.logger,
    });
    const secret = crypto.randomBytes(32);
    const full = B.generateWAMessageFromContent(jid, {
        messageContextInfo: { messageSecret: secret },
        groupStatusMessageV2: { message: { ...inner, messageContextInfo: { messageSecret: secret } } },
    }, { userJid: sock.user && sock.user.id });
    await sock.relayMessage(jid, full.message, { messageId: full.key.id });
    return full.key.id;
}

// ── media preparation: whatever the person gave us → something WhatsApp accepts as a status ──
async function prepare(buffer, type, mime, caption) {
    mime = String(mime || '').toLowerCase();
    if (type === 'sticker' || (type === 'image' && /webp/.test(mime))) {
        return { image: await sharp(buffer).jpeg({ quality: 90 }).toBuffer(), ...(caption ? { caption } : {}) };
    }
    if (type === 'image' && /gif/.test(mime)) {   // gif is really a video for WhatsApp
        const mp4 = await ff(buffer, 'gif', 'mp4', ['-movflags', 'faststart', '-pix_fmt', 'yuv420p', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2']);
        return { video: mp4, mimetype: 'video/mp4', ...(caption ? { caption } : {}) };
    }
    if (type === 'image') return { image: buffer, ...(caption ? { caption } : {}) };
    if (type === 'video') return { video: buffer, mimetype: /quicktime|mov/.test(mime) ? 'video/mp4' : (mime || 'video/mp4'), ...(caption ? { caption } : {}) };
    if (type === 'audio') {   // voice-note style audio status (ogg/opus)
        const ogg = /ogg|opus/.test(mime) ? buffer
            : await ff(buffer, 'bin', 'ogg', ['-vn', '-c:a', 'libopus', '-b:a', '48k', '-ar', '48000', '-ac', '1', '-f', 'ogg']);
        return { audio: ogg, mimetype: 'audio/ogg; codecs=opus', ptt: true };
    }
    throw new Error('Unsupported media type');
}

async function fromLink(url, caption) {
    const p = await dl.probe(url);
    const ct = p.ct || '';
    const type = /^image\//.test(ct) ? 'image' : /^video\//.test(ct) ? 'video' : /^audio\//.test(ct) ? 'audio'
        : /\.(jpe?g|png|webp|gif)(\?|$)/i.test(url) ? 'image' : /\.(mp4|mov|webm|mkv)(\?|$)/i.test(url) ? 'video' : /\.(mp3|m4a|ogg|opus|wav)(\?|$)/i.test(url) ? 'audio' : null;
    if (!type) throw new Error('That link is not an image, video or audio file.');
    if (p.total && p.total > MAX_MB * 1048576) throw new Error(`File is too large (limit ${MAX_MB} MB).`);
    const buf = await dl.getBuffer(url, { maxMB: MAX_MB });
    return prepare(buf, type, ct.split(';')[0] || (type === 'video' ? 'video/mp4' : ''), caption);
}

// ── command ───────────────────────────────────────────────────────────────
const HELP = card('📣 GROUP STATUS', [
    '`.gcstatus <text>`',
    '`.gcstatus #ff5722 <text>`  _(colour)_',
    'Reply to image / video / audio + `.gcstatus [caption]`',
    '`.gcstatus <media link> [caption]`',
    '`.gcstatus <groupJid@g.us> <text or link>`',
    '`.gcstatus all <text or link>`  _(owner)_',
    '',
    '_Images, videos, gifs, stickers and audio are all supported._',
    '_The bot does not need to be admin._',
], false);

module.exports = [{
    name: 'gcstatus',
    aliases: ['groupstatus', 'gcst', 'gstatus'],
    category: 'Group Status',
    run: async ({ sock, from, msg, args, isOwner, isPaired, isJarvisAdmin, isGroup }) => {
        if (!isOwner && !isPaired && !isJarvisAdmin) return deny(sock, from, msg, 'This command is only for *premium users* and the *owner*.');

        // ── targets ──
        const rest = [...args];
        let targets = null;
        if (rest[0] && /@g\.us$/i.test(rest[0])) targets = [rest.shift()];
        else if (rest[0] && rest[0].toLowerCase() === 'all') {
            if (!isOwner) return deny(sock, from, msg, '`.gcstatus all` is for the *owner* only.');
            rest.shift();
            try { targets = Object.keys(await sock.groupFetchAllParticipating()); }
            catch (e) { return fail(sock, from, msg, `Could not load groups.\n> ${String(e.message).slice(0, 100)}`); }
        } else if (isGroup) targets = [from];
        if (!targets || !targets.length) return say(sock, from, msg, `${E.use} *Use it inside a group, or give a group id:*\n\`.gcstatus <groupJid@g.us> <text>\`\n\n${HELP}`);

        // ── optional colour ──
        let bg = null;
        if (rest[0] && /^#[0-9a-f]{6}$/i.test(rest[0])) bg = rest.shift();
        const input = rest.join(' ').trim();

        // ── build the content ──
        react(sock, from, msg, '📣');
        let content, opts = {};
        try {
            const media = pickMedia(msg, ['image', 'video', 'audio', 'sticker']);
            const link = (input.match(/^https?:\/\/\S+/i) || [])[0];
            if (media) {
                const buf = await download(media.node, media.type);
                if (buf.length > MAX_MB * 1048576) return fail(sock, from, msg, `File is too large (limit ${MAX_MB} MB).`);
                content = await prepare(buf, media.type, media.mime, input);
            } else if (link) {
                content = await fromLink(link, input.slice(link.length).trim());
            } else if (input) {
                content = { text: input };
                opts = { backgroundColor: bg || COLORS[Math.floor(Math.random() * COLORS.length)], font: Math.floor(Math.random() * 6) };
            }
        } catch (e) {
            return fail(sock, from, msg, `Could not prepare the media.\n> ${String(e.message).slice(0, 120)}`);
        }
        if (!content) return say(sock, from, msg, HELP);
        if (!supported()) return fail(sock, from, msg, 'Your baileys version does not support group status.\n> Update `@itsliaaa/baileys` and restart.');

        // ── post ──
        if (targets.length > 1) await say(sock, from, msg, `⏳ Posting to *${targets.length}* groups...`);
        let ok = 0, bad = 0, lastErr = '';
        for (const jid of targets) {
            try { await postGroupStatus(sock, jid, content, opts); ok++; }
            catch (e) { bad++; lastErr = e.message; console.error(`[gcstatus] ${jid} failed:`, e.message); }
            if (targets.length > 1) await sleep(3000);
        }
        if (!ok) return fail(sock, from, msg, `Group status failed.\n> ${String(lastErr).slice(0, 140)}`);
        const kind = content.text ? 'Text' : content.video ? 'Video' : content.audio ? 'Audio' : 'Image';
        await say(sock, from, msg, card('✅ GROUP STATUS POSTED', [['Type', kind], ['Groups', `${ok}${bad ? ` (failed: ${bad})` : ''}`]], false));
        done(sock, from, msg);
    },
}];
module.exports.postGroupStatus = postGroupStatus;
