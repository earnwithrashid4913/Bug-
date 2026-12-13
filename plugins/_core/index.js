'use strict';
const baileys = require('@whiskeysockets/baileys');
const { execFile } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const B = {
  proto: baileys.proto,
  generateWAMessageContent: baileys.generateWAMessageContent,
  generateWAMessageFromContent: baileys.generateWAMessageFromContent,
};

const E = { use: '📌' };

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function react(sock, from, msg, emoji = '⏳') {
  try {
    await sock.sendMessage(from, { react: { text: emoji, key: msg.key || msg.reactKey } });
  } catch (_) {}
}

async function say(sock, from, msg, text) {
  return sock.sendMessage(from, { text: String(text) }, { quoted: msg }).catch(() => {});
}

async function fail(sock, from, msg, text) {
  await react(sock, from, msg, '❌');
  return say(sock, from, msg, text);
}

async function deny(sock, from, msg, text) {
  await react(sock, from, msg, '🚫');
  return say(sock, from, msg, text);
}

async function done(sock, from, msg) {
  return react(sock, from, msg, '✅');
}

function card(title, rows, boxed = true) {
  if (Array.isArray(rows) && rows.length && Array.isArray(rows[0])) {
    const body = rows.map(([k, v]) => `• *${k}:* ${v}`).join('\n');
    return `*${title}*\n${body}`;
  }
  const lines = Array.isArray(rows) ? rows : [String(rows)];
  return `*${title}*\n${lines.join('\n')}`;
}

function pickMedia(msg, types = ['image', 'video', 'audio', 'sticker']) {
  const q =
    msg.message?.extendedTextMessage?.contextInfo?.quotedMessage ||
    msg.quoted?.message ||
    msg.quoted?.fakeObj?.message ||
    null;
  const root = q || msg.message || {};
  for (const t of types) {
    const key = t + 'Message';
    if (root[key]) {
      return {
        type: t,
        node: { message: { [key]: root[key] }, key: msg.quoted?.key || msg.key },
        mime: root[key].mimetype || '',
      };
    }
  }
  const vo =
    root.viewOnceMessage?.message ||
    root.viewOnceMessageV2?.message ||
    root.viewOnceMessageV2Extension?.message;
  if (vo) {
    for (const t of types) {
      const key = t + 'Message';
      if (vo[key]) {
        return {
          type: t,
          node: { message: { [key]: vo[key] }, key: msg.quoted?.key || msg.key },
          mime: vo[key].mimetype || '',
        };
      }
    }
  }
  return null;
}

async function download(node, type) {
  const buffer = await baileys.downloadMediaMessage(
    node,
    'buffer',
    {},
    { logger: console, reuploadRequest: undefined }
  );
  return Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
}

async function ff(buffer, inExt, outExt, extraArgs = []) {
  const tmpIn = path.join(os.tmpdir(), `gcst_${Date.now()}_${Math.random().toString(36).slice(2)}.${inExt}`);
  const tmpOut = path.join(os.tmpdir(), `gcst_${Date.now()}_${Math.random().toString(36).slice(2)}.${outExt}`);
  fs.writeFileSync(tmpIn, buffer);
  try {
    await new Promise((resolve, reject) => {
      execFile(
        'ffmpeg',
        ['-y', '-i', tmpIn, ...extraArgs, tmpOut],
        { timeout: 120000 },
        (err) => (err ? reject(err) : resolve())
      );
    });
    return fs.readFileSync(tmpOut);
  } finally {
    try { fs.unlinkSync(tmpIn); } catch (_) {}
    try { fs.unlinkSync(tmpOut); } catch (_) {}
  }
}

module.exports = {
  B, say, react, fail, deny, done, card, pickMedia, download, ff, sleep, E,
};
