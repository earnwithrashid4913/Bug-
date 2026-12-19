// Global theme + WebView menu tests.
import assert from 'node:assert/strict';
import { getMenuHtml } from '../lib/menuHtml.js';
import { FOOTER } from '../lib/brand.js';
import {
  themeBox,
  themeSuccess,
  themeError,
  themeInfo,
  themeLoading,
  themeList,
  themeFields,
  themeUsage,
  themePairing,
  normalizeThemeText,
  hasThemeFooter,
  installThemeInterceptor,
} from '../lib/theme.js';
import {
  buildMsg,
  buildError,
  buildList,
  buildField,
  buildUsage,
  buildLine,
} from '../lib/messageBuilder.js';

// ── Builders ──
{
  const box = themeBox('TEST', ['one', '', 'two']);
  assert.ok(box.startsWith('╭─〔 ✦ ANIME-MD · TEST 〕'));
  assert.ok(box.includes('│ one') && box.includes('│ two') && box.includes('\n│\n'));
  assert.ok(box.endsWith(FOOTER));
  assert.equal(hasThemeFooter(box), true);
  for (const out of [
    themeSuccess('OK', 'done'),
    themeError('FAIL', new Error('boom')),
    themeInfo('INFO', 'note'),
    themeLoading('WAIT', 'loading'),
    themeList('LIST', ['a', 'b']),
    themeFields('FIELDS', { A: 1 }),
    themeUsage('play', '.play x', '.play y'),
    themePairing({ code: 'ABCD-1234', phone: '+92 300 1234567', expiresAt: Date.now() + 300000 }),
  ]) {
    assert.ok(out.startsWith('╭─〔'));
    assert.ok(out.includes('╰──────────────────────'));
    assert.ok(out.endsWith(FOOTER));
    assert.equal(hasThemeFooter(out), true);
  }
  assert.ok(themeError('FAIL', 'x').includes('❌'));
  assert.ok(themeSuccess('OK', 'y').includes('✅'));
  assert.ok(themeInfo('INFO', 'z').includes('ℹ️'));
  assert.ok(themeLoading('WAIT', 'w').includes('⏳'));
  for (const out of [buildMsg('T', ['a']), buildError('T', 'e'), buildList('L', ['a']), buildField('F', { a: 1 }), buildUsage('cmd', 'u', 'e'), buildLine('x')]) {
    assert.ok(out.startsWith('╭─〔'));
    assert.ok(out.endsWith(FOOTER));
  }
}

// ── Legacy normalization ──
{
  const old = '╭─❏ 「 LOADING」\n│ working...\n╰───────────────\n> ★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔵𝔄 ★\n𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖';
  const out = normalizeThemeText(old);
  assert.ok(out.startsWith('╭─〔 ✦ ANIME-MD · LOADING 〕'), 'old box header converted');
  assert.ok(out.includes('│ working...'));
  assert.ok(!out.includes('╭─❏'), 'no legacy box header left');
  assert.ok(!out.includes('\n>\n'), 'no stray quote marker left');
  assert.equal(out.split(FOOTER).length - 1, 1, 'exactly one canonical footer');
  assert.equal(normalizeThemeText(out), out, 'normalization is idempotent');
  assert.equal(normalizeThemeText('plain output without theme'), 'plain output without theme', 'plain text untouched');
  assert.equal(normalizeThemeText('> ls -la\nfile.txt'), '> ls -la\nfile.txt', 'code output untouched');
}

// ── Outbound interceptor ──
{
  const sent = [];
  const client = {
    async sendMessage(jid, content, options) {
      sent.push({ jid, content, options });
      return { ok: true };
    },
  };
  installThemeInterceptor(client);
  installThemeInterceptor(client); // idempotent
  await client.sendMessage('1@s.whatsapp.net', {
    text: '╭─❏ 「 PING」\n│ pong\n╰───────────────\n> ★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔵𝔄 ★\n𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖',
  });
  await client.sendMessage('1@s.whatsapp.net', { react: { text: '✅', key: { id: 'x' } } });
  await client.sendMessage('1@s.whatsapp.net', { caption: '╭─❏ 「 CAP」\n│ text\n╰───────────────\n★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔵𝔄 ★\n𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖', image: 'x' });
  assert.ok(sent[0].content.text.startsWith('╭─〔 ✦ ANIME-MD · PING 〕'));
  assert.ok(sent[0].content.text.endsWith(FOOTER));
  assert.deepEqual(sent[1].content, { react: { text: '✅', key: { id: 'x' } } }, 'reactions untouched');
  assert.ok(sent[2].content.caption.startsWith('╭─〔 ✦ ANIME-MD · CAP 〕'), 'media captions themed');
  assert.equal(installThemeInterceptor(client.__animeThemeInstalled ? client : client), client);
}

// ── WebView menu: required sections, real data, working navigation script ──
{
  const commandsData = {
    categories: { Downloads: 2, General: 1 },
    byCategory: {
      Downloads: [
        { name: 'play', description: 'Download high-quality audio. Usage: .play [song name]', aliases: ['song'], category: 'Downloads' },
        { name: 'video', description: 'Download HD video. Usage: .video [video name]', aliases: ['ytv'], category: 'Downloads' },
      ],
      General: [{ name: 'ping', description: 'Latency check', aliases: ['p'], category: 'General' }],
    },
    all: [
      { name: 'play', description: 'Download high-quality audio. Usage: .play [song name]', aliases: ['song'], category: 'Downloads' },
      { name: 'video', description: 'Download HD video. Usage: .video [video name]', aliases: ['ytv'], category: 'Downloads' },
      { name: 'ping', description: 'Latency check', aliases: ['p'], category: 'General' },
    ],
  };
  const live = {
    serviceOnline: true,
    sockets: 2,
    socketIds: ['923001234567', '923009876543'],
    botJid: '923001234567:12@s.whatsapp.net',
    botNumber: '923001234567',
    uptimeSeconds: 3725,
    memoryMB: 123,
    nodeVersion: 'v24.22.1',
    platform: 'linux/x64',
    pid: 4242,
    hostname: 'anime-host',
    serverTime: '2026-12-19T05:00:00.000Z',
    mode: 'public',
    version: '2.0.1',
    snapshotAt: Date.now(),
  };
  const html = getMenuHtml({
    botName: 'Anime-MD',
    userName: 'Tester',
    userId: '923001234567',
    prefix: '.',
    totalCommands: 3,
    commandsData,
    live,
  });
  // Required sections
  for (const id of ['panelHome', 'panelCmds', 'panelStatus', 'panelAbout', 'navHome', 'navCmds', 'navStatus', 'navAbout', 'q', 'grid', 'cmds', 'liveUptime', 'liveSockets']) {
    assert.ok(html.includes(`id="${id}"`), `menu contains #${id}`);
  }
  assert.ok(html.includes('Live status'), 'hero/live status section');
  assert.ok(html.includes('WhatsApp connection'), 'WhatsApp connection section');
  assert.ok(html.includes('Bot &amp; server status'), 'live server information section');
  assert.ok(html.includes('About Anime-MD'), 'About section');
  assert.ok(html.includes('Search commands'), 'searchable command directory');
  assert.ok(html.includes('Usage:'), 'usage examples rendered in JS');
  assert.ok(html.includes('Example:'), 'example line rendered in JS');
  assert.ok(html.includes('⏱') || html.includes('Uptime'), 'uptime present');
  // Real values only
  assert.ok(html.includes('>2</b>'), 'live socket count from backend');
  assert.ok(html.includes('923001234567'), 'real bot number');
  assert.ok(html.includes('v24.22.1'), 'real node version');
  assert.ok(html.includes('123 MB'), 'real memory');
  assert.ok(html.includes('3725') || html.includes('1h 2m'), 'real uptime');
  assert.ok(html.includes('2.0.1'), 'real version');
  assert.ok(html.includes(FOOTER), 'exact footer');
  assert.ok(!/undefined|NaN/.test(html), 'no undefined or NaN in HTML');
  assert.ok(!/fetch\s*\(|XMLHttpRequest|WebSocket/.test(html), 'WebView is self-contained (no network calls)');
  // Inline script must parse.
  const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(scriptMatch, 'inline script present');
  assert.doesNotThrow(() => new Function(scriptMatch[1]), 'menu script parses');
  assert.ok(scriptMatch[1].includes('setNav'), 'navigation handlers present');

  // No live data → placeholders, not fake numbers
  const noLiveHtml = getMenuHtml({ botName: 'Anime-MD', userId: '1', totalCommands: 1, commandsData: { categories: { G: 1 }, byCategory: { G: [{ name: 'x', description: 'd', aliases: [] }] }, all: [{ name: 'x', description: 'd', aliases: [] }] } });
  assert.ok(noLiveHtml.includes('Status snapshot'), 'missing live status is not faked');
  assert.ok(noLiveHtml.includes('—'), 'missing metrics shown as placeholder');
  assert.ok(!/undefined|NaN/.test(noLiveHtml));
}

console.log('theme + menu tests PASSED');
