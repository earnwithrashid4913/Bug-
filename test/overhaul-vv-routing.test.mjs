// View-once privacy, command registration, xvideo routing, DM/group entry and carousel tests.
import assert from 'node:assert/strict';
import vv from '../plugins/Groups/vv.js';
import vv2 from '../plugins/Groups/vv2.js';
import play from '../plugins/Downloads/play.js';
import video from '../plugins/Downloads/video.js';
import { sendCarousel } from '../utils/buttonHelper.js';
import { commands, aliases, commandsReady, totalCommands } from '../handlers/commandHandler.js';
import { FOOTER } from '../lib/brand.js';

function mockClient() {
  const sent = [];
  const client = {
    sent,
    async sendMessage(jid, content, options) {
      sent.push({ jid, content, options });
      return { key: { id: 'mock' } };
    },
    async downloadMediaMessage() {
      return Buffer.from('fake-media-bytes');
    },
  };
  return client;
}

function mockM(chat = '12345@s.whatsapp.net') {
  return {
    chat,
    sender: '923001234567@s.whatsapp.net',
    key: { id: 'MSG1', remoteJid: chat },
    reactKey: { id: 'MSG1', remoteJid: chat },
    msg: {},
    message: {},
  };
}

// ── .vv refuses view-once bypass ──
{
  const client = mockClient();
  const m = mockM();
  m.quoted = { message: {} };
  m.msg = {
    contextInfo: {
      quotedMessage: {
        viewOnceMessageV2: {
          message: { imageMessage: { viewOnce: true, mimetype: 'image/jpeg', mediaKey: 'k', url: 'https://x' } },
        },
      },
    },
  };
  await vv.run({ client, m });
  const mediaSends = client.sent.filter((s) => s.content && (s.content.image || s.content.video || s.content.audio || s.content.document));
  assert.equal(mediaSends.length, 0, 'view-once media is not downloaded or re-sent');
  const textSend = client.sent.find((s) => typeof s.content?.text === 'string');
  assert.ok(textSend, 'a clear text response is sent');
  assert.match(textSend.content.text, /view-once/i);
  assert.match(textSend.content.text, /does not bypass/i);
  assert.ok(client.sent.some((s) => s.content?.react?.text === '❌'), 'failure reaction');
}

// ── .vv still re-sends normal quoted media ──
{
  const client = mockClient();
  const m = mockM();
  m.quoted = { message: {} };
  m.msg = {
    contextInfo: {
      quotedMessage: {
        imageMessage: { mimetype: 'image/jpeg', mediaKey: 'k', directPath: '/x', url: 'https://x' },
      },
    },
  };
  await vv.run({ client, m });
  const img = client.sent.find((s) => s.content?.image);
  assert.ok(img, 'normal quoted image is sent');
  assert.equal(img.content.image.toString(), 'fake-media-bytes');
  assert.ok(img.content.caption.includes('ANIME-MD'));
  assert.ok(client.sent.some((s) => s.content?.react?.text === '✅'));
}

// ── .vv handles unavailable media with a clear error ──
{
  const client = mockClient();
  client.downloadMediaMessage = async () => { throw new Error('media keys missing'); };
  const m = mockM();
  m.quoted = { message: {} };
  m.msg = { contextInfo: { quotedMessage: { videoMessage: { viewOnce: false, mimetype: 'video/mp4' } } } };
  await vv.run({ client, m });
  assert.equal(client.sent.filter((s) => s.content?.video).length, 0, 'no false success');
  const text = client.sent.find((s) => typeof s.content?.text === 'string');
  assert.match(text.content.text, /Could not download/i);
}

// ── .vv2 also respects view-once privacy ──
{
  const client = mockClient();
  const m = mockM();
  m.quoted = { message: {} };
  m.msg = { contextInfo: { quotedMessage: { viewOnceMessageV2Extension: { message: { videoMessage: { viewOnce: true } } } } } };
  await vv2.run({ client, m });
  assert.equal(client.sent.filter((s) => s.content?.video).length, 0);
  assert.ok(client.sent.some((s) => typeof s.content?.text === 'string' && /view-once/i.test(s.content.text)));
}

// ── DM/group no-query entry works in both contexts ──
for (const chat of ['923001234567@s.whatsapp.net', '120363000000000000@g.us']) {
  for (const plugin of [play, video]) {
    const client = mockClient();
    const m = mockM(chat);
    await plugin.run({ client, m, text: '', prefix: '.' });
    const reply = client.sent.find((s) => typeof s.content?.text === 'string');
    assert.ok(reply, `${plugin.name} replies in ${chat}`);
    assert.equal(reply.jid, chat, `${plugin.name} replies in the same chat context`);
    assert.match(reply.content.text, new RegExp(`Usage: \\.${plugin.name}`));
    assert.ok(reply.content.text.includes(FOOTER));
  }
}

// ── Carousel system preserved (real stephtech-ui + Baileys serialization) ──
{
  let relayed = null;
  const sock = {
    user: { id: '923001234567:1@s.whatsapp.net' },
    authState: { creds: { me: { id: '923001234567:1@s.whatsapp.net' } } },
    async relayMessage(jid, message, opts) {
      relayed = { jid, message, opts };
      return 'CAROUSEL-ID';
    },
    async sendMessage() {},
  };
  const cards = Array.from({ length: 5 }, (_, i) => ({
    title: `Song ${i + 1}`,
    body: '1:00',
    buttons: [
      { id: `.play vid${i}`, text: '🎧 Audio' },
      { id: `.video vid${i}`, text: '🎬 Video' },
    ],
  }));
  const id = await sendCarousel(sock, '120363000000000000@g.us', {
    header: 'ANIME-MD Search',
    cards,
    maxCards: 5,
  });
  assert.ok(typeof id === 'string' && id.length > 5, 'carousel message id returned');
  assert.ok(relayed, 'carousel relayed through Baileys');
  const carousel = relayed.message?.viewOnceMessage?.message?.interactiveMessage?.carouselMessage;
  assert.ok(carousel, 'carouselMessage structure intact');
  assert.equal(carousel.cards.length, 5, 'all 5 cards preserved');
  assert.equal(carousel.cards[0].nativeFlowMessage.buttons.length, 2, 'audio + video actions present');
  assert.equal(JSON.parse(carousel.cards[0].nativeFlowMessage.buttons[0].buttonParamsJson).id, '.play vid0');
  assert.equal(JSON.parse(carousel.cards[0].nativeFlowMessage.buttons[1].buttonParamsJson).id, '.video vid0');
}

// ── Plugin registration and routing audit ──
await commandsReady;
assert.ok(totalCommands > 300, `plugins loaded (${totalCommands})`);
for (const name of ['play', 'video', 'vv', 'vv2', 'menu', 'pair']) {
  assert.ok(typeof commands[name] === 'function', `${name} command registered`);
}
assert.equal(aliases.xvideo, 'video', '.xvideo maps to the safe video command');
assert.notEqual(aliases.xvideo, 'twtdl', '.xvideo is NOT routed to Twitter/X downloader');
assert.equal(aliases.twitter, 'twtdl', 'Twitter downloader aliases still work');
assert.equal(aliases.x, 'twtdl');
assert.equal(aliases.tweet, 'twtdl');
assert.equal(aliases.ytv, 'video');
assert.equal(aliases.p, 'play');
assert.ok(commands.song, 'real song command still wins over alias');
assert.ok(commands.help, 'real help command preserved');
assert.ok(!aliases.toxic, 'legacy toxic alias removed');
assert.ok(commands.menu, 'menu command preserved');

console.log(`vv + routing + carousel tests PASSED (commands loaded: ${totalCommands})`);
process.exit(0);
