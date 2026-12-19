/**
 * vv.js
 * Handles quoted media safely. View-once media is protected by WhatsApp
 * privacy: this command does NOT bypass view-once. It only re-sends normal
 * (non-view-once) quoted image/video/audio that the user can already access,
 * with clear error messages when the media is unavailable.
 */
import { FOOTER } from '../../lib/brand.js';
import { sendInteractive } from '../../lib/sendInteractive.js';
import { themeBox } from '../../lib/theme.js';
import { downloadContentFromMessage } from '@whiskeysockets/baileys';

const TRANSPORT_WRAPPERS = [
  'ephemeralMessage',
  'documentWithCaptionMessage',
  'deviceSentMessage',
  'editedMessage',
  'futureProofMessage',
];
const VIEW_ONCE_WRAPPERS = ['viewOnceMessageV2Extension', 'viewOnceMessageV2', 'viewOnceMessage'];

const box = (title, body) => themeBox(title, String(body).split('\n'));

const unwrapTransport = (msg) => {
  let current = msg;
  for (let i = 0; i < 15 && current && typeof current === 'object'; i++) {
    const key = TRANSPORT_WRAPPERS.find((name) => current[name]?.message);
    if (!key) break;
    current = current[key].message;
  }
  return current || null;
};

const hasViewOnce = (msg) => {
  if (!msg || typeof msg !== 'object') return false;
  for (const key of VIEW_ONCE_WRAPPERS) {
    if (msg[key]) return true;
  }
  const inner = unwrapTransport(msg);
  if (!inner) return false;
  for (const key of ['imageMessage', 'videoMessage', 'audioMessage']) {
    if (inner[key]?.viewOnce === true) return true;
  }
  return false;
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
  if (hasKeys(media)) {
    try {
      const stream = await downloadContentFromMessage(media, kind);
      const chunks = [];
      for await (const chunk of stream) chunks.push(chunk);
      const buffer = Buffer.concat(chunks);
      if (buffer.length) return { buffer };
    } catch (error) {
      lastError = error;
    }
  }
  for (const payload of [{ message: { [`${kind}Message`]: media } }, media]) {
    try {
      const buffer = await client.downloadMediaMessage(payload);
      if (buffer?.length) return { buffer };
    } catch (error) {
      lastError = error;
    }
  }
  return { error: lastError };
}

export default {
  name: 'vv',
  aliases: ['viewonce', 'getvv', 'vvd'],
  description: 'Re-send quoted normal media. View-once media stays private.',
  run: async (context) => {
    const { client, m } = context;
    const reactKey = m.reactKey || m.key;
    await client.sendMessage(m.chat, { react: { text: '⌛', key: reactKey } }).catch(() => {});

    const fail = async (text) => {
      await client.sendMessage(m.chat, { react: { text: '❌', key: reactKey } }).catch(() => {});
      return sendInteractive(client, m, box('VV', text));
    };

    if (!m.quoted && !m.msg?.contextInfo?.quotedMessage) {
      return fail('Reply to an image, video or audio message.\nView-once media is protected and is not bypassed.');
    }

    try {
      const quoted = m.msg?.contextInfo?.quotedMessage
        || m.message?.extendedTextMessage?.contextInfo?.quotedMessage
        || null;

      // Respect WhatsApp view-once privacy controls. No bypass, no fake download.
      if (hasViewOnce(quoted) || hasViewOnce(m.quoted?.message)) {
        return fail('This is view-once protected media.\nANIME-MD does not bypass WhatsApp view-once privacy.\nAsk the sender to share it normally.');
      }

      const inner = unwrapTransport(quoted);
      let kind = mediaKind(inner);
      let media = kind ? inner[kind + 'Message'] : null;

      let result = media ? await downloadMedia(client, media, kind) : { error: null };

      if (!result.buffer?.length) {
        try {
          const full = await m.getQuotedObj?.();
          if (hasViewOnce(full?.message)) {
            return fail('This is view-once protected media.\nANIME-MD does not bypass WhatsApp view-once privacy.');
          }
          const fullInner = unwrapTransport(full?.message || null);
          const fullKind = mediaKind(fullInner);
          const fullMedia = fullKind ? fullInner[fullKind + 'Message'] : null;
          if (fullMedia) {
            const fullResult = await downloadMedia(client, fullMedia, fullKind);
            if (fullResult.buffer?.length) {
              result = fullResult;
              kind = fullKind;
              media = fullMedia;
            } else if (!result.error) {
              result = fullResult;
            }
          }
        } catch (e) {
          if (!result.error) result.error = e;
        }
      }

      if (!kind) {
        return fail('No image, video or audio found in the quoted message.');
      }

      if (!result.buffer?.length) {
        const detail = result.error?.message ? `\n${String(result.error.message).slice(0, 100)}` : '';
        return fail(`Could not download this media.\nWhatsApp may have removed its media keys, or the connection failed.${detail}\nNothing was saved; no fake success was reported.`);
      }

      const caption = box('VV', 'Here is your quoted media.');
      if (kind === 'image') {
        await client.sendMessage(m.chat, { image: result.buffer, caption });
      } else if (kind === 'video') {
        await client.sendMessage(m.chat, { video: result.buffer, mimetype: 'video/mp4', caption });
      } else {
        const mime = media?.mimetype || 'audio/ogg; codecs=opus';
        const isPtt = media?.ptt !== false;
        await client.sendMessage(m.chat, { audio: result.buffer, ptt: isPtt, mimetype: mime });
      }
      await client.sendMessage(m.chat, { react: { text: '✅', key: reactKey } }).catch(() => {});
    } catch (error) {
      console.error('[VV]', error?.message || error);
      return fail(`Something went wrong while reading the quoted media.\n${String(error?.message || error).slice(0, 80)}`);
    }
  },
  FOOTER,
};
