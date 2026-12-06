#!/usr/bin/env node
/**
 * import-web-session.js
 * Copy a linked web-pairing Baileys session into Anime-MD Session folder.
 * Usage:
 *   node scripts/import-web-session.js <sessionId>
 *   node scripts/import-web-session.js --latest
 *   node scripts/import-web-session.js <sessionId> --multi <ownerId> <phoneDigits>
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const botRoot = path.resolve(__dirname, '..');
const defaultWebSessions = path.resolve(botRoot, '..', 'web-pairing', 'sessions', 'web-pairing');
const webRoot = process.env.WEB_PAIR_SESSION_DIR
  ? path.resolve(process.env.WEB_PAIR_SESSION_DIR)
  : defaultWebSessions;

function isSessionDir(dir) {
  return fs.existsSync(path.join(dir, 'creds.json'));
}

function listSessions() {
  if (!fs.existsSync(webRoot)) return [];
  return fs.readdirSync(webRoot)
    .map((n) => ({ id: n, dir: path.join(webRoot, n), mtime: fs.statSync(path.join(webRoot, n)).mtimeMs }))
    .filter((s) => isSessionDir(s.dir))
    .sort((a, b) => b.mtime - a.mtime);
}

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const name of fs.readdirSync(src)) {
    const s = path.join(src, name);
    const d = path.join(dest, name);
    if (fs.statSync(s).isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

const args = process.argv.slice(2);
if (!args.length) {
  console.log('Usage: node scripts/import-web-session.js <sessionId|--latest> [--multi ownerId phone]');
  process.exit(1);
}

let sessionId = args[0];
if (sessionId === '--latest') {
  const all = listSessions();
  if (!all.length) {
    console.error('No sessions in', webRoot);
    process.exit(1);
  }
  sessionId = all[0].id;
  console.log('Using latest:', sessionId);
}

const src = path.join(webRoot, sessionId);
if (!isSessionDir(src)) {
  console.error('Not a linked session (missing creds.json):', src);
  process.exit(1);
}

const multiIdx = args.indexOf('--multi');
let dest;
if (multiIdx >= 0) {
  const ownerId = args[multiIdx + 1];
  const phone = args[multiIdx + 2];
  if (!ownerId || !phone) {
    console.error('--multi requires ownerId and phoneDigits');
    process.exit(1);
  }
  dest = path.join(botRoot, 'Session', 'telegram-pairings', String(ownerId), String(phone));
} else {
  dest = path.join(botRoot, 'Session');
}

console.log('FROM', src);
console.log('TO  ', dest);
if (fs.existsSync(dest) && fs.readdirSync(dest).length) {
  const bak = dest + '.bak-' + Date.now();
  console.log('Backing up existing →', bak);
  fs.renameSync(dest, bak);
}
copyDir(src, dest);
console.log('OK. Stop web-pairing for this session, then restart Anime-MD.');
