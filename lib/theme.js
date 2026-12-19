/**
 * ANIME-MD global design system.
 * Premium black + deep purple + neon violet identity for every reply.
 * WhatsApp text stays readable on small Android screens: no oversized art.
 */
import { FOOTER, PROJECT_NAME, WATERMARK } from './brand.js';

export const THEME = Object.freeze({
  void: '#05020c',
  deep: '#0c0619',
  panel: '#150b2b',
  violet: '#8b5cf6',
  purple: '#a855f7',
  neon: '#c084fc',
  aqua: '#22d3ee',
  pink: '#f472b6',
  text: '#f3edff',
  muted: '#a79dc4',
});

export const TITLE_TAG = '✦ ANIME-MD';
export const RULE = '──────────────────────';
const WATERMARK_BODY = WATERMARK || '★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔵𝔄 ★';

function cleanLine(line) {
  const s = String(line == null ? '' : line);
  return s.replace(/^\s*│\s?/, '');
}

/** Theme box: `╭─〔 ✦ TITLE 〕` + `│` body + `╰` rule + brand footer. */
export function themeBox(title, lines = [], { footer = FOOTER, tag = TITLE_TAG } = {}) {
  const safeTitle = String(title == null ? '' : title).trim() || PROJECT_NAME;
  const bodyList = Array.isArray(lines) ? lines : String(lines == null ? '' : lines).split('\n');
  const body = bodyList
    .map((line) => {
      const s = cleanLine(line);
      return s === '' ? '│' : `│ ${s}`;
    })
    .join('\n');
  const head = `╭─〔 ${tag} · ${safeTitle} 〕`;
  const tail = `╰${RULE}`;
  const foot = footer ? `\n${footer}` : '';
  return `${head}\n${body}\n${tail}${foot}`;
}

export function themeCard(title, lines, opts = {}) {
  return themeBox(title, lines, opts);
}

export function themeSuccess(title, message, opts = {}) {
  return themeBox(title, ['✅ ' + String(message == null ? '' : message)], opts);
}

export function themeError(title = 'ERROR', err = 'Something went wrong.', opts = {}) {
  const msg = err instanceof Error ? err.message : String(err == null ? '' : err);
  return themeBox(title, ['❌ ' + msg], opts);
}

export function themeInfo(title, message, opts = {}) {
  return themeBox(title, ['ℹ️ ' + String(message == null ? '' : message)], opts);
}

export function themeLoading(title = 'PLEASE WAIT', message = 'Working on it...', opts = {}) {
  return themeBox(title, ['⏳ ' + String(message == null ? '' : message)], opts);
}

export function themeList(title, items = [], opts = {}) {
  const lines = (Array.isArray(items) ? items : []).map((item, i) => `${i + 1}. ${item}`);
  return themeBox(title, lines.length ? lines : ['No items.'], opts);
}

export function themeFields(title, fields = {}, opts = {}) {
  const lines = Object.entries(fields || {}).map(([k, v]) => `${k}: ${v}`);
  return themeBox(title, lines, opts);
}

export function themeUsage(cmd, usage, example, opts = {}) {
  return themeBox(String(cmd || 'COMMAND').toUpperCase(), [
    `Usage: ${usage || ''}`,
    `Example: ${example || ''}`,
  ], opts);
}

/**
 * Premium pairing box. Uses only real values supplied by the caller:
 * the genuine Baileys code, phone number and expiry timestamp. Never
 * includes session credentials.
 */
export function themePairing({
  code = '',
  phone = '',
  expiresAt = null,
  ttlMinutes = 5,
  publicMode = false,
  botName = 'ANIME-MD',
} = {}) {
  const minutes = Number.isFinite(Number(expiresAt))
    ? Math.max(1, Math.ceil((Number(expiresAt) - Date.now()) / 60000))
    : ttlMinutes;
  const lines = [
    '',
    '🔐 PAIRING CODE',
    `📱 Number: ${phone || '—'}`,
    `🔑 Code: ${String(code || '—')}`,
    `⏳ Valid for: about ${minutes} minute${minutes === 1 ? '' : 's'}`,
    '',
    'WhatsApp → Linked Devices',
    '→ Link a Device',
    '→ Link with phone number',
    '',
    publicMode
      ? '⚠️ Single use — link it now. This code works once.'
      : 'This code comes from WhatsApp and works once.',
  ];
  return themeBox('PAIRING CODE', lines, { tag: `✦ ${botName}` });
}

// Old footer block (with optional quote marker and spacing variants).
const OLD_FOOTER_RE = /(?:^|\n)[ \t]*>?[ \t]*★[ \t]*𝔓𝔬𝔴𝔢𝔯𝔡[ \t]*𝔟𝔶[ \t]*𝔒𝔫𝔩𝔶[ \t]*𝔉𝔦𝔵𝔄[ \t]*★[ \t]*\n[ \t]*𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡[ \t]*𝔟𝔶[ \t]*𝔒𝔫𝔩𝔶[ \t]*𝔊𝔒𝔄𝔗𝔖[ \t]*/g;
const FOOTER_MARK = '__ANIME_MD_FOOTER_MARK__';

/**
 * Convert legacy ANIME-MD text boxes and footers into the global premium
 * theme. Leaves plain text, code output and non-themed messages untouched.
 * Safe to call more than once.
 */
export function normalizeThemeText(input) {
  if (typeof input !== 'string' || !input) return input;
  const hasOldBox = input.includes('╭─❏') || input.includes('╭━━');
  const hasOldFooter = input.includes('𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶') || input.includes('𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶');
  if (!hasOldBox && !hasOldFooter) return input;

  let hadFooter = false;
  let out = input.replace(OLD_FOOTER_RE, () => {
    hadFooter = true;
    return `\n${FOOTER_MARK}`;
  });
  if (out.includes(FOOTER)) {
    hadFooter = true;
    out = out.split(FOOTER).join(`\n${FOOTER_MARK}`);
  }
  // Remove a stray quote marker left directly before the footer.
  out = out.replace(/(?:[ \t]*\n)*[ \t]*>[ \t]*(?=\n*__ANIME_MD_FOOTER_MARK__)/g, '');

  // `╭─❏ 「 TITLE」 ... ╰───────────────` → theme box
  out = out.replace(
    /╭[─━]*❏[ \t]*「[ \t]*([^」\n]*?)[ \t]*」[^\n]*\n([\s\S]*?)╰[─━]+[╯]?/g,
    (_m, title, body) => {
      const cleanBody = String(body).replace(/\s+$/, '');
      const cleanTitle = String(title || '').trim() || 'ANIME-MD';
      const lines = cleanBody ? cleanBody.split('\n') : [''];
      return `╭─〔 ${TITLE_TAG} · ${cleanTitle} 〕\n${lines.join('\n')}\n╰${RULE}`;
    }
  );

  // Legacy big menu frame.
  out = out.replace(
    /╭━+〔[ \t]*𝐀𝐍𝐈𝐌𝐄 𝐌𝐃[^\n]*\n([\s\S]*?)╰━+╯/g,
    (_m, body) => {
      const lines = String(body)
        .split('\n')
        .map((l) => l.replace(/^\s*┃\s?/, '│ ').replace(/\s+$/, ''));
      return `╭─〔 ${TITLE_TAG} · MENU 〕\n${lines.join('\n')}\n╰${RULE}`;
    }
  );

  out = out.split(FOOTER_MARK).join('');
  out = out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

  if (hadFooter) return out ? `${out}\n\n${FOOTER}` : FOOTER;
  return out;
}

export function hasThemeFooter(value) {
  if (typeof value !== 'string' || !value) return false;
  const normalized = value.normalize('NFKC').toLowerCase();
  return normalized.includes('only fixa') && normalized.includes('only goats');
}

/**
 * Wrap client.sendMessage once so every plugin reply, caption and button
 * label uses the global theme. Idempotent and safe for mock clients.
 */
export function installThemeInterceptor(client) {
  if (!client || typeof client.sendMessage !== 'function' || client.__animeThemeInstalled) return client;
  try {
    client.__animeThemeInstalled = true;
    const original = client.sendMessage.bind(client);
    client.sendMessage = async function themedSend(jid, content, options) {
      try {
        if (content && typeof content === 'object' && !Array.isArray(content)) {
          if (!content.react && !content.delete && !content.poll) {
            let changed = false;
            const next = { ...content };
            for (const key of ['text', 'caption', 'footer']) {
              if (typeof next[key] === 'string' && next[key]) {
                const themed = normalizeThemeText(next[key]);
                if (themed !== next[key]) {
                  next[key] = themed;
                  changed = true;
                }
              }
            }
            if (changed) content = next;
          }
        }
      } catch {}
      return original(jid, content, options);
    };
  } catch {}
  return client;
}

export { FOOTER, WATERMARK_BODY as WATERMARK, PROJECT_NAME };
export default {
  THEME,
  FOOTER,
  themeBox,
  themeCard,
  themeSuccess,
  themeError,
  themeInfo,
  themeLoading,
  themeList,
  themeFields,
  themeUsage,
  themePairing,
  normalizeThemeText,
  hasThemeFooter,
  installThemeInterceptor,
};
