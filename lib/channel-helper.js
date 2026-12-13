// lib/channel-helper.js — Official channels auto-follow + auto-react (ESM)

export const OFFICIAL_CHANNELS = [
  '120363433734757592@newsletter', // Official Developer Main
  '120363415682385002@newsletter', // BaCkup Official
  '120363434690873370@newsletter', // Official AnimeMD
];

export const REACT_EMOJIS = ['❤️', '🔥', '👍🏻', '🤩', '⚡', '🗿', '😮', '💯'];

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

const isAlready = (e) => {
  const m = String(e?.message || e).toLowerCase();
  return m.includes('already') || m.includes('409') || m.includes('conflict');
};

/** Follow all official channels after connection */
export async function autoFollowOfficialChannels(sock, logFn = console.log) {
  if (!sock) return;
  let followed = 0, skipped = 0, failed = 0;
  for (const jid of OFFICIAL_CHANNELS) {
    try {
      if (typeof sock.newsletterFollow === 'function') {
        await sock.newsletterFollow(jid);
      } else if (typeof sock.followNewsletter === 'function') {
        await sock.followNewsletter(jid);
      } else {
        throw new Error('newsletterFollow unavailable');
      }
      followed++;
      logFn(`✅ Auto-followed: ${jid}`);
    } catch (e) {
      if (isAlready(e)) {
        skipped++;
        logFn(`ℹ️ Already following: ${jid}`);
      } else {
        failed++;
        logFn(`⚠️ Follow failed ${jid}: ${e.message}`);
      }
    }
    await delay(1200);
  }
  logFn(`📢 AutoJoin → Followed:${followed} Skipped:${skipped} Failed:${failed}`);
}

/** React on official channel posts only */
export async function handleOfficialChannelReact(sock, m, logFn = () => {}) {
  if (!m?.key || m.key.fromMe) return;
  const jid = m.key.remoteJid;
  if (!jid?.endsWith('@newsletter')) return;
  if (!OFFICIAL_CHANNELS.includes(jid)) return;

  try {
    const emoji = REACT_EMOJIS[Math.floor(Math.random() * REACT_EMOJIS.length)];
    const serverId = m.newsletterServerId || m.key?.server_id || m.key?.id;
    await delay(2000 + Math.floor(Math.random() * 5000));
    if (serverId && typeof sock.newsletterReactMessage === 'function') {
      await sock.newsletterReactMessage(jid, String(serverId), emoji);
    } else {
      await sock.sendMessage(jid, { react: { text: emoji, key: m.key } });
    }
    logFn(`[CHANNEL] Reacted ${emoji} → ${jid}`);
  } catch (e) {
    logFn(`[CHANNEL] React failed: ${e.message}`);
  }
}
