// Live status for the ANIME-MD dashboard.
const statusDot = document.getElementById('statusDot');
const statusText = document.getElementById('statusText');
const statStatus = document.getElementById('statStatus');
const statUptime = document.getElementById('statUptime');
const statBot = document.getElementById('statBot');
const statPrefix = document.getElementById('statPrefix');
const statSockets = document.getElementById('statSockets');

document.getElementById('year').textContent = String(new Date().getFullYear());

function setStatus(mode, label) {
  if (!statusDot || !statusText) return;
  statusDot.className = 'dot' + (mode === 'live' ? ' live' : mode === 'down' ? ' down' : '');
  statusText.textContent = label;
  if (statStatus) statStatus.textContent = mode === 'live' ? 'Online' : mode === 'down' ? 'Offline' : 'Unknown';
}

function formatUptime(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

async function refreshStatus() {
  try {
    const res = await fetch('/health', { cache: 'no-store' });
    if (!res.ok) throw new Error('bad status ' + res.status);
    const data = await res.json();
    const sockets = Math.max(0, Number(data.sockets) || 0);
    setStatus('live', `Service online · ${sockets} socket${sockets === 1 ? '' : 's'}`);
    if (statUptime) statUptime.textContent = formatUptime(data.uptime);
    if (statSockets) statSockets.textContent = String(sockets);
  } catch {
    setStatus('down', 'Server offline');
    if (statUptime) statUptime.textContent = '—';
    if (statSockets) statSockets.textContent = '—';
  }
}

async function loadSettings() {
  try {
    const res = await fetch('/settings.js', { cache: 'no-store' });
    if (!res.ok) return;
    const raw = await res.text();
    const json = raw.replace(/^\s*(module\.exports|export default)\s*=\s*/, '').trim().replace(/;?\s*$/, '');
    const settings = JSON.parse(json);
    if (settings.botname && statBot) statBot.textContent = settings.botname;
    if (settings.prefix && statPrefix) statPrefix.textContent = settings.prefix;
  } catch {
    /* settings endpoint is optional */
  }
}

refreshStatus();
loadSettings();
setInterval(refreshStatus, 15000);
