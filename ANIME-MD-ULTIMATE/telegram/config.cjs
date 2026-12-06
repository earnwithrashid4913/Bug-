'use strict';

const path = require('node:path');
const fs = require('node:fs');

function normalizePhoneNumber(value, label = 'phone number') {
  const digits = String(value || '').replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) {
    throw new Error(`${label} must be 7-15 digits with country code.`);
  }
  return digits;
}

function loadRootConfig() {
  const candidates = [
    path.join(process.cwd(), 'config.cjs'),
    path.join(__dirname, '..', 'config.cjs')
  ];
  for (const file of candidates) {
    try {
      if (fs.existsSync(file)) {
        // clear cache so edits apply on restart
        try { delete require.cache[require.resolve(file)]; } catch {}
        return require(file);
      }
    } catch (e) {
      console.error('[config] failed to load', file, e.message);
    }
  }
  return null;
}

const root = loadRootConfig() || {};
const tg = root.telegram || {};
const dataDir = path.resolve(process.cwd(), root.dataDir || './data');
const authDir = path.resolve(process.cwd(), root.authDir || root.session?.authDir || './Session');

const PLACEHOLDER_TOKEN = /YOUR_TELEGRAM_BOT_TOKEN|PASTE_|changeme|xxx/i;
const PLACEHOLDER_OWNER = /YOUR_TELEGRAM_ID|PASTE_|changeme|xxx/i;

let telegramEnabled = Boolean(tg.enabled);
let telegramBotToken = String(tg.botToken || '').trim();
let telegramOwnerIds = Array.isArray(tg.ownerIds)
  ? tg.ownerIds.map((id) => String(id).trim()).filter(Boolean)
  : [];

// strip placeholders
if (PLACEHOLDER_TOKEN.test(telegramBotToken)) telegramBotToken = '';
telegramOwnerIds = telegramOwnerIds.filter((id) => /^\d{5,20}$/.test(id) && !PLACEHOLDER_OWNER.test(id));

if (telegramEnabled) {
  if (!telegramBotToken) {
    console.error('[TELEGRAM] enabled=true but botToken is missing or still a placeholder in config.js — Telegram pairing skipped (bot continues).');
    telegramEnabled = false;
  } else if (!telegramOwnerIds.length) {
    console.error('[TELEGRAM] enabled=true but ownerIds is empty or invalid in config.js — Telegram pairing skipped (bot continues).');
    telegramEnabled = false;
  }
}

const config = Object.freeze({
  botName: root.botName || 'Anime-MD',
  prefix: root.prefix || '.',
  ownerName: root.ownerName || 'GOATS MODS',
  isMultiUser: root.isMultiUser !== false,
  authDir,
  dataDir,
  telegramEnabled,
  telegramBotToken,
  telegramOwnerIds: Object.freeze(telegramOwnerIds),
  telegramControllerDbPath: tg.controllerDbPath
    ? path.resolve(process.cwd(), tg.controllerDbPath)
    : path.join(dataDir, 'telegram-controllers.json'),
  telegramPublicMode: tg.publicMode !== false,
  telegramPremiumOnly: Boolean(tg.premiumOnly),
  telegramRequiredChannels: Object.freeze(Array.isArray(tg.requiredChannels) ? tg.requiredChannels : []),
  telegramStartImage: tg.startImage || 'https://files.catbox.moe/cvdoo3.png',
  telegramConnectedImage: tg.connectedImage || 'https://files.catbox.moe/uuuqdm.png',
  telegramPairingMessage: tg.pairingMessage || 'Please enter your WhatsApp number with country code (e.g., 923001234567):',
  session: Object.freeze({
    useSessionFile: root.session?.useSessionFile !== false,
    sessionFilePath: root.session?.sessionFilePath || './session.json',
    sessionString: root.session?.sessionString || ''
  }),
  security: Object.freeze({
    trustedIdentityFile: '',
    trustedIdentityHmacKey: ''
  })
});

module.exports = {
  normalizePhoneNumber,
  config,
  rootConfig: root,
  PHONE_NUMBER_HELP: 'Use a 7-15 digit WhatsApp number with country code, without + (for example 923001234567).'
};
