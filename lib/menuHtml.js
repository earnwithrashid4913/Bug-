// file: lib/menuHtml.js
/**
 * ANIME-MD premium WebView menu — black / deep purple / neon violet glass UI.
 * Hero animation, live status snapshot, real WhatsApp connection + server
 * information, searchable command explorer with usage examples, categories,
 * About section and working navigation. All numbers come from the live bot.
 */
import { FOOTER } from './brand.js';

const MAX_DESC = 120;
const MAX_COMMANDS = 1200;

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeText(v, fallback = '') {
  if (v == null) return fallback;
  const s = String(v).replace(/\s+/g, ' ').trim();
  return s || fallback;
}

function initialsOf(name, fallback = 'G') {
  const parts = safeText(name, '').split(/[\s._-]+/).filter(Boolean);
  const letters = parts.slice(0, 2).map((p) => p[0]).join('');
  return (letters || safeText(fallback, 'G')[0] || 'G').toUpperCase().slice(0, 2);
}

function toDataUri(value) {
  if (!value) return '';
  const s = String(value).trim();
  if (!s) return '';
  if (/^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(s)) return s;
  if (/^[a-z0-9+/=\s]+$/i.test(s) && s.length > 64) return `data:image/jpeg;base64,${s}`;
  return '';
}

function safeUrl(value) {
  const s = String(value == null ? '' : value).trim();
  return /^https?:\/\//i.test(s) ? esc(s) : '';
}

function finiteNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function usageFor(name, description, prefix) {
  const desc = String(description == null ? '' : description);
  const m = desc.match(/usage:\s*([^|\n]+)/i);
  if (m && m[1]) return m[1].trim().replace(/^\./, prefix);
  return `${prefix}${name}`;
}

function normalizeCommands(input) {
  const src = input && typeof input === 'object' ? input : {};
  const byCategory = {};
  const categories = {};
  const all = [];
  const seen = new Set();

  const cleanEntry = (raw, cat) => {
    if (!raw || typeof raw !== 'object') return null;
    const name = safeText(raw.name, '');
    if (!name) return null;
    const description = safeText(raw.description, 'No description.').slice(0, MAX_DESC);
    const aliases = Array.isArray(raw.aliases)
      ? raw.aliases.map((a) => safeText(a, '')).filter(Boolean).slice(0, 12)
      : [];
    return { name, description, aliases, category: safeText(raw.category, cat) };
  };

  const srcByCat = src.byCategory && typeof src.byCategory === 'object' ? src.byCategory : {};
  for (const [rawCat, list] of Object.entries(srcByCat)) {
    const cat = safeText(rawCat, 'Other');
    const items = Array.isArray(list) ? list : [];
    const cleaned = [];
    for (const item of items) {
      if (cleaned.length >= MAX_COMMANDS) break;
      const entry = cleanEntry(item, cat);
      if (!entry) continue;
      const key = entry.name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      cleaned.push(entry);
    }
    if (!cleaned.length) continue;
    byCategory[cat] = cleaned;
    categories[cat] = cleaned.length;
    all.push(...cleaned);
  }

  if (!all.length && Array.isArray(src.all)) {
    for (const item of src.all) {
      if (all.length >= MAX_COMMANDS) break;
      const entry = cleanEntry(item, 'Other');
      if (!entry) continue;
      const key = entry.name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      all.push(entry);
    }
    for (const entry of all) {
      const cat = entry.category || 'Other';
      if (!byCategory[cat]) byCategory[cat] = [];
      byCategory[cat].push(entry);
    }
    for (const [cat, list] of Object.entries(byCategory)) categories[cat] = list.length;
  }

  all.sort((a, b) => a.name.localeCompare(b.name));
  return { categories, byCategory, all, total: all.length };
}

function normalizeLive(live) {
  const src = live && typeof live === 'object' ? live : {};
  const sockets = finiteNumber(src.sockets);
  const uptime = finiteNumber(src.uptimeSeconds);
  const memory = finiteNumber(src.memoryMB);
  const pid = finiteNumber(src.pid);
  const numericSockets = sockets == null ? null : Math.max(0, Math.floor(sockets));
  return {
    provided: Object.keys(src).length > 0,
    serviceOnline: src.serviceOnline === true ? true : src.serviceOnline === false ? false : null,
    sockets: numericSockets,
    socketIds: Array.isArray(src.socketIds) ? src.socketIds.map((v) => safeText(v, '')).filter(Boolean).slice(0, 8) : [],
    botJid: safeText(src.botJid, ''),
    botNumber: safeText(src.botNumber, ''),
    uptimeSeconds: uptime == null ? null : Math.max(0, Math.floor(uptime)),
    memoryMB: memory == null ? null : Math.max(0, Math.round(memory)),
    nodeVersion: safeText(src.nodeVersion, ''),
    platform: safeText(src.platform, ''),
    pid: pid == null ? null : Math.floor(pid),
    hostname: safeText(src.hostname, ''),
    serverTime: safeText(src.serverTime, ''),
    mode: safeText(src.mode, ''),
    version: safeText(src.version, ''),
    snapshotAt: finiteNumber(src.snapshotAt) || Date.now(),
  };
}

export function getMenuHtml({
  botName = 'Anime-MD',
  userName = 'User',
  userId = '',
  userStatus = 'Limitless',
  prefix = '.',
  avatarBase64 = '',
  avatarUrl = '',
  botLogoBase64 = '',
  botLogoUrl = '',
  bannerUrl = '',
  totalCommands = 0,
  commandsData = {},
  live = null,
} = {}) {
  const data = normalizeCommands(commandsData);
  const safeBot = esc(safeText(botName, 'Anime-MD'));
  const safeUser = esc(safeText(userName, 'User'));
  const safeUid = esc(safeText(userId, '—'));
  const safeStatus = esc(safeText(userStatus, 'Limitless'));
  const safePrefix = esc(safeText(prefix, '.'));
  const rawPrefix = safeText(prefix, '.');
  const total = Number(totalCommands) > 0 ? Math.floor(Number(totalCommands)) : data.total;

  const avatarSrc = toDataUri(avatarBase64) || safeUrl(avatarUrl);
  const hasAvatar = Boolean(avatarSrc);
  const initial = initialsOf(userName, botName);

  const botLogoSrc = toDataUri(botLogoBase64) || safeUrl(botLogoUrl);
  const banner = safeUrl(bannerUrl);

  const status = normalizeLive(live);
  const categoryNames = Object.keys(data.categories).sort();
  const categoryCount = categoryNames.length;
  const statusWord =
    status.serviceOnline === true ? 'Service online' : status.serviceOnline === false ? 'Service offline' : 'Status snapshot';
  const statusClass = status.serviceOnline === true ? 'live' : status.serviceOnline === false ? 'down' : '';
  const socketsText = status.sockets == null ? '—' : String(status.sockets);
  const uptimeText = status.uptimeSeconds == null ? '—' : formatUptime(status.uptimeSeconds);
  const memoryText = status.memoryMB == null ? '—' : `${status.memoryMB} MB`;
  const socketIdsText = status.socketIds.length ? status.socketIds.join(', ') : '—';
  const botNumberText = status.botNumber || status.botJid || '—';
  const liveJson = JSON.stringify({
    serviceOnline: status.serviceOnline,
    sockets: status.sockets,
    uptimeSeconds: status.uptimeSeconds,
    snapshotAt: status.snapshotAt,
    botNumber: status.botNumber || status.botJid || '',
    serverTime: status.serverTime,
  }).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');

  const safeJson = JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');

  const footerHtml = esc(FOOTER);

  const statusRows = [
    ['Service', `<span class="pill ${statusClass}"><i class="dot ${statusClass}"></i>${esc(statusWord)}</span>`],
    ['Connected sockets', `<b id="liveSockets">${esc(socketsText)}</b>`],
    ['Linked numbers', `<span class="mono" id="liveSocketIds">${esc(socketIdsText)}</span>`],
    ['WhatsApp bot', `<span class="mono">${esc(botNumberText)}</span>`],
    ['Uptime', `<b id="liveUptime">${esc(uptimeText)}</b>`],
    ['Memory (RSS)', esc(memoryText)],
    ['Node.js', esc(status.nodeVersion || '—')],
    ['Platform', esc(status.platform || '—')],
    ['Process ID', esc(status.pid == null ? '—' : String(status.pid))],
    ['Host', esc(status.hostname || '—')],
    ['Server time', esc(status.serverTime || '—')],
    ['Bot mode', esc(status.mode || '—')],
    ['Commands loaded', `<b id="liveCommands">${esc(String(total))}</b>`],
    ['Categories', String(categoryCount)],
    ['Prefix', `<span class="mono">${safePrefix}</span>`],
    ['Version', esc(status.version || '—')],
  ]
    .map(
      ([label, value]) =>
        `<div class="stat"><div class="sl">${esc(label)}</div><div class="sv">${value}</div></div>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover"/>
<meta name="theme-color" content="#05020c"/>
<link rel="icon" href="data:,"/>
<title>${safeBot} · Menu</title>
<style>
:root{
  --void:#05020c;--deep:#0c0619;--panel:#150b2b;--panel2:rgba(28,14,54,.72);
  --violet:#8b5cf6;--purple:#a855f7;--neon:#c084fc;--aqua:#22d3ee;--pink:#f472b6;
  --text:#f3edff;--dim:#a79dc4;--line:rgba(168,85,247,.26);--ok:#34d399;--bad:#fb7185;
}
*{margin:0;padding:0;box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{width:100%;min-height:100%;background:var(--void);color:var(--text);
  font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;
  -webkit-text-size-adjust:100%;overflow-x:hidden}
body{min-height:100vh;min-height:100dvh;padding:14px 12px 28px;
  background:
    radial-gradient(42rem 30rem at 80% -10%,rgba(168,85,247,.34),transparent 62%),
    radial-gradient(34rem 26rem at 0% 22%,rgba(34,211,238,.14),transparent 60%),
    radial-gradient(34rem 24rem at 100% 96%,rgba(244,114,182,.14),transparent 60%),
    var(--void)}
.bg-grid{position:fixed;inset:0;z-index:0;pointer-events:none;opacity:.5;
  background-image:linear-gradient(rgba(168,85,247,.07) 1px,transparent 1px),linear-gradient(90deg,rgba(168,85,247,.07) 1px,transparent 1px);
  background-size:42px 42px;mask-image:radial-gradient(ellipse at 50% 12%,#000 20%,transparent 74%);
  -webkit-mask-image:radial-gradient(ellipse at 50% 12%,#000 20%,transparent 74%)}
.shell{position:relative;z-index:1;width:100%;max-width:760px;margin:0 auto;border-radius:28px;overflow:hidden;
  background:linear-gradient(165deg,rgba(24,12,48,.82),rgba(7,3,16,.92));
  border:1px solid var(--line);
  box-shadow:0 26px 70px rgba(0,0,0,.6),0 0 42px rgba(168,85,247,.14),inset 0 1px 0 rgba(255,255,255,.06);
  backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);
  animation:rise .55s cubic-bezier(.2,.9,.25,1.05) both}
@keyframes rise{from{opacity:0;transform:translateY(18px) scale(.97)}to{opacity:1;transform:none}}
.topline{height:2px;background:linear-gradient(90deg,transparent,var(--neon),var(--aqua),var(--pink),transparent);
  opacity:.9;animation:sweep 4.8s ease-in-out infinite;transform-origin:center}
@keyframes sweep{0%,100%{transform:scaleX(.55);opacity:.45}50%{transform:scaleX(1);opacity:1}}
.hero{position:relative;overflow:hidden;padding:20px 18px 16px;text-align:center;
  background:
    radial-gradient(circle at 20% 0%,rgba(139,92,246,.34),transparent 55%),
    radial-gradient(circle at 88% 28%,rgba(34,211,238,.2),transparent 52%),
    linear-gradient(160deg,rgba(30,14,62,.85),rgba(8,4,18,.9))}
.hero:before{content:"";position:absolute;inset:-60% -15% auto auto;width:320px;height:320px;border-radius:50%;
  background:conic-gradient(from 120deg,rgba(168,85,247,.5),rgba(34,211,238,.34),rgba(244,114,182,.42),rgba(168,85,247,.5));
  filter:blur(70px);opacity:.5;animation:float 9s ease-in-out infinite}
@keyframes float{0%,100%{transform:translate(0,0) scale(1)}50%{transform:translate(-18px,14px) scale(1.08)}}
.brandbar{position:relative;z-index:2;display:flex;align-items:center;justify-content:center;gap:10px;margin-bottom:12px}
.logo{width:40px;height:40px;border-radius:13px;overflow:hidden;display:flex;align-items:center;justify-content:center;
  background:linear-gradient(140deg,var(--purple),var(--violet) 55%,var(--aqua));
  box-shadow:0 0 20px rgba(168,85,247,.45);flex:0 0 auto}
.logo img{width:100%;height:100%;object-fit:cover;display:block}
.logo .lg{font-size:14px;font-weight:900;letter-spacing:.5px;color:#0b0418}
.bn{font-size:15px;font-weight:800;letter-spacing:.5px;text-align:left}
.bs{font-size:9px;color:var(--neon);letter-spacing:2.6px;text-transform:uppercase;margin-top:2px;text-align:left}
.banner{position:relative;z-index:2;height:70px;border-radius:18px;overflow:hidden;margin:0 auto 12px;max-width:620px;
  border:1px solid rgba(255,255,255,.06);background:linear-gradient(120deg,#1a0b3a,#2c0f5c 55%,#05020c)}
.banner img{width:100%;height:100%;object-fit:cover;display:block;opacity:.82}
.banner:after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,transparent 10%,rgba(5,2,12,.9) 100%)}
.ring{position:relative;z-index:2;width:86px;height:86px;margin:2px auto 10px;border-radius:50%;padding:3px;
  background:conic-gradient(from 210deg,var(--neon),var(--violet),var(--aqua),var(--pink),var(--neon));
  box-shadow:0 0 22px rgba(168,85,247,.55),0 0 46px rgba(34,211,238,.2);animation:hue 6s ease-in-out infinite}
@keyframes hue{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
.av{width:100%;height:100%;border-radius:50%;overflow:hidden;background:#0b0518;display:flex;align-items:center;justify-content:center}
.av img{width:100%;height:100%;object-fit:cover;display:block}
.av .fb{width:100%;height:100%;display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:900;color:#f6f0ff;
  letter-spacing:1px;background:linear-gradient(135deg,#8b5cf6,#4c1d95 60%,#0e7490)}
.name{position:relative;z-index:2;font-size:18px;font-weight:800;letter-spacing:.3px;word-break:break-word}
.sub{position:relative;z-index:2;display:inline-block;margin-top:6px;padding:3px 12px;border-radius:999px;font-size:9px;
  color:var(--neon);text-transform:uppercase;letter-spacing:2px;background:rgba(168,85,247,.1);border:1px solid rgba(168,85,247,.3)}
.meta{position:relative;z-index:2;font-size:10.5px;color:var(--dim);margin-top:9px;line-height:1.6;word-break:break-word}
.meta b{color:#ecdfff}
.meta code{color:#d8b4fe;font-size:10px}
.nav{display:flex;gap:6px;padding:10px 12px 2px;overflow-x:auto;scrollbar-width:none}
.nav::-webkit-scrollbar{display:none}
.navbtn{flex:1 0 auto;min-width:72px;padding:9px 11px;border-radius:13px;border:1px solid rgba(255,255,255,.07);
  background:rgba(255,255,255,.03);color:var(--dim);font-size:11px;font-weight:800;letter-spacing:.4px;cursor:pointer;
  transition:color .2s,border-color .2s,background .2s,transform .15s}
.navbtn:active{transform:scale(.97)}
.navbtn.on{color:#0b0418;border-color:transparent;background:linear-gradient(120deg,var(--neon),#7dd3fc)}
.body{padding:12px 12px 18px}
.panel{display:none}.panel.active{display:block;animation:fade .24s ease both}
@keyframes fade{from{opacity:0;transform:translateY(7px)}to{opacity:1;transform:none}}
.sec{margin-bottom:12px;padding:13px;border-radius:18px;background:var(--panel2);border:1px solid rgba(168,85,247,.18);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.04)}
.sec-h{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:9px}
.sec-t{font-size:12px;font-weight:800;letter-spacing:.5px;color:#eadcff}
.sec-tag{font-size:9px;letter-spacing:1.6px;text-transform:uppercase;color:var(--aqua);border:1px solid rgba(34,211,238,.32);
  border-radius:999px;padding:3px 8px}
.pill{display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border-radius:999px;font-size:10.5px;font-weight:700;
  border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.04);color:#e9defc}
.pill.live{border-color:rgba(52,211,153,.45);color:#c7f9e4;background:rgba(52,211,153,.1)}
.pill.down{border-color:rgba(251,113,133,.45);color:#ffd7de;background:rgba(251,113,133,.1)}
.dot{width:7px;height:7px;border-radius:50%;background:var(--dim);display:inline-block}
.dot.live{background:var(--ok);box-shadow:0 0 0 3px rgba(52,211,153,.16);animation:breathe 2.4s ease-in-out infinite}
.dot.down{background:var(--bad);box-shadow:0 0 0 3px rgba(251,113,133,.16)}
@keyframes breathe{50%{box-shadow:0 0 0 6px rgba(52,211,153,.06)}}
.search input{width:100%;padding:12px 14px;border-radius:15px;border:1px solid rgba(168,85,247,.28);
  background:rgba(255,255,255,.04);color:var(--text);font-size:13px;outline:none;margin-bottom:11px;
  transition:border-color .2s,box-shadow .2s}
.search input:focus{border-color:var(--neon);box-shadow:0 0 0 3px rgba(168,85,247,.14)}
.search input::placeholder{color:#7c7099}
.tabs{display:flex;gap:7px;margin-bottom:11px}
.tab{flex:1;padding:8px 10px;border-radius:13px;border:1px solid rgba(255,255,255,.07);
  background:rgba(255,255,255,.03);color:var(--dim);font-size:11px;font-weight:800;letter-spacing:.4px;cursor:pointer;transition:color .2s,border-color .2s,transform .15s}
.tab:active{transform:scale(.97)}
.tab.on{color:#0b0418;border-color:transparent;background:linear-gradient(120deg,var(--neon),#7dd3fc)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:9px}
.cat{min-height:78px;padding:13px;border-radius:17px;background:linear-gradient(160deg,rgba(168,85,247,.12),rgba(255,255,255,.03));
  border:1px solid rgba(168,85,247,.2);cursor:pointer;transition:transform .18s,border-color .18s,box-shadow .18s}
.cat:active{transform:scale(.97)}
.cat:hover{border-color:rgba(192,132,252,.55);box-shadow:0 0 18px rgba(168,85,247,.16)}
.cat .ic{font-size:17px;margin-bottom:6px}
.cat .n{font-size:12.5px;font-weight:800}
.cat .c{font-size:10px;color:var(--dim);margin-top:4px}
.toolbar{display:flex;align-items:center;gap:8px;margin-bottom:9px}
.back{padding:7px 11px;border-radius:12px;border:1px solid rgba(192,132,252,.35);
  background:rgba(168,85,247,.1);color:var(--neon);font-size:11.5px;font-weight:800;cursor:pointer}
.lt{font-size:12.5px;font-weight:800;color:#eadcff}
.list{display:grid;gap:8px}
.cmd{padding:12px 13px;border-radius:16px;background:rgba(255,255,255,.035);border:1px solid rgba(168,85,247,.18);
  cursor:pointer;transition:border-color .18s,transform .18s,background .18s}
.cmd:active{transform:scale(.985)}
.cmd:hover{border-color:rgba(192,132,252,.5);background:rgba(168,85,247,.08)}
.cmd .row{display:flex;align-items:center;justify-content:space-between;gap:8px}
.cmd .cn{font-size:12.5px;font-weight:800;color:var(--neon);word-break:break-word}
.cmd .copytag{font-size:9px;color:var(--dim);border:1px solid rgba(255,255,255,.1);border-radius:999px;padding:2px 7px;flex:0 0 auto}
.cmd .als{font-size:10px;color:#8f84ad;margin-top:4px;word-break:break-word}
.cmd .desc{font-size:11.5px;color:#c9bfdd;margin-top:6px;line-height:1.45}
.cmd .usage{font-size:10.5px;color:#9fe8f5;margin-top:6px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;word-break:break-word}
.cmd .ex{font-size:10px;color:#8e83aa;margin-top:3px;word-break:break-word}
.empty{text-align:center;color:#7c7099;padding:26px 8px;font-size:12px}
.stats{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
.stat{padding:10px 11px;border-radius:14px;background:rgba(255,255,255,.035);border:1px solid rgba(168,85,247,.14);min-width:0}
.sl{font-size:9px;letter-spacing:1.3px;text-transform:uppercase;color:var(--dim)}
.sv{margin-top:5px;font-size:12px;font-weight:700;color:#f2eaff;word-break:break-word;line-height:1.35}
.mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;color:#d8c9f7}
.about p{font-size:11.5px;line-height:1.65;color:#c9bfdd;margin-bottom:8px}
.about .quote{padding:10px 12px;border-left:2px solid var(--neon);border-radius:0 12px 12px 0;background:rgba(168,85,247,.08);font-size:11px;color:#e6d8ff;white-space:pre-line;line-height:1.7}
.ft{text-align:center;font-size:9px;color:#8a7ea8;letter-spacing:.5px;line-height:1.8;padding:12px 8px 2px;
  white-space:pre-line;border-top:1px solid rgba(168,85,247,.14);margin-top:10px}
.toast{position:fixed;left:50%;bottom:20px;transform:translateX(-50%) translateY(10px);
  background:rgba(10,4,22,.97);border:1px solid rgba(192,132,252,.5);color:#f3edff;padding:9px 15px;border-radius:999px;
  font-size:11px;font-weight:800;opacity:0;pointer-events:none;transition:opacity .2s,transform .2s;z-index:40;max-width:88vw;text-align:center}
.toast.show{opacity:1;transform:translateX(-50%) translateY(0)}
@media (min-width:640px){.body{padding:14px 16px 22px}.hero{padding:24px 20px 18px}.stats{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media (prefers-reduced-motion: reduce){*{animation:none!important;transition:none!important}}
</style>
</head>
<body>
<div class="bg-grid"></div>
<div class="shell">
  <div class="topline"></div>
  <section class="hero">
    <div class="brandbar">
      <div class="logo">${
        botLogoSrc
          ? `<img src="${botLogoSrc}" alt="logo" onerror="this.parentNode.innerHTML='<span class=lg>AM</span>'"/>`
          : '<span class="lg">AM</span>'
      }</div>
      <div>
        <div class="bn">${safeBot}</div>
        <div class="bs">Anime · Dark · Premium</div>
      </div>
    </div>
    ${banner ? `<div class="banner"><img src="${banner}" alt="banner" onerror="this.parentNode.remove()"/></div>` : ''}
    <div class="ring"><div class="av">
      <div class="fb" id="fb"${hasAvatar ? ' style="display:none"' : ''}>${esc(initial)}</div>
      ${
        hasAvatar
          ? `<img id="avi" src="${avatarSrc}" alt="avatar" onerror="this.remove();var f=document.getElementById('fb');if(f)f.style.display='flex'"/>`
          : ''
      }
    </div></div>
    <div class="name">${safeUser}</div>
    <div class="sub">${safeStatus}</div>
    <div class="meta">ID <code>${safeUid}</code> · <b id="tot">${total}</b> cmds · <code>${safePrefix}</code> · ${categoryCount} categories</div>
  </section>

  <nav class="nav" aria-label="Menu sections">
    <button type="button" class="navbtn on" id="navHome">Home</button>
    <button type="button" class="navbtn" id="navCmds">Commands</button>
    <button type="button" class="navbtn" id="navStatus">Status</button>
    <button type="button" class="navbtn" id="navAbout">About</button>
  </nav>

  <div class="body">
    <section id="panelHome" class="panel active">
      <div class="sec">
        <div class="sec-h"><div class="sec-t">Live status</div><span class="sec-tag">Snapshot</span></div>
        <div class="stats">
          <div class="stat"><div class="sl">Service</div><div class="sv"><span class="pill ${statusClass}"><i class="dot ${statusClass}"></i>${esc(statusWord)}</span></div></div>
          <div class="stat"><div class="sl">Connected sockets</div><div class="sv"><span id="homeSockets">${esc(socketsText)}</span></div></div>
          <div class="stat"><div class="sl">Uptime</div><div class="sv"><span id="homeUptime">${esc(uptimeText)}</span></div></div>
          <div class="stat"><div class="sl">Commands</div><div class="sv">${esc(String(total))}</div></div>
        </div>
      </div>
      <div class="sec">
        <div class="sec-h"><div class="sec-t">Categories</div><span class="sec-tag">${categoryCount} groups</span></div>
        <div class="grid" id="grid"></div>
      </div>
    </section>

    <section id="panelCmds" class="panel">
      <div class="search"><input id="q" type="search" placeholder="Search commands, aliases or descriptions..." autocomplete="off" aria-label="Search commands"/></div>
      <div class="tabs">
        <button type="button" class="tab on" id="tabAll">All commands</button>
        <button type="button" class="tab" id="tabCats">Categories</button>
      </div>
      <div id="catView" class="panel"><div class="grid" id="grid2"></div></div>
      <div id="listView" class="panel active">
        <div class="toolbar"><button type="button" class="back" id="back" style="display:none">← Back</button><div class="lt" id="listTitle">All commands</div></div>
        <div class="list" id="cmds"></div>
      </div>
    </section>

    <section id="panelStatus" class="panel">
      <div class="sec">
        <div class="sec-h"><div class="sec-t">Bot &amp; server status</div><span class="sec-tag">Live snapshot</span></div>
        <div class="stats" id="serverStats">${statusRows}</div>
      </div>
      <div class="sec">
        <div class="sec-h"><div class="sec-t">WhatsApp connection</div><span class="sec-tag">Baileys</span></div>
        <div class="stats">
          <div class="stat"><div class="sl">Bot number</div><div class="sv mono">${esc(botNumberText)}</div></div>
          <div class="stat"><div class="sl">Active sockets</div><div class="sv"><b>${esc(socketsText)}</b></div></div>
          <div class="stat"><div class="sl">Socket numbers</div><div class="sv mono">${esc(socketIdsText)}</div></div>
        </div>
      </div>
    </section>

    <section id="panelAbout" class="panel">
      <div class="sec about">
        <div class="sec-h"><div class="sec-t">About ${safeBot}</div><span class="sec-tag">${esc(status.version || 'v2')}</span></div>
        <p>${safeBot} is a multi-device WhatsApp bot built on Baileys. It brings downloads, AI tools, group management, media editing, search and owner utilities into one premium dark-purple experience.</p>
        <p>Every figure on this page is read from the running bot: registered commands, categories, live sockets, uptime, memory and server details. Nothing is invented.</p>
        <div class="stats" style="margin-bottom:10px">
          <div class="stat"><div class="sl">Commands</div><div class="sv">${esc(String(total))}</div></div>
          <div class="stat"><div class="sl">Categories</div><div class="sv">${categoryCount}</div></div>
          <div class="stat"><div class="sl">Prefix</div><div class="sv mono">${safePrefix}</div></div>
        </div>
        <div class="quote">${footerHtml}</div>
      </div>
    </section>

    <div class="ft">${footerHtml}</div>
  </div>
</div>
<div class="toast" id="toast">Copied</div>
<script>
const DATA=${safeJson};
const PREFIX=${JSON.stringify(rawPrefix)};
const LIVE=${liveJson};
(function(){
  'use strict';
  var grid=document.getElementById('grid'),grid2=document.getElementById('grid2');
  var cmds=document.getElementById('cmds'),listTitle=document.getElementById('listTitle');
  var catView=document.getElementById('catView'),listView=document.getElementById('listView');
  var q=document.getElementById('q'),toast=document.getElementById('toast');
  var tabAll=document.getElementById('tabAll'),tabCats=document.getElementById('tabCats'),back=document.getElementById('back');
  var cats=DATA.categories||{},byCat=DATA.byCategory||{},all=DATA.all||[];
  var navs={home:document.getElementById('navHome'),cmds:document.getElementById('navCmds'),status:document.getElementById('navStatus'),about:document.getElementById('navAbout')};
  var panels={home:document.getElementById('panelHome'),cmds:document.getElementById('panelCmds'),status:document.getElementById('panelStatus'),about:document.getElementById('panelAbout')};
  var currentCat=null;
  function toastMsg(m){toast.textContent=m;toast.classList.add('show');setTimeout(function(){toast.classList.remove('show')},1500)}
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(m){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]})}
  function copyCmd(name){
    var t=PREFIX+name;
    function legacyCopy(){
      var input=document.createElement('textarea');
      input.value=t;input.setAttribute('readonly','');input.style.position='fixed';input.style.opacity='0';
      document.body.appendChild(input);input.select();
      var copied=false;
      try{copied=document.execCommand('copy')}catch(e){}
      input.remove();
      toastMsg(copied?'Copied '+t:'Select and copy '+t);
    }
    if(navigator.clipboard&&navigator.clipboard.writeText){
      navigator.clipboard.writeText(t).then(function(){toastMsg('Copied '+t)},legacyCopy);
    }else{legacyCopy()}
  }
  function match(c,f){
    f=f.toLowerCase();
    if(String(c.name||'').toLowerCase().indexOf(f)>=0)return true;
    if(String(c.description||'').toLowerCase().indexOf(f)>=0)return true;
    return (Array.isArray(c.aliases)?c.aliases:[]).some(function(a){return String(a).toLowerCase().indexOf(f)>=0});
  }
  function categoryIcon(name){
    var icons={AI:'🤖',Anime:'🎌',Downloads:'📥',Editing:'✏️',Effects:'✨',General:'📋',Groups:'👥',Owner:'👑',Privacy:'🔒',Reactions:'💬',Search:'🔍',Settings:'⚙️',Utils:'🛠️',Coding:'💻',Other:'📦'};
    return icons[name]||'✦';
  }
  function renderGrid(target,filter){
    target.innerHTML='';var shown=0;
    Object.keys(cats).sort().forEach(function(k){
      var items=(Array.isArray(byCat[k])?byCat[k]:[]).filter(function(c){return !filter||match(c,filter)});
      if(!items.length&&filter)return;
      var n=Number(cats[k]);var count=filter?items.length:(isFinite(n)?n:items.length);
      if(!count)return;shown++;
      var el=document.createElement('div');el.className='cat';
      el.innerHTML='<div class="ic">'+categoryIcon(k)+'</div><div class="n">'+esc(k)+'</div><div class="c">'+count+' command'+(count===1?'':'s')+'</div>';
      el.onclick=function(){openCat(k,filter)};
      target.appendChild(el);
    });
    if(!shown)target.innerHTML='<div class="empty">No categories</div>';
  }
  function usageFor(c){
    var d=String(c.description||'');
    var m=d.match(/usage:\\s*([^|\\n]+)/i);
    if(m&&m[1])return m[1].trim().replace(/^\./,PREFIX);
    return PREFIX+c.name;
  }
  function renderCmds(items){
    cmds.innerHTML='';
    if(!items.length){cmds.innerHTML='<div class="empty">No commands</div>';return}
    items.forEach(function(c){
      var el=document.createElement('div');el.className='cmd';
      var als=(Array.isArray(c.aliases)&&c.aliases.length)?'<div class="als">Aliases: '+esc(c.aliases.map(function(a){return PREFIX+a}).join(', '))+'</div>':'';
      var u=usageFor(c);
      var ex=PREFIX+c.name+(u===PREFIX+c.name?' <query>':'');
      el.innerHTML='<div class="row"><div class="cn">'+esc(PREFIX+c.name)+'</div><div class="copytag">Tap to copy</div></div>'+als+'<div class="desc">'+esc(c.description||'')+'</div><div class="usage">Usage: '+esc(u)+'</div><div class="ex">Example: '+esc(ex)+'</div>';
      el.onclick=function(){copyCmd(c.name)};
      cmds.appendChild(el);
    });
  }
  function openCat(name,filter){
    currentCat=name;
    catView.classList.remove('active');listView.classList.add('active');
    back.style.display='inline-block';listTitle.textContent=name;
    renderCmds((Array.isArray(byCat[name])?byCat[name]:[]).filter(function(c){return !filter||match(c,filter)}));
    window.scrollTo(0,0);
  }
  function showAll(filter){
    currentCat=null;
    catView.classList.remove('active');listView.classList.add('active');
    back.style.display='none';listTitle.textContent=filter?'Search results':'All commands';
    renderCmds(filter?all.filter(function(c){return match(c,filter)}):all.slice());
  }
  function showCats(filter){
    currentCat=null;
    listView.classList.remove('active');catView.classList.add('active');
    renderGrid(grid2,filter||'');
  }
  function setNav(key){
    Object.keys(navs).forEach(function(k){navs[k].classList.toggle('on',k===key)});
    Object.keys(panels).forEach(function(k){panels[k].classList.toggle('active',k===key)});
    window.scrollTo(0,0);
  }
  navs.home.onclick=function(){setNav('home');renderGrid(grid,'')};
  navs.cmds.onclick=function(){setNav('cmds');var f=q.value.trim();tabAll.classList.add('on');tabCats.classList.remove('on');if(f)showAll(f);else showCats('')};
  navs.status.onclick=function(){setNav('status')};
  navs.about.onclick=function(){setNav('about')};
  tabAll.onclick=function(){tabAll.classList.add('on');tabCats.classList.remove('on');showAll(q.value.trim())};
  tabCats.onclick=function(){tabCats.classList.add('on');tabAll.classList.remove('on');showCats(q.value.trim())};
  back.onclick=function(){renderCmds((Array.isArray(byCat[currentCat])?byCat[currentCat]:[]));back.style.display='inline-block'};
  q.addEventListener('input',function(){
    var f=q.value.trim();
    if(f){tabAll.classList.add('on');tabCats.classList.remove('on');showAll(f)}
    else{showAll('')}
  });
  renderGrid(grid,'');
  renderGrid(grid2,'');
  showAll('');
  back.style.display='none';
  if(LIVE.serviceOnline===false&&document.getElementById('navStatus'))navs.status.classList.add('on');
  var baseUptime=LIVE.uptimeSeconds;
  var baseAt=LIVE.snapshotAt||Date.now();
  function fmtUptime(sec){
    var t=Math.max(0,Math.floor(sec));
    var d=Math.floor(t/86400),h=Math.floor((t%86400)/3600),m=Math.floor((t%3600)/60),s=t%60;
    if(d>0)return d+'d '+h+'h '+m+'m';
    if(h>0)return h+'h '+m+'m';
    if(m>0)return m+'m '+s+'s';
    return s+'s';
  }
  function tick(){
    if(baseUptime==null)return;
    var now=Math.floor(baseUptime+(Date.now()-baseAt)/1000);
    var t=fmtUptime(now);
    var u=document.getElementById('liveUptime');if(u)u.textContent=t;
    var hu=document.getElementById('homeUptime');if(hu)hu.textContent=t;
  }
  if(baseUptime!=null){tick();setInterval(tick,1000)}
  var hs=document.getElementById('homeSockets');if(hs&&LIVE.sockets!=null)hs.textContent=String(LIVE.sockets);
})();
</script>
</body>
</html>`;
}

function formatUptime(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m`;
  return `${total}s`;
}

export default { getMenuHtml };
