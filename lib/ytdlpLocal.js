/**
 * Local yt-dlp media pipeline for ANIME-MD.
 * - Uses user-supplied, authorized Netscape cookies (never hardcoded, never logged).
 * - Downloads locally (no public download API as primary path).
 * - Normalizes audio to AAC/M4A and video to H.264 + AAC MP4 for WhatsApp.
 * - Validates every output file and always cleans temporary directories.
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { createRequire } from 'module';
import { execFile, execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import { getProxy, markBad } from './proxyPool.js';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, '..');
const isWin = process.platform === 'win32';
const exeName = isWin ? 'yt-dlp.exe' : 'yt-dlp';
const binDir = path.join(rootDir, 'database', 'bin');
const localBin = path.join(binDir, exeName);
const RELEASE = 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/';

export const AUDIO_MAX_BYTES = 50 * 1024 * 1024;
export const VIDEO_MAX_BYTES = 80 * 1024 * 1024;
const VIDEO_FORMAT =
  'bv*[height<=720][vcodec^=avc1]+ba[acodec^=mp4a]/bv*[height<=720][ext=mp4]+ba[ext=m4a]/b[height<=720][ext=mp4]/b[height<=720]/b';

let resolved = null;
let resolving = null;
let ffmpegPathCache;

// ── Cookies ─────────────────────────────────────────────────────────────────

function parseNetscapeCookies(raw) {
  let valid = 0;
  let expired = 0;
  const now = Math.floor(Date.now() / 1000);
  for (const line of String(raw || '').split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const parts = t.includes('\t') ? t.split('\t') : t.split(/\s+/);
    if (parts.length < 7) continue;
    const name = parts[5];
    if (!name) continue;
    valid++;
    const exp = Number(parts[4]) || 0;
    if (exp > 0 && exp < now) expired++;
  }
  return { valid, expired };
}

/**
 * Resolve and validate the cookies file. Path precedence:
 * explicit argument → YTDLP_COOKIES_FILE → COOKIES_FILE → COOKIES_PATH →
 * <project>/cookies.txt → <cwd>/cookies.txt.
 * Returns metadata only; cookie values never leave this module or reach logs.
 */
export function resolveCookiesFile(explicitPath) {
  const envPath = String(
    process.env.YTDLP_COOKIES_FILE || process.env.COOKIES_FILE || process.env.COOKIES_PATH || ''
  ).trim();
  const explicit = explicitPath ? String(explicitPath).trim() : '';
  const wanted = explicit || envPath;
  const defaults = [path.join(rootDir, 'cookies.txt'), path.join(process.cwd(), 'cookies.txt')];
  const candidate = wanted || defaults.find((p) => fs.existsSync(p)) || defaults[0];
  const required = Boolean(wanted);

  if (!fs.existsSync(candidate)) {
    return {
      path: candidate,
      found: false,
      valid: false,
      required,
      cookieCount: 0,
      expiredCount: 0,
      error: required
        ? `Cookies file not found: ${candidate}`
        : `No cookies.txt found at ${candidate}. YouTube may ask for sign-in.`,
    };
  }
  let stat;
  try {
    stat = fs.statSync(candidate);
  } catch {
    return { path: candidate, found: false, valid: false, required, cookieCount: 0, expiredCount: 0, error: `Cookies file is not readable: ${candidate}` };
  }
  if (!stat.isFile() || stat.size === 0) {
    return { path: candidate, found: false, valid: false, required, cookieCount: 0, expiredCount: 0, error: `Cookies file is empty: ${candidate}` };
  }
  let raw = '';
  try {
    raw = fs.readFileSync(candidate, 'utf8');
  } catch {
    return { path: candidate, found: false, valid: false, required, cookieCount: 0, expiredCount: 0, error: `Cookies file could not be read: ${candidate}` };
  }
  const { valid, expired } = parseNetscapeCookies(raw);
  if (!valid) {
    return {
      path: candidate,
      found: true,
      valid: false,
      required,
      cookieCount: 0,
      expiredCount: 0,
      error: `Cookies file is invalid: no Netscape cookie lines found in ${candidate}`,
    };
  }
  if (expired >= valid) {
    return {
      path: candidate,
      found: true,
      valid: false,
      required,
      cookieCount: valid,
      expiredCount: expired,
      error: `Cookies file has expired (${expired}/${valid} cookies expired): ${candidate}`,
    };
  }
  return { path: candidate, found: true, valid: true, required, cookieCount: valid, expiredCount: expired, error: null };
}

/** Public status summary — safe to show to operators. */
export function getCookieStatus() {
  const c = resolveCookiesFile();
  return {
    file: c.path,
    found: c.found,
    valid: c.valid,
    required: c.required,
    cookieCount: c.cookieCount,
    expiredCount: c.expiredCount,
    error: c.error,
  };
}

// ── Error classification ───────────────────────────────────────────────────

export function classifyMediaError(err) {
  const msg = String((err && (err.stderr || err.message)) || err || '');
  const lower = msg.toLowerCase();
  if (err?.code && typeof err.code === 'string') return { code: err.code, message: msg };
  if (/cookies file|use --cookies|cookies are no longer valid|sign in to confirm|not a bot|login required|age-restricted|members-only|private video|http (401|403)|confirm you.re not a bot/.test(lower)) {
    return {
      code: 'COOKIES_OR_AUTH',
      message: 'YouTube blocked the download (sign-in or expired cookies). Put a fresh authorized cookies.txt in the project root or set YTDLP_COOKIES_FILE.',
    };
  }
  if (/video unavailable|this video is unavailable|removed|deleted|does not exist|not found|http 404|no video formats/.test(lower)) {
    return { code: 'MEDIA_UNAVAILABLE', message: 'This media is unavailable, removed or region blocked.' };
  }
  if (/timed? ?out|timeout|socket|network|econn|enotfound|getaddrinfo|fetch failed|temporary failure/.test(lower)) {
    return { code: 'NETWORK_TIMEOUT', message: 'Network timeout while downloading the media. Please try again.' };
  }
  if (/unsupported|requested format|format is not available|no video format/.test(lower)) {
    return { code: 'UNSUPPORTED_FORMAT', message: 'The requested media format is not supported.' };
  }
  if (/max-filesize|too large|exceeds|file is larger|larger than/.test(lower)) {
    return { code: 'FILE_TOO_LARGE', message: 'The media exceeds the allowed file size for WhatsApp.' };
  }
  if (/yt-dlp unavailable|auto-download failed|python3 missing/.test(lower)) {
    return { code: 'DOWNLOADER_UNAVAILABLE', message: 'The local yt-dlp downloader is not available on this server.' };
  }
  if (/ffmpeg/.test(lower)) {
    return { code: 'FFMPEG_UNAVAILABLE', message: 'FFmpeg could not process the media on this server.' };
  }
  return { code: 'DOWNLOAD_FAILED', message: 'The download could not be completed. Please try again.' };
}

export function friendlyMediaError(err) {
  const info = classifyMediaError(err);
  const e = new Error(info.message);
  e.code = info.code;
  e.cause = err;
  return e;
}

// ── yt-dlp binary ──────────────────────────────────────────────────────────

function tryRun(cmd, pre = []) {
  try {
    execFileSync(cmd, [...pre, '--version'], { stdio: 'ignore', timeout: 25000 });
    return true;
  } catch (_) {
    return false;
  }
}

function pythonCmd() {
  for (const c of ['python3', 'python']) {
    try {
      execFileSync(c, ['--version'], { stdio: 'ignore', timeout: 10000 });
      return c;
    } catch (_) {}
  }
  return null;
}

function assetCandidates() {
  const list = [];
  if (isWin) list.push({ asset: 'yt-dlp.exe', zipapp: false });
  else if (process.platform === 'darwin') list.push({ asset: 'yt-dlp_macos', zipapp: false });
  else if (process.platform === 'linux') {
    if (process.arch === 'x64') list.push({ asset: 'yt-dlp_linux', zipapp: false });
    else if (process.arch === 'arm64') list.push({ asset: 'yt-dlp_linux_aarch64', zipapp: false });
  }
  if (!isWin) list.push({ asset: 'yt-dlp', zipapp: true });
  return list;
}

async function downloadTo(url, dest) {
  const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(180000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 100000) throw new Error('downloaded file too small');
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, buf);
  if (!isWin) fs.chmodSync(dest, 0o755);
}

export async function resolveBinary() {
  if (resolved) return resolved;
  if (resolving) return resolving;
  resolving = (async () => {
    const py = pythonCmd();
    const tests = [];
    if (process.env.YTDLP_BIN) tests.push({ cmd: process.env.YTDLP_BIN, pre: [] });
    if (fs.existsSync(localBin)) {
      tests.push({ cmd: localBin, pre: [] });
      if (py) tests.push({ cmd: py, pre: [localBin] });
    }
    tests.push({ cmd: 'yt-dlp', pre: [] });
    for (const t of tests) {
      if (tryRun(t.cmd, t.pre)) return (resolved = t);
    }
    const errs = [];
    for (const c of assetCandidates()) {
      if (c.zipapp && !py) {
        errs.push('python3 missing (needed for yt-dlp zipapp)');
        continue;
      }
      try {
        console.log(`[YTDLP] downloading ${c.asset} from GitHub...`);
        await downloadTo(RELEASE + c.asset, localBin);
        const t = c.zipapp ? { cmd: py, pre: [localBin] } : { cmd: localBin, pre: [] };
        if (tryRun(t.cmd, t.pre)) {
          console.log('[YTDLP] ready:', localBin);
          return (resolved = t);
        }
        errs.push(`${c.asset} downloaded but will not run`);
      } catch (e) {
        errs.push(`${c.asset}: ${e.message}`);
      }
    }
    throw new Error(`yt-dlp unavailable and auto-download failed (${errs.join('; ') || 'no candidates'})`);
  })();
  try {
    return await resolving;
  } finally {
    resolving = null;
  }
}

// Exposed for tests / callers that supplied YTDLP_BIN after load.
export function resetBinaryCache() {
  resolved = null;
  resolving = null;
}

// ── FFmpeg ─────────────────────────────────────────────────────────────────

export function resolveFfmpegPath() {
  if (ffmpegPathCache !== undefined) return ffmpegPathCache;
  const candidates = [];
  if (process.env.FFMPEG_BIN) candidates.push(process.env.FFMPEG_BIN);
  if (process.env.FFMPEG_PATH) candidates.push(process.env.FFMPEG_PATH);
  try {
    const installer = require('@ffmpeg-installer/ffmpeg');
    if (installer?.path) candidates.push(installer.path);
  } catch {}
  candidates.push('ffmpeg');
  for (const c of candidates) {
    try {
      execFileSync(c, ['-version'], { stdio: 'ignore', timeout: 15000 });
      ffmpegPathCache = c;
      return c;
    } catch {}
  }
  throw new Error('ffmpeg unavailable: install FFmpeg or @ffmpeg-installer/ffmpeg');
}

export function resetFfmpegCache() {
  ffmpegPathCache = undefined;
}

function runFfmpeg(args, timeout = 240000) {
  const bin = resolveFfmpegPath();
  return new Promise((resolve, reject) => {
    execFile(
      bin,
      ['-y', '-hide_banner', '-loglevel', 'error', ...args],
      { timeout, maxBuffer: 32 * 1024 * 1024 },
      (err, stdout, stderr) => {
        if (err) {
          const detail = String(stderr || err.message || 'ffmpeg failed').trim().split('\n').slice(-2).join(' ').slice(0, 220);
          return reject(new Error(`ffmpeg failed: ${detail}`));
        }
        resolve({ stdout, stderr });
      }
    );
  });
}

async function verifyMedia(file) {
  if (!fs.existsSync(file)) throw new Error('ffmpeg output file missing');
  const size = fs.statSync(file).size;
  if (!size || size < 512) throw new Error('ffmpeg output file is empty');
  await runFfmpeg(['-i', file, '-f', 'null', '-'], 120000);
  return size;
}

/** Normalize any audio input to a WhatsApp-friendly AAC/M4A file. */
export async function normalizeAudioToWhatsApp(input, dir) {
  const outM4a = path.join(dir, 'whatsapp-audio.m4a');
  try {
    await runFfmpeg([
      '-i', input, '-vn', '-map', '0:a:0',
      '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2',
      '-movflags', '+faststart', outM4a,
    ]);
    await verifyMedia(outM4a);
    return { path: outM4a, mimetype: 'audio/mp4', ext: 'm4a' };
  } catch (firstErr) {
    const outMp3 = path.join(dir, 'whatsapp-audio.mp3');
    try {
      await runFfmpeg([
        '-i', input, '-vn', '-map', '0:a:0',
        '-c:a', 'libmp3lame', '-b:a', '128k', '-ar', '44100', '-ac', '2', outMp3,
      ]);
      await verifyMedia(outMp3);
      return { path: outMp3, mimetype: 'audio/mpeg', ext: 'mp3' };
    } catch (_) {
      throw firstErr;
    }
  }
}

/** Normalize any video input to WhatsApp-compatible H.264 + AAC MP4. */
export async function normalizeVideoToWhatsApp(input, dir) {
  const out = path.join(dir, 'whatsapp-video.mp4');
  await runFfmpeg([
    '-i', input,
    '-map', '0:v:0', '-map', '0:a:0?',
    '-c:v', 'libx264', '-preset', 'veryfast', '-profile:v', 'main', '-level', '4.0',
    '-pix_fmt', 'yuv420p', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2',
    '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2',
    '-movflags', '+faststart', '-max_muxing_queue_size', '1024',
    out,
  ]);
  await verifyMedia(out);
  const fd = fs.openSync(out, 'r');
  try {
    const head = Buffer.alloc(12);
    fs.readSync(fd, head, 0, 12, 0);
    if (!head.includes(Buffer.from('ftyp'))) throw new Error('ffmpeg output is not an MP4 container');
  } finally {
    fs.closeSync(fd);
  }
  return { path: out, mimetype: 'video/mp4', ext: 'mp4' };
}

// ── yt-dlp runner ──────────────────────────────────────────────────────────

function describeError(e) {
  const raw = String((e && (e.stderr || e.message)) || '');
  const lines = raw.trim().split('\n').filter(Boolean);
  const parts = [];
  if (lines.length) parts.push(lines.slice(-2).join(' ').slice(0, 220));
  if (e?.code != null && typeof e.code === 'number') parts.push(`exit=${e.code}`);
  return parts.join(' ') || 'failed without an error message';
}

async function withTempDir(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'anime-ytdlp-'));
  try {
    return await fn(dir);
  } finally {
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  }
}

function isYoutubeTarget(target) {
  return /youtu\.?be|youtube\.com|ytsearch/i.test(String(target || ''));
}

async function run(target, dir, extraArgs, { json = true, cookiesFile } = {}) {
  const bin = await resolveBinary();
  const cookies = resolveCookiesFile(cookiesFile);
  if (cookies.required && !cookies.valid) {
    const err = new Error(cookies.error || 'Cookies file is missing or invalid.');
    err.code = cookies.found ? 'COOKIE_FILE_INVALID' : 'COOKIE_FILE_MISSING';
    throw err;
  }
  let ffmpegPath = null;
  try { ffmpegPath = resolveFfmpegPath(); } catch {}

  const baseArgs = [
    ...bin.pre,
    '--no-warnings',
    '--no-check-certificates',
    '--socket-timeout', '30',
    '--retries', '3',
    '--js-runtimes', 'node',
    '--no-playlist',
    '--quiet',
    '--no-simulate',
  ];
  if (cookies.valid) baseArgs.push('--cookies', cookies.path);
  if (ffmpegPath) baseArgs.push('--ffmpeg-location', ffmpegPath);
  if (json) baseArgs.push('--dump-single-json');

  const execOnce = (playerClients, proxy = null) =>
    new Promise((resolve, reject) => {
      const args = [...baseArgs];
      if (playerClients && isYoutubeTarget(target)) {
        args.push('--extractor-args', `youtube:player_client=${playerClients}`);
      }
      if (proxy) args.push('--proxy', proxy);
      args.push(...extraArgs, '--', target);
      execFile(bin.cmd, args, { maxBuffer: 64 * 1024 * 1024, timeout: 240000 }, (err, stdout, stderr) => {
        if (err) {
          err.stderr = stderr;
          const classified = classifyMediaError(err);
          console.error('[YTDLP]', { code: classified.code, message: String(stderr || err.message || '').slice(-300) });
          return reject(err);
        }
        if (!json) return resolve({});
        try {
          resolve(JSON.parse(stdout));
        } catch (_) {
          resolve({});
        }
      });
    });

  const isBotCheck = (e) => /Sign in to confirm|not a bot/i.test(String(e?.message || ''));
  try {
    return await execOnce('default,tv_embedded');
  } catch (e) {
    if (!isBotCheck(e)) throw e;
    try {
      return await execOnce('tv_embedded');
    } catch (e2) {
      if (!isBotCheck(e2)) throw e2;
      let lastError = e2;
      for (let i = 0; i < 2; i++) {
        const proxy = await getProxy().catch(() => null);
        if (!proxy) break;
        try {
          return await execOnce('default,tv_embedded', proxy);
        } catch (e3) {
          markBad(proxy);
          lastError = e3;
          if (!isBotCheck(e3)) break;
        }
      }
      throw lastError;
    }
  }
}

function listFiles(dir) {
  return fs
    .readdirSync(dir)
    .filter((f) => !/\.(part|ytdl|json|temp)$/i.test(f))
    .sort()
    .map((f) => path.join(dir, f));
}

const extOf = (file) => path.extname(file).slice(1).toLowerCase();

// ── Public API ─────────────────────────────────────────────────────────────

export async function ytAudioLocal(url, { cookiesFile } = {}) {
  const target = String(url || '').trim();
  if (!/^https?:\/\//i.test(target) && !/^[A-Za-z0-9_-]{11}$/.test(target)) {
    throw friendlyMediaError(Object.assign(new Error('Unsupported media URL'), { code: 'UNSUPPORTED_FORMAT' }));
  }
  const fullUrl = /^[A-Za-z0-9_-]{11}$/.test(target) ? `https://www.youtube.com/watch?v=${target}` : target;
  try {
    return await withTempDir(async (dir) => {
      const cookies = resolveCookiesFile(cookiesFile);
      if (cookies.required && !cookies.valid) {
        const err = new Error(cookies.error);
        err.code = cookies.found ? 'COOKIE_FILE_INVALID' : 'COOKIE_FILE_MISSING';
        throw err;
      }
      const info = await run(
        fullUrl,
        dir,
        [
          '-o', path.join(dir, 'source.%(ext)s'),
          '-f', 'bestaudio[ext=m4a]/bestaudio[acodec^=mp4a]/bestaudio/best',
          '--max-filesize', '40M',
        ],
        { cookiesFile }
      );
      const files = listFiles(dir);
      if (!files.length) throw new Error('downloaded audio file not found');
      const source = files[0];
      if (fs.statSync(source).size > AUDIO_MAX_BYTES) throw new Error('audio file exceeds max-filesize');
      const normalized = await normalizeAudioToWhatsApp(source, dir);
      const buffer = fs.readFileSync(normalized.path);
      if (!buffer.length) throw new Error('normalized audio is empty');
      return {
        title: info.title || 'YouTube Audio',
        duration: info.duration || 0,
        thumbnail: info.thumbnail || '',
        channel: info.channel || info.uploader || '',
        buffer,
        mimetype: normalized.mimetype,
        ext: normalized.ext,
        provider: 'yt-dlp',
        cookiesUsed: cookies.valid,
      };
    });
  } catch (e) {
    throw friendlyMediaError(e);
  }
}

export async function ytVideoLocal(url, { cookiesFile } = {}) {
  const target = String(url || '').trim();
  if (!/^https?:\/\//i.test(target) && !/^[A-Za-z0-9_-]{11}$/.test(target)) {
    throw friendlyMediaError(Object.assign(new Error('Unsupported media URL'), { code: 'UNSUPPORTED_FORMAT' }));
  }
  const fullUrl = /^[A-Za-z0-9_-]{11}$/.test(target) ? `https://www.youtube.com/watch?v=${target}` : target;
  try {
    return await withTempDir(async (dir) => {
      const cookies = resolveCookiesFile(cookiesFile);
      if (cookies.required && !cookies.valid) {
        const err = new Error(cookies.error);
        err.code = cookies.found ? 'COOKIE_FILE_INVALID' : 'COOKIE_FILE_MISSING';
        throw err;
      }
      const info = await run(
        fullUrl,
        dir,
        [
          '-o', path.join(dir, 'source.%(ext)s'),
          '-f', VIDEO_FORMAT,
          '--merge-output-format', 'mp4',
          '--max-filesize', '75M',
        ],
        { cookiesFile }
      );
      const files = listFiles(dir);
      const source = files.find((f) => ['mp4', 'mkv', 'webm', 'mov'].includes(extOf(f))) || files[0];
      if (!source) throw new Error('downloaded video file not found');
      if (fs.statSync(source).size > VIDEO_MAX_BYTES) throw new Error('video file exceeds max-filesize');
      const normalized = await normalizeVideoToWhatsApp(source, dir);
      const buffer = fs.readFileSync(normalized.path);
      if (!buffer.length) throw new Error('normalized video is empty');
      return {
        title: info.title || 'YouTube Video',
        duration: info.duration || 0,
        thumbnail: info.thumbnail || '',
        channel: info.channel || info.uploader || '',
        buffer,
        mimetype: 'video/mp4',
        ext: 'mp4',
        provider: 'yt-dlp',
        cookiesUsed: cookies.valid,
      };
    });
  } catch (e) {
    throw friendlyMediaError(e);
  }
}

export async function ytSearchLocal(query, limit = 10, { cookiesFile } = {}) {
  const q = String(query || '').trim();
  if (!q) throw new Error('empty search query');
  const n = Math.max(1, Math.min(Number(limit) || 10, 20));
  return withTempDir(async (dir) => {
    const info = await run(`ytsearch${n}:${q}`, dir, ['--flat-playlist', '--skip-download'], { cookiesFile });
    const entries = Array.isArray(info?.entries) ? info.entries : [];
    return entries
      .map((e) => ({
        title: e.title || '',
        author: e.uploader || e.channel || '',
        url: e.url || (e.id ? `https://www.youtube.com/watch?v=${e.id}` : ''),
        duration: Number(e.duration) || 0,
      }))
      .filter((v) => v.url);
  });
}
