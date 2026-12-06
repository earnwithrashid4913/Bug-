/**
 * Database backup / restore — local always, optional GitHub Gist.
 * Uses existing database/config.js read APIs only.
 */
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  getSettings,
  getBannedUsers,
  getBannedGroups,
  getSudoUsers,
  updateSetting,
  banUser,
  addBannedGroup,
  addSudoUser,
} from '../database/config.js';

const BACKUP_DIR = path.resolve(process.cwd(), 'data', 'backups');
const RETAIN = 7;
const INTERVAL_MS = 6 * 60 * 60 * 1000;

let _timer = null;

function deriveKey() {
  const raw =
    process.env.BACKUP_KEY ||
    process.env.BOT_NUMBER ||
    process.env.OWNER_NUMBER ||
    'anime-md-default-backup-key';
  return crypto.createHash('sha256').update(String(raw)).digest();
}

function encrypt(plainUtf8) {
  const key = deriveKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(plainUtf8, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, enc]).toString('base64');
}

function decrypt(b64) {
  const buf = Buffer.from(b64, 'base64');
  const iv = buf.subarray(0, 12);
  const tag = buf.subarray(12, 28);
  const data = buf.subarray(28);
  const key = deriveKey();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}

async function collectPayload() {
  const [settings, bannedUsers, bannedGroups, sudoUsers] = await Promise.all([
    getSettings().catch(() => ({})),
    getBannedUsers().catch(() => []),
    getBannedGroups().catch(() => []),
    getSudoUsers().catch(() => []),
  ]);
  // Best-effort LID map from JSON sidecar if present
  let lid_phone = {};
  try {
    const jsonPath = path.resolve(process.cwd(), 'data', 'toxic-db.json');
    if (fs.existsSync(jsonPath)) {
      const j = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
      if (j?.lid_phone && typeof j.lid_phone === 'object') lid_phone = j.lid_phone;
    }
  } catch {}
  return {
    version: 1,
    createdAt: new Date().toISOString(),
    settings,
    bannedUsers,
    bannedGroups,
    sudoUsers,
    lid_phone,
  };
}

function ensureDir() {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

function pruneOld() {
  try {
    const files = fs
      .readdirSync(BACKUP_DIR)
      .filter((f) => f.startsWith('db-') && f.endsWith('.json'))
      .map((f) => ({ f, t: fs.statSync(path.join(BACKUP_DIR, f)).mtimeMs }))
      .sort((a, b) => b.t - a.t);
    for (const extra of files.slice(RETAIN)) {
      try {
        fs.unlinkSync(path.join(BACKUP_DIR, extra.f));
      } catch {}
    }
  } catch {}
}

async function writeLocal(encryptedBlob, meta) {
  ensureDir();
  const name = `db-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
  const full = path.join(BACKUP_DIR, name);
  const body = JSON.stringify({ meta, blob: encryptedBlob }, null, 2);
  fs.writeFileSync(full, body, 'utf8');
  pruneOld();
  return full;
}

async function writeGist(encryptedBlob, meta) {
  const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
  if (!token) return null;
  const gistId = process.env.GIST_ID || process.env.BACKUP_GIST_ID;
  const filename = 'anime-md-backup.json';
  const content = JSON.stringify({ meta, blob: encryptedBlob });
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
    'User-Agent': 'Anime-MD-Backup',
  };
  if (gistId) {
    const r = await fetch(`https://api.github.com/gists/${gistId}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ files: { [filename]: { content } } }),
    });
    if (!r.ok) throw new Error(`Gist PATCH ${r.status}`);
    return `gist:${gistId}`;
  }
  const r = await fetch('https://api.github.com/gists', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      description: 'Anime-MD DB backup',
      public: false,
      files: { [filename]: { content } },
    }),
  });
  if (!r.ok) throw new Error(`Gist POST ${r.status}`);
  const j = await r.json();
  return `gist:${j.id}`;
}

export async function backupNow() {
  try {
    const payload = await collectPayload();
    const encrypted = encrypt(JSON.stringify(payload));
    const meta = { createdAt: payload.createdAt, version: payload.version };
    let localPath = null;
    try {
      localPath = await writeLocal(encrypted, meta);
    } catch (e) {
      console.log('[Backup] ⚠️ Failed: local write —', e.message);
    }
    let gistRef = null;
    try {
      gistRef = await writeGist(encrypted, meta);
    } catch (e) {
      console.log('[Backup] ⚠️ Failed: gist —', e.message);
    }
    if (!localPath && !gistRef) {
      console.log('[Backup] ⚠️ Failed: no local path and no Gist token');
      return { ok: false };
    }
    console.log('[Backup] ✅ Saved', localPath || '', gistRef || '');
    return { ok: true, localPath, gistRef };
  } catch (e) {
    console.log('[Backup] ⚠️ Failed:', e.message);
    return { ok: false, error: e.message };
  }
}

export async function restoreFromGist() {
  try {
    let encrypted = null;
    // Prefer newest local
    try {
      ensureDir();
      const files = fs
        .readdirSync(BACKUP_DIR)
        .filter((f) => f.startsWith('db-') && f.endsWith('.json'))
        .map((f) => ({ f, t: fs.statSync(path.join(BACKUP_DIR, f)).mtimeMs }))
        .sort((a, b) => b.t - a.t);
      if (files[0]) {
        const raw = JSON.parse(fs.readFileSync(path.join(BACKUP_DIR, files[0].f), 'utf8'));
        encrypted = raw.blob;
      }
    } catch {}

    if (!encrypted) {
      const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
      const gistId = process.env.GIST_ID || process.env.BACKUP_GIST_ID;
      if (token && gistId) {
        const r = await fetch(`https://api.github.com/gists/${gistId}`, {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/vnd.github+json',
            'User-Agent': 'Anime-MD-Backup',
          },
        });
        if (r.ok) {
          const j = await r.json();
          const file = j.files?.['anime-md-backup.json'];
          if (file?.content) {
            const parsed = JSON.parse(file.content);
            encrypted = parsed.blob;
          }
        }
      }
    }

    if (!encrypted) {
      console.log('[Backup] ⚠️ restore: no backup found');
      return false;
    }

    const payload = JSON.parse(decrypt(encrypted));
    if (payload.settings && typeof payload.settings === 'object') {
      for (const [k, v] of Object.entries(payload.settings)) {
        try {
          await updateSetting(k, v);
        } catch {}
      }
    }
    if (Array.isArray(payload.bannedUsers)) {
      for (const u of payload.bannedUsers) {
        try {
          await banUser(u);
        } catch {}
      }
    }
    if (Array.isArray(payload.bannedGroups)) {
      for (const g of payload.bannedGroups) {
        try {
          await addBannedGroup(g);
        } catch {}
      }
    }
    if (Array.isArray(payload.sudoUsers)) {
      for (const u of payload.sudoUsers) {
        try {
          await addSudoUser(u);
        } catch {}
      }
    }
    // lid_phone merge into JSON store if present
    if (payload.lid_phone && typeof payload.lid_phone === 'object') {
      try {
        const jsonPath = path.resolve(process.cwd(), 'data', 'toxic-db.json');
        let j = {};
        if (fs.existsSync(jsonPath)) j = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
        j.lid_phone = { ...(j.lid_phone || {}), ...payload.lid_phone };
        fs.mkdirSync(path.dirname(jsonPath), { recursive: true });
        fs.writeFileSync(jsonPath, JSON.stringify(j, null, 2));
      } catch {}
    }
    console.log('[Backup] ✅ Restored from backup', payload.createdAt || '');
    return true;
  } catch (e) {
    console.log('[Backup] ⚠️ restore failed:', e.message);
    return false;
  }
}

export function startBackupInterval() {
  if (_timer) return;
  // initial delayed backup (don't block boot)
  setTimeout(() => {
    backupNow().catch(() => {});
  }, 30_000);
  _timer = setInterval(() => {
    backupNow().catch(() => {});
  }, INTERVAL_MS);
  if (typeof _timer.unref === 'function') _timer.unref();
  console.log('[Backup] interval started (6h)');
}

export function stopBackupInterval() {
  if (_timer) {
    clearInterval(_timer);
    _timer = null;
  }
}

export default { restoreFromGist, startBackupInterval, backupNow, stopBackupInterval };
