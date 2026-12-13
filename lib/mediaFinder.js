/**
 * lib/mediaFinder.js — dig through any WhatsApp wrapper until real media is found.
 *
 * WhatsApp keeps adding wrappers (viewOnceMessageV2Extension, associatedChildMessage,
 * documentWithCaptionMessage, ...). A fixed check per name breaks on each update, so this
 * walks down until it sees imageMessage / videoMessage / audioMessage.
 */

export const WRAPPERS = [
    'viewOnceMessageV2Extension',
    'viewOnceMessageV2',
    'viewOnceMessage',
    'associatedChildMessage',
    'documentWithCaptionMessage',
    'editedMessage',
    'deviceSentMessage',
    'futureProofMessage',
    'ephemeralMessage',
    'botForwardedMessage',
    'botInvokeMessage',
    'commentMessage',
];

export const MEDIA_TYPES = ['imageMessage', 'videoMessage', 'audioMessage'];

const isPlainObject = (v) => v && typeof v === 'object' && !Array.isArray(v);

/** Ready-made normalizer payload when the caller has no Baileys helper. */
export const identity = (node) => node;

/**
 * @param {object} input raw message content
 * @param {(node: object) => object} [normalize] Baileys normalizeMessageContent
 * @returns {{mediaType: string, media: object, viewOnce: boolean} | null}
 */
export function findMedia(input, normalize = identity) {
    let node = input;
    let viewOnce = false;

    for (let depth = 0; depth < 10 && isPlainObject(node); depth++) {
        try {
            const n = normalize(node);
            if (isPlainObject(n) && n !== node) node = n;
        } catch {
            /* older baileys: keep the node as it is */
        }

        for (const type of MEDIA_TYPES) {
            if (isPlainObject(node[type])) return { mediaType: type, media: node[type], viewOnce };
        }

        let moved = false;
        for (const key of WRAPPERS) {
            if (isPlainObject(node[key])) {
                if (key.startsWith('viewOnce')) viewOnce = true;
                node = isPlainObject(node[key].message) ? node[key].message : node[key];
                moved = true;
                break;
            }
        }
        if (moved) continue;

        // Unknown wrapper: follow the only "*.message" branch
        const wrapKeys = Object.keys(node).filter(
            (k) => isPlainObject(node[k]) && (node[k].message || k.endsWith('Message'))
        );
        if (wrapKeys.length === 1) {
            const inner = node[wrapKeys[0]];
            if (wrapKeys[0].startsWith('viewOnce')) viewOnce = true;
            node = isPlainObject(inner.message) ? inner.message : inner;
            continue;
        }

        break;
    }

    return null;
}
