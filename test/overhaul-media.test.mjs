// ANIME-MD media pipeline tests (mocked yt-dlp binary, real local FFmpeg).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  resolveCookiesFile,
  classifyMediaError,
  friendlyMediaError,
  resolveFfmpegPath,
  normalizeAudioToWhatsApp,
  normalizeVideoToWhatsApp,
  resetBinaryCache,
  ytAudioLocal,
  ytVideoLocal,
} from '../lib/ytdlpLocal.js';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'anime-test-media-'));
const ffmpeg = resolveFfmpegPath();
const sampleAudio = path.join(tmp, 'sample.m4a');
const sampleVideo = path.join(tmp, 'sample.mp4');
const sampleWav = path.join(tmp, 'sample.wav');

execFileSync(ffmpeg, ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=1', '-c:a', 'aac', sampleAudio]);
execFileSync(ffmpeg, ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc=size=320x240:rate=15:duration=1', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=1', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', sampleVideo]);
execFileSync(ffmpeg, ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=1', '-c:a', 'pcm_s16le', sampleWav]);

const validCookies = path.join(tmp, 'cookies.txt');
fs.writeFileSync(validCookies, `# Netscape HTTP Cookie File\n.youtube.com\tTRUE\t/\tTRUE\t${Math.floor(Date.now() / 1000) + 86400 * 30}\tSID\tfake-cookie-value\n`);
const expiredCookies = path.join(tmp, 'expired-cookies.txt');
fs.writeFileSync(expiredCookies, `# Netscape HTTP Cookie File\n.youtube.com\tTRUE\t/\tTRUE\t1000000000\tSID\told-value\n`);
const invalidCookies = path.join(tmp, 'invalid-cookies.txt');
fs.writeFileSync(invalidCookies, 'this is not a cookie file\njust some text\n');

// ── Cookie validation ──
{
  const ok = resolveCookiesFile(validCookies);
  assert.equal(ok.valid, true, 'valid cookies detected');
  assert.equal(ok.cookieCount, 1);
  assert.ok(!JSON.stringify(ok).includes('fake-cookie-value'), 'cookie value never returned');

  const missing = resolveCookiesFile(path.join(tmp, 'missing.txt'));
  assert.equal(missing.valid, false);
  assert.equal(missing.required, true);
  assert.match(missing.error, /not found/i);

  const bad = resolveCookiesFile(invalidCookies);
  assert.equal(bad.valid, false);
  assert.match(bad.error, /invalid/i);

  const expired = resolveCookiesFile(expiredCookies);
  assert.equal(expired.valid, false);
  assert.match(expired.error, /expired/i);
}

// ── Error classification ──
{
  assert.equal(classifyMediaError(new Error("Sign in to confirm you're not a bot")).code, 'COOKIES_OR_AUTH');
  assert.equal(classifyMediaError(new Error('Video unavailable')).code, 'MEDIA_UNAVAILABLE');
  assert.equal(classifyMediaError(new Error('socket timeout')).code, 'NETWORK_TIMEOUT');
  assert.equal(classifyMediaError(new Error('Requested format is not available')).code, 'UNSUPPORTED_FORMAT');
  assert.equal(classifyMediaError(new Error('File is larger than max-filesize')).code, 'FILE_TOO_LARGE');
  const friendly = friendlyMediaError(new Error("Sign in to confirm you're not a bot"));
  assert.equal(friendly.code, 'COOKIES_OR_AUTH');
  assert.match(friendly.message, /cookies\.txt|YTDLP_COOKIES_FILE/);
}

// ── FFmpeg normalization ──
{
  const audioOut = await normalizeAudioToWhatsApp(sampleWav, tmp);
  const abuf = fs.readFileSync(audioOut.path);
  assert.ok(abuf.length > 1000, 'normalized audio is non-empty');
  assert.ok(abuf.subarray(0, 12).includes(Buffer.from('ftyp')), 'normalized audio is M4A/MP4 container');
  assert.equal(audioOut.mimetype, 'audio/mp4');

  const videoOut = await normalizeVideoToWhatsApp(sampleVideo, tmp);
  const vbuf = fs.readFileSync(videoOut.path);
  assert.ok(vbuf.length > 1000, 'normalized video is non-empty');
  assert.ok(vbuf.subarray(0, 12).includes(Buffer.from('ftyp')), 'normalized video is MP4 container');
  const probe = spawnSync(ffmpeg, ['-hide_banner', '-i', videoOut.path], { encoding: 'utf8' });
  const info = String(probe.stderr || '');
  assert.match(info, /Video: h264/i, 'output video codec is H.264');
  assert.match(info, /Audio: aac/i, 'output audio codec is AAC');
}

// ── Fake yt-dlp binary (proves cookies arg, pipeline, cleanup, concurrency) ──
const fakeBin = path.join(tmp, 'fake-yt-dlp.py');
const logFile = path.join(tmp, 'ytdlp-args.log');
fs.writeFileSync(
  fakeBin,
  `#!/usr/bin/env python3
import sys, os, json, shutil
args = sys.argv[1:]
if '--version' in args:
    print('2026.01.01-fake')
    sys.exit(0)
log = os.environ.get('FAKE_YTDLP_LOG')
if log:
    with open(log, 'a') as f:
        f.write(json.dumps(args) + '\\n')
mode = os.environ.get('FAKE_YTDLP_MODE', 'audio')
if mode == 'error':
    sys.stderr.write("ERROR: Sign in to confirm you're not a bot. Use --cookies to pass cookies.\\n")
    sys.exit(1)
def argval(flag):
    for i, a in enumerate(args):
        if a == flag and i + 1 < len(args):
            return args[i + 1]
    return None
out = argval('-o')
if not out:
    sys.stderr.write('ERROR: no output template\\n')
    sys.exit(2)
if mode == 'video':
    dest = out.replace('%(ext)s', 'mp4')
    shutil.copyfile(os.environ['FAKE_YTDLP_SAMPLE_VIDEO'], dest)
    print(json.dumps({'title': 'Fake Video', 'duration': 1, 'thumbnail': '', 'channel': 'Fake'}))
else:
    dest = out.replace('%(ext)s', 'm4a')
    shutil.copyfile(os.environ['FAKE_YTDLP_SAMPLE_AUDIO'], dest)
    print(json.dumps({'title': 'Fake Audio', 'duration': 1, 'thumbnail': '', 'channel': 'Fake'}))
`
);
fs.chmodSync(fakeBin, 0o755);

process.env.YTDLP_BIN = fakeBin;
process.env.FAKE_YTDLP_LOG = logFile;
process.env.FAKE_YTDLP_SAMPLE_AUDIO = sampleAudio;
process.env.FAKE_YTDLP_SAMPLE_VIDEO = sampleVideo;
process.env.YTDLP_COOKIES_FILE = validCookies;
resetBinaryCache();

const tmpDirs = () => fs.readdirSync(os.tmpdir()).filter((f) => f.startsWith('anime-ytdlp-'));

{
  const before = tmpDirs().length;
  process.env.FAKE_YTDLP_MODE = 'audio';
  const result = await ytAudioLocal('https://www.youtube.com/watch?v=abcdefghijk');
  assert.ok(result.buffer.length > 1000, 'audio delivered');
  assert.equal(result.mimetype, 'audio/mp4');
  assert.equal(result.title, 'Fake Audio');
  assert.ok(result.buffer.subarray(0, 12).includes(Buffer.from('ftyp')), 'audio is valid M4A');
  const calls = fs.readFileSync(logFile, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  const last = calls[calls.length - 1];
  const ci = last.indexOf('--cookies');
  assert.ok(ci >= 0 && last[ci + 1] === validCookies, 'authorized cookies file passed to local yt-dlp');
  assert.equal(tmpDirs().length, before, 'temporary download directory cleaned after audio');

  process.env.FAKE_YTDLP_MODE = 'video';
  const vres = await ytVideoLocal('https://www.youtube.com/watch?v=abcdefghijk');
  assert.ok(vres.buffer.length > 1000, 'video delivered');
  assert.equal(vres.mimetype, 'video/mp4');
  assert.ok(vres.buffer.subarray(0, 12).includes(Buffer.from('ftyp')), 'video is valid MP4');
  const vfile = path.join(tmp, 'out-check.mp4');
  fs.writeFileSync(vfile, vres.buffer);
  const vprobe = spawnSync(ffmpeg, ['-hide_banner', '-i', vfile], { encoding: 'utf8' });
  assert.match(String(vprobe.stderr || ''), /Video: h264/i, 'delivered video is H.264');
  assert.match(String(vprobe.stderr || ''), /Audio: aac/i, 'delivered video is AAC');
  assert.equal(tmpDirs().length, before, 'temporary download directory cleaned after video');

  // Concurrent downloads must not overwrite each other.
  process.env.FAKE_YTDLP_MODE = 'audio';
  const [a, b] = await Promise.all([
    ytAudioLocal('https://www.youtube.com/watch?v=abcdefghijk'),
    ytAudioLocal('https://www.youtube.com/watch?v=lmnopqrstuv'),
  ]);
  assert.ok(a.buffer.length > 1000 && b.buffer.length > 1000, 'concurrent downloads both succeeded');
  assert.equal(tmpDirs().length, before, 'temporary directories cleaned after concurrent run');
}

// ── Failure modes ──
{
  process.env.FAKE_YTDLP_MODE = 'error';
  await assert.rejects(
    () => ytAudioLocal('https://www.youtube.com/watch?v=abcdefghijk'),
    (e) => e.code === 'COOKIES_OR_AUTH' && /cookies/i.test(e.message),
    'auth failure gives understandable cookies error'
  );
  assert.ok(!fs.readFileSync(logFile, 'utf8').includes('fake-cookie-value'), 'cookie value never logged');

  const linesBefore = fs.readFileSync(logFile, 'utf8').trim().split('\n').length;
  process.env.YTDLP_COOKIES_FILE = path.join(tmp, 'does-not-exist.txt');
  await assert.rejects(
    () => ytAudioLocal('https://www.youtube.com/watch?v=abcdefghijk'),
    (e) => e.code === 'COOKIE_FILE_MISSING' && /not found/i.test(e.message),
    'missing required cookies gives clear error'
  );
  assert.equal(fs.readFileSync(logFile, 'utf8').trim().split('\n').length, linesBefore, 'downloader not started with missing cookies');

  process.env.YTDLP_COOKIES_FILE = invalidCookies;
  await assert.rejects(
    () => ytVideoLocal('https://www.youtube.com/watch?v=abcdefghijk'),
    (e) => e.code === 'COOKIE_FILE_INVALID' && /invalid/i.test(e.message),
    'invalid cookies rejected before download'
  );

  process.env.YTDLP_COOKIES_FILE = expiredCookies;
  await assert.rejects(
    () => ytAudioLocal('https://www.youtube.com/watch?v=abcdefghijk'),
    (e) => e.code === 'COOKIE_FILE_INVALID' && /expired/i.test(e.message),
    'expired cookies rejected before download'
  );
}

fs.rmSync(tmp, { recursive: true, force: true });
console.log('media pipeline tests PASSED');
