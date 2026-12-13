/**
 * Anime-MD UI helpers for official Baileys + stephtech-ui
 * Footer: ★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔛𝔄 ★
𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖
 */
import { createRequire } from 'module';
const require = createRequire(import.meta.url);

const FOOTER = '★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔛𝔄 ★\n𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖';

let StephUI = null;
try {
  StephUI = require('stephtech-ui');
} catch {
  StephUI = null;
}

function getUI(sock) {
  if (!StephUI) throw new Error('stephtech-ui is not installed. Run: npm install stephtech-ui');
  return new StephUI(sock);
}

/**
 * Quick-reply buttons (replaces ButtonV2)
 * @param {object} sock
 * @param {string} jid
 * @param {string} text
 * @param {string} footer pass '' to omit the button-chrome footer (e.g. when the body already ends with FOOTER)
 * @param {Array<{text:string,id:string}>} buttons
 * @param {object} [opts]
 */
export async function sendButtons(sock, jid, text, footer = FOOTER, buttons = [], opts = {}) {
  const ui = getUI(sock);
  return ui.buttons(jid, {
    text: String(text || ''),
    // Only a missing footer falls back to FOOTER; an explicit '' keeps the chrome footer empty
    // so body-carried footers are never rendered twice.
    footer: typeof footer === 'string' ? footer : FOOTER,
    buttons: (buttons || []).map((b) => ({
      id: b.id || b.buttonId || '',
      text: b.text || b.displayText || b.buttonText?.displayText || 'Button',
    })),
    image: opts.image,
    video: opts.video,
    quoted: opts.quoted,
  });
}

/**
 * Carousel (max 6 cards by library; we clamp to 10 for safety)
 */
export async function sendCarousel(sock, jid, { header, cards = [], quoted, maxCards = 6 } = {}) {
  const ui = getUI(sock);
  const safeCards = (cards || []).slice(0, Math.min(maxCards, 10)).map((c) => ({
    title: String(c.title || '').slice(0, 60),
    body: String(c.body || '').slice(0, 160),
    image: c.image || c.imageUrl || undefined,
    buttons: (c.buttons || []).map((b) => ({
      id: b.id || '',
      text: b.text || 'Select',
      type: b.type || 'quick_reply',
      url: b.url,
    })),
  }));
  return ui.carousel(jid, {
    header: header || '',
    cards: safeCards,
    quoted,
    maxCards: Math.min(maxCards, 10),
  });
}

export { FOOTER };
export default { sendButtons, sendCarousel, FOOTER };
