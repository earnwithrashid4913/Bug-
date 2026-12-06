import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

let root = {};
try {
  // Prefer ESM config.js (export default), fallback config.cjs
  const esmPath = path.join(__dirname, '..', 'config.js');
  const cjsPath = path.join(__dirname, '..', 'config.cjs');
  if (fs.existsSync(cjsPath)) {
    root = require(cjsPath);
  }
  if (!root.botName && fs.existsSync(esmPath)) {
    // sync CJS path preferred for pairing stack consistency
  }
} catch (e) {
  console.error('[settings] config load failed:', e.message);
}

try {
  if (!root.botName) {
    const mod = await import('../config.js');
    root = mod.default || mod;
  }
} catch {}

const session =
  (root.session && root.session.sessionString) ||
  process.env.SESSION ||
  '';

const mycode = process.env.CODE || root.countryCode || '254';
const botname = root.botName || process.env.BOTNAME || 'Anime-MD';
const herokuAppName = process.env.HEROKU_APP_NAME || '';
const prefix = root.prefix || process.env.PREFIX || '.';

function getHerokuApiKey() {
  return process.env.HEROKU_API_KEY || '';
}

export { session, mycode, botname, herokuAppName, getHerokuApiKey, prefix, root };
