/**
 * WhatsApp `.pair` — thin DELEGATION to TelegramPairingManager
 * (telegram/from-anime-md/telegram-pairing-manager.cjs).
 * Does NOT open its own Baileys socket. Does NOT modify the manager.
 */
import { createRequire } from 'module';
import path from 'path';
import { generateWAMessageFromContent, proto } from '@whiskeysockets/baileys';
import { sendInteractive } from '../../lib/sendInteractive.js';

const require = createRequire(import.meta.url);
const {
  TelegramPairingManager,
  STATUS,
} = require('../../telegram/from-anime-md/telegram-pairing-manager.cjs');

const FOOTER =
`★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔁𝔄 ★
𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖`;

/** Shared manager instance for WhatsApp-originated pairing (separate ownerIds from Telegram). */
let waPairingManager = null;

function getWaPairingManager() {
  if (!waPairingManager) {
    waPairingManager = new TelegramPairingManager({
      authDir: path.resolve(process.cwd(), 'Session'),
      log: {
        info: (...a) => console.log('[pair→tg-manager]', ...a),
        warn: (...a) => console.warn('[pair→tg-manager]', ...a),
        error: (...a) => console.error('[pair→tg-manager]', ...a),
      },
    });
  }
  return waPairingManager;
}

/** Map WhatsApp sender → numeric controllerId (manager requires /^\d{1,20}$/) */
function controllerIdFromSender(m) {
  const jid = String(m?.sender || m?.key?.participant || m?.key?.remoteJid || '');
  const raw = jid.split('@')[0].split(':')[0];
  const digits = raw.replace(/\D/g, '');
  if (/^\d{7,20}$/.test(digits)) return digits.slice(0, 20);
  // LID / non-numeric → stable 13-digit synthetic id
  let h = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const n = 9000000000000 + (Math.abs(h) % 1000000000000);
  return String(n);
}

function cleanNumber(input) {
  let num = String(input || '').replace(/[\s\-\(\)\+\.]/g, '');
  num = num.replace(/[^0-9]/g, '');
  if (num.startsWith('00')) num = num.slice(2);
  return num;
}

function validateCustomCode(code) {
  if (!code) return null;
  const c = String(code).trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  return c.length === 8 ? c : null;
}

function usageText(prefix) {
  return (
`╭━━〔 𝐀𝐍𝐈𝐌𝐄 𝐌𝐃 • 𝐏𝐀𝐈𝐑𝐈𝐍𝐆 〕━╮
┃
┃ *Usage:*
┃ \`${prefix}pair <number>\`
┃ \`${prefix}pair <number> <CUSTOM8>\`
┃
┃ *Example:*
┃ \`${prefix}pair 923001234567\`
┃
┃ Custom code note: WhatsApp generates
┃ the real code (manager policy).
┃
╰━━━━━━━━━━━━━━━━━━━━━━━━╯
${FOOTER}`
  );
}

function generatingText(number) {
  return (
`╭━━〔 𝐀𝐍𝐈𝐌𝐄 𝐌𝐃 • 𝐏𝐀𝐈𝐑𝐈𝐍𝐆 〕━╮
┃
┃ ⏳ Pairing start ho rahi hai
┃ \`${number}\` ke liye...
┃
╰━━━━━━━━━━━━━━━━━━━━━━━━╯
${FOOTER}`
  );
}

function codeReadyText(number, code) {
  return (
`╭━━〔 𝐀𝐍𝐈𝐌𝐄 𝐌𝐃 • 𝐏𝐀𝐈𝐑𝐈𝐍𝐆 𝐂𝐎𝐃𝐄 〕━╮
┃
┃ ✅ Pairing Code Ready
┃
┃ 🔐 CODE: ${code}
┃ 📱 Number: ${number}
┃ ⏳ Valid: about 5 minutes
┃
┃ WhatsApp → Linked Devices →
┃ Link a Device →
┃ Link with phone number instead
┃ → enter the code above
┃
┃ ⚠️ Single use — link it now.
╰━━━━━━━━━━━━━━━━━━━━━━━━╯
${FOOTER}`
  );
}

function successText(number) {
  return (
`╭━━〔 𝐀𝐍𝐈𝐌𝐄 𝐌𝐃 • 𝐏𝐀𝐈𝐑𝐄𝐃 〕━╮
┃
┃ ✅ Device linked successfully
┃ 📱 Number: ${number}
┃
┃ Session is managed by the same
┃ engine as Telegram pairing.
┃
╰━━━━━━━━━━━━━━━━━━━━━━━━╯
${FOOTER}`
  );
}

async function editOrSend(client, chatId, editKey, text, quoted) {
  try {
    if (editKey) {
      await client.sendMessage(chatId, { text, edit: editKey });
      return;
    }
  } catch {}
  await client.sendMessage(chatId, { text }, { quoted }).catch(() => {});
}

async function sendCopyButton(client, chatId, codePlain, quoted) {
  try {
    const msg = generateWAMessageFromContent(
      chatId,
      {
        viewOnceMessage: {
          message: {
            messageContextInfo: {
              deviceListMetadata: {},
              deviceListMetadataVersion: 2,
            },
            interactiveMessage: proto.Message.InteractiveMessage.create({
              body: proto.Message.InteractiveMessage.Body.create({
                text: `📋 *Tap below to copy your pairing code*\n\`${codePlain}\`\n\n${FOOTER}`,
              }),
              footer: proto.Message.InteractiveMessage.Footer.create({
                text: '✦ 𝘼𝙉𝙄𝙈𝙀-𝙈𝘿 ✦',
              }),
              nativeFlowMessage: proto.Message.InteractiveMessage.NativeFlowMessage.create({
                buttons: [
                  {
                    name: 'cta_copy',
                    buttonParamsJson: JSON.stringify({
                      display_text: '📋 Copy Code',
                      id: 'copy_pairing_code',
                      copy_code: codePlain,
                    }),
                  },
                ],
              }),
            }),
          },
        },
      },
      { userJid: client.user?.id, quoted }
    );
    await client.relayMessage(chatId, msg.message, { messageId: msg.key.id });
  } catch (e) {
    console.warn('[pair] copy button:', e.message);
    await client
      .sendMessage(chatId, { text: `📋 Code (copy manually):\n\`${codePlain}\`\n\n${FOOTER}` }, { quoted })
      .catch(() => {});
  }
}

function errMessage(error) {
  const code = error?.code || '';
  const msg = String(error?.message || error).slice(0, 160);
  return (
`╭━━〔 𝐀𝐍𝐈𝐌𝐄 𝐌𝐃 • 𝐏𝐀𝐈𝐑𝐈𝐍𝐆 〕━╮
┃
┃ ❌ ${code ? `[${code}] ` : ''}${msg}
┃
╰━━━━━━━━━━━━━━━━━━━━━━━━╯
${FOOTER}`
  );
}

/** Local guard in addition to manager dedup */
const localInFlight = new Map();

/**
 * Poll manager until terminal status or timeout.
 * Returns final snapshot or null.
 */
async function waitForLink(manager, ownerId, number, timeoutMs) {
  const started = Date.now();
  const terminal = new Set([
    STATUS.CONNECTED,
    STATUS.FAILED,
    STATUS.EXPIRED,
    STATUS.LOGGED_OUT,
    STATUS.CLEANUP,
  ]);
  while (Date.now() - started < timeoutMs) {
    await new Promise((r) => setTimeout(r, 1000));
    try {
      const snap = manager.statusOf(ownerId, number);
      if (snap?.status && terminal.has(snap.status)) return snap;
      if (snap?.connected || snap?.registered) return snap;
    } catch {
      // session may already be cleaned
      return null;
    }
  }
  return null;
}

export default {
  name: 'pair',
  aliases: ['getcode', 'paircode', 'pairingcode', 'connect'],
  description: 'WhatsApp multi-device pairing (delegates to Telegram pairing manager)',
  run: async (context) => {
    const { client, m, text, prefix } = context;
    await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});

    let flightKey = null;

    try {
      if (!text) {
        return await sendInteractive(client, m, usageText(prefix || '.'));
      }

      const parts = String(text).trim().split(/\s+/).filter(Boolean);
      const number = cleanNumber(parts[0] || '');
      const customRaw = parts[1];
      const customCode = validateCustomCode(customRaw);

      if (customRaw && !customCode) {
        return await sendInteractive(
          client,
          m,
`╭━━〔 𝐀𝐍𝐈𝐌𝐄 𝐌𝐃 • 𝐏𝐀𝐈𝐑𝐈𝐍𝐆 〕━╮
┃
┃ ❌ Custom code must be exactly
┃ 8 characters (A–Z / 0–9).
┃
╰━━━━━━━━━━━━━━━━━━━━━━━━╯
${FOOTER}`
        );
      }

      if (number.length < 7 || number.length > 15) {
        return await sendInteractive(
          client,
          m,
`╭━━〔 𝐀𝐍𝐈𝐌𝐄 𝐌𝐃 • 𝐏𝐀𝐈𝐑𝐈𝐍𝐆 〕━╮
┃
┃ ❌ Invalid number
┃ Cleaned: \`${number}\`
┃ Need 7–15 digits + country code.
┃
╰━━━━━━━━━━━━━━━━━━━━━━━━╯
${FOOTER}`
        );
      }

      const ownerId = controllerIdFromSender(m);
      flightKey = `${ownerId}:${number}`;
      if (localInFlight.has(flightKey)) {
        return await sendInteractive(
          client,
          m,
`╭━━〔 𝐀𝐍𝐈𝐌𝐄 𝐌𝐃 • 𝐏𝐀𝐈𝐑𝐈𝐍𝐆 〕━╮
┃
┃ ⚠️ Pairing already in progress
┃ for \`${number}\`.
┃
╰━━━━━━━━━━━━━━━━━━━━━━━━╯
${FOOTER}`
        );
      }
      localInFlight.set(flightKey, Date.now());

      const statusMsg = await client.sendMessage(
        m.chat,
        { text: generatingText(number) },
        { quoted: m }
      );
      const editKey = statusMsg?.key;

      const manager = getWaPairingManager();

      // Optional: notify on connect via manager callback (additive, does not remove telegram bridge handlers —
      // this is a SEPARATE manager instance for WA-originated pairs only).
      const prevOnConnected = manager.onConnected;
      manager.onConnected = async (oid, session, socket) => {
        try {
          if (typeof prevOnConnected === 'function') await prevOnConnected(oid, session, socket);
        } catch {}
      };

      let result;
      try {
        result = await manager.requestPairing(ownerId, number, {
          onProgress: (stage) => {
            console.log('[pair] progress', stage, number);
          },
        });
      } catch (e) {
        localInFlight.delete(flightKey);
        await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
        return await sendInteractive(client, m, errMessage(e));
      }

      const displayCode = result?.displayCode || result?.code || '';
      const plain = String(result?.code || '').replace(/[^A-Z0-9]/gi, '');

      await editOrSend(
        client,
        m.chat,
        editKey,
        codeReadyText(result?.numberDisplay || number, displayCode),
        m
      );
      if (plain) await sendCopyButton(client, m.chat, plain, m);
      await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});

      // Wait for actual link (manager keeps socket open)
      const ttl = Math.max(30_000, (result?.expiresAt || Date.now() + 300_000) - Date.now());
      const finalSnap = await waitForLink(manager, ownerId, number, ttl);

      localInFlight.delete(flightKey);

      if (
        finalSnap &&
        (finalSnap.status === STATUS.CONNECTED || finalSnap.connected || finalSnap.registered)
      ) {
        await client.sendMessage(m.chat, { text: successText(number) }, { quoted: m }).catch(() => {});
        return;
      }

      if (finalSnap?.status === STATUS.EXPIRED || finalSnap?.status === STATUS.FAILED) {
        await sendInteractive(
          client,
          m,
`╭━━〔 𝐀𝐍𝐈𝐌𝐄 𝐌𝐃 • 𝐏𝐀𝐈𝐑𝐈𝐍𝐆 〕━╮
┃
┃ ❌ Pairing ${String(finalSnap.status).toLowerCase()}
┃ Try \`${prefix || '.'}pair ${number}\` again.
┃
╰━━━━━━━━━━━━━━━━━━━━━━━━╯
${FOOTER}`
        );
        return;
      }

      // Timeout with no terminal status
      await sendInteractive(
        client,
        m,
`╭━━〔 𝐀𝐍𝐈𝐌𝐄 𝐌𝐃 • 𝐏𝐀𝐈𝐑𝐈𝐍𝐆 〕━╮
┃
┃ ⏳ Code window ended without
┃ confirmed link. If you linked
┃ the device, check /status on
┃ Telegram or Session folder.
┃
╰━━━━━━━━━━━━━━━━━━━━━━━━╯
${FOOTER}`
      );
    } catch (error) {
      if (flightKey) localInFlight.delete(flightKey);
      console.error('[pair] unexpected:', error);
      await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
      await sendInteractive(client, m, errMessage(error));
    }
  },
};
