// Migration, branding, pairing and web-pairing isolation tests.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { themePairing } from '../lib/theme.js';
import { FOOTER } from '../lib/brand.js';

const require = createRequire(import.meta.url);
const root = process.cwd();
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

// ── Entry migration ──
assert.ok(fs.existsSync('src/anime.js'), 'src/anime.js exists');
assert.ok(!fs.existsSync('src/toxic.js'), 'src/toxic.js removed');
assert.ok(fs.existsSync('lib/animeApi.js'), 'lib/animeApi.js exists');
assert.ok(!fs.existsSync('lib/toxicApi.js'), 'lib/toxicApi.js removed');
assert.ok(fs.existsSync('features/animeai.js'), 'features/animeai.js exists');
assert.ok(!fs.existsSync('lib/nyxApi.js'), 'Nyx API module removed');
const indexSrc = read('index.js');
assert.ok(indexSrc.includes("import animeHandler from './src/anime.js';"), 'index imports src/anime.js');
assert.ok(indexSrc.includes('startAnime'), 'startup function renamed');
assert.ok(indexSrc.includes('export { startAnime'), 'startAnime exported for Telegram bridge');
assert.ok(indexSrc.includes('requestPairingCode(pairNumber)'), 'real Baileys pairing call preserved');
assert.ok(indexSrc.includes('_animePairingRequest'), 'duplicate pairing-code guard present');
assert.ok(indexSrc.includes('Device linked — real WhatsApp connection confirmed'), 'success only logged on real open event');
assert.ok(!indexSrc.includes('web-pairing'), 'index does not auto-start web pairing');
assert.ok(indexSrc.includes("app.get(\"/health\""), 'health endpoint present');
assert.ok(read('telegram/bridge.js').includes('mod.startAnime'), 'telegram bridge uses startAnime');
assert.ok(!read('telegram/bridge.js').includes('startToxic'), 'no stale startToxic in bridge');

// ── Branding / third-party scan ──
const scanRoots = ['index.js', 'lib', 'plugins', 'features', 'handlers', 'database', 'utils', 'config', 'src', 'telegram', 'public', 'README.md', 'CHANGELOG.md', 'package.json', 'app.json', 'ecosystem.config.cjs', 'Procfile', 'keys.example.js', 'whatsasena.json'];
const skipDirs = new Set(['node_modules', '.git', 'Session', 'web-pairing']);
const files = [];
function walk(rel) {
  const full = path.join(root, rel);
  const st = fs.statSync(full);
  if (st.isDirectory()) {
    for (const ent of fs.readdirSync(full, { withFileTypes: true })) {
      if (skipDirs.has(ent.name)) continue;
      walk(path.join(rel, ent.name));
    }
  } else if (/\.(js|cjs|mjs|json|md|txt|html|css|yml|yaml)$/i.test(rel) && !rel.endsWith('package-lock.json')) {
    files.push(rel);
  }
}
for (const r of scanRoots) if (fs.existsSync(r)) walk(r);

const forbidden = [
  { re: /nyxtechs|nyx_dbd|nyxApiKey|nyxPlay|nyxWormgpt|Nyx API/i, name: 'Nyx Tech integration' },
  { re: /src\/toxic\.js|lib\/toxicApi\.js|features\/toxicai\.js|\bstartToxic\b|\b_toxic[A-Za-z]/, name: 'legacy toxic entry/identifiers' },
  { re: /toxic\.jpg|toxic-db\.json/, name: 'legacy toxic asset/db name' },
];
const hits = [];
for (const rel of files) {
  const content = fs.readFileSync(path.join(root, rel), 'utf8');
  for (const f of forbidden) {
    if (f.re.test(content)) hits.push(`${rel}: ${f.name}`);
  }
}
assert.deepEqual(hits, [], `forbidden branding references found:\n${hits.join('\n')}`);
assert.ok(!files.some((f) => /nyx/i.test(f)), 'no Nyx-named files remain');

// User newsletter integration must still exist.
assert.ok(fs.existsSync('lib/channel-helper.js'), 'user channel/newsletter helper preserved');
const channelHelper = read('lib/channel-helper.js');
assert.ok(channelHelper.includes('handleNewsletterMessage'), 'newsletter handler preserved');
assert.ok(channelHelper.includes('autoFollowChannels'), 'channel auto-follow preserved');
assert.ok(indexSrc.includes("import { autoFollowChannels, handleNewsletterMessage } from './lib/channel-helper.js'"), 'index wires the user newsletter integration');
assert.ok(read('plugins/Groups/chstatus.js').includes('@newsletter'), 'channel status command preserved');

// Hosting label rebrand with legacy compatibility.
const hostSrc = read('lib/hostPlatform.js');
assert.ok(hostSrc.includes('isAnimeHosting') && hostSrc.includes('ANIME_HOSTING'), 'ANIME hosting identifiers added');
assert.ok(hostSrc.includes('isToxicHosting = isAnimeHosting'), 'legacy export alias kept for compatibility');

// ── Pairing design + real fields ──
const expiresAt = Date.now() + 5 * 60 * 1000;
const pairBox = themePairing({ code: 'ABCD-1234', phone: '+92 300 1234567', expiresAt });
assert.ok(pairBox.includes('PAIRING CODE'));
assert.ok(pairBox.includes('ABCD-1234'), 'real pairing code shown');
assert.ok(pairBox.includes('+92 300 1234567'), 'real phone shown');
assert.ok(/about 5 minutes/.test(pairBox), 'real expiry shown');
assert.ok(pairBox.endsWith(FOOTER));
assert.ok(!/creds|noiseKey|signedIdentity|mediaKey|registrationId/i.test(pairBox), 'no session credentials exposed');
const publicPairBox = themePairing({ code: 'WXYZ-9876', phone: '+92 *** *** 4567', expiresAt, publicMode: true });
assert.match(publicPairBox, /Single use/);

// Telegram pairing controller code box (same real fields, preserved Baileys flow).
const controller = require('../telegram/from-anime-md/telegram-controller.cjs');
const tgBox = controller.codeReadyBox({ displayCode: 'ABCD-1234', numberDisplay: '+92 300 1234567', expiresAt });
assert.ok(tgBox.includes('ABCD-1234') && tgBox.includes('+92 300 1234567'));
assert.ok(/Valid until/.test(tgBox), 'real expiry time rendered');
assert.ok(/ANIME-MD|𝐀𝐍𝐈𝐌𝐄-𝐌𝐃/.test(tgBox), 'ANIME-MD pairing identity');
const tgPublicBox = controller.codeReadyBox({ displayCode: 'ABCD-1234', numberDisplay: '+92 *** *** 4567', expiresAt }, { public: true });
assert.match(tgPublicBox, /Single use/);
const manager = require('../telegram/from-anime-md/telegram-pairing-manager.cjs');
assert.equal(typeof manager.TelegramPairingManager, 'function', 'Telegram pairing manager loads');
assert.equal(manager.DEFAULT_LIMITS.pairingCodeTtlMs, 5 * 60_000, 'pairing code TTL preserved');

// Web pairing remains an independent secondary app.
assert.ok(fs.existsSync('web-pairing/package.json'), 'web-pairing project preserved');
const rootPkg = JSON.parse(read('package.json'));
assert.ok(!JSON.stringify(rootPkg.scripts || {}).includes('web-pairing'), 'root scripts do not auto-start web pairing');
assert.ok(!indexSrc.includes('web-pairing'), 'web pairing not initialised by the bot');

console.log(`migration + branding + pairing tests PASSED (${files.length} files scanned)`);
