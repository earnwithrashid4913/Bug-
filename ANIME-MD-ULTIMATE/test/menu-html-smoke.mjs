// Smoke test: .menu WebView renderer (lib/menuHtml.js)
import assert from 'node:assert/strict';
import { getMenuHtml } from '../lib/menuHtml.js';
import { FOOTER } from '../lib/brand.js';

const HTML_BYTE_LIMIT = 1_500_000;

const commandsData = {
  categories: { General: 2, AI: 1 },
  byCategory: {
    General: [
      { name: 'menu', description: 'Open this menu', aliases: ['m', 'help'], category: 'General' },
      { name: 'ping', description: 'Latency check', aliases: [], category: 'General' },
    ],
    AI: [{ name: 'gpt', description: 'Chat with AI', aliases: ['ai'], category: 'AI' }],
  },
  all: [
    { name: 'menu', description: 'Open this menu', aliases: ['m', 'help'], category: 'General' },
    { name: 'ping', description: 'Latency check', aliases: [], category: 'General' },
    { name: 'gpt', description: 'Chat with AI', aliases: ['ai'], category: 'AI' },
  ],
};

const malicious = {
  categories: { '<script>alert(1)</script>': 1 },
  byCategory: {
    '<b>evil</b>': [
      { name: '<img src=x onerror=alert(2)>', description: '</div><script>alert(3)</script>', aliases: 'not-an-array' },
    ],
  },
  all: [{ name: null, description: null }],
};

const PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

function checkStructure(html, label) {
  assert.ok(html.startsWith('<!DOCTYPE html>'), `${label}: doctype`);
  assert.ok(html.trimEnd().endsWith('</html>'), `${label}: closes html`);
  assert.equal((html.match(/<html\b/g) || []).length, 1, `${label}: one <html>`);
  assert.equal((html.match(/<body>/g) || []).length, 1, `${label}: one <body>`);
  assert.equal((html.match(/<\/body>/g) || []).length, 1, `${label}: closes body`);
  assert.equal((html.match(/<script>/g) || []).length, 1, `${label}: one inline script`);
  assert.equal((html.match(/<\/script>/g) || []).length, 1, `${label}: closes script`);
  const open = (html.match(/<div\b/g) || []).length;
  const close = (html.match(/<\/div>/g) || []).length;
  assert.equal(open, close, `${label}: balanced divs (${open}/${close})`);
  assert.equal((html.match(/<img\b/g) || []).length, (html.match(/<img\b[^>]*\/>/g) || []).length, `${label}: self-closed img tags`);
}

function checkCommon(html, label) {
  checkStructure(html, label);
  const bytes = Buffer.byteLength(html, 'utf8');
  assert.ok(bytes < HTML_BYTE_LIMIT, `${label}: ${bytes} bytes < ${HTML_BYTE_LIMIT}`);
  assert.ok(html.includes(FOOTER), `${label}: exact FOOTER present`);
  assert.ok(!/undefined|NaN/.test(html), `${label}: no undefined/NaN`);
  return bytes;
}

// 1) with avatar
const withAvatar = getMenuHtml({
  botName: 'Anime-MD',
  userName: 'Satoru Gojo',
  userId: '254712345678',
  prefix: '.',
  totalCommands: 3,
  commandsData,
  avatarBase64: PNG,
});
const bytes1 = checkCommon(withAvatar, 'avatar');
assert.equal((withAvatar.match(/src="data:image\//g) || []).length, 1, 'avatar: exactly one embedded image');
assert.ok(withAvatar.includes('id="avi"'), 'avatar: img element rendered');
assert.ok(withAvatar.includes('onerror='), 'avatar: onerror fallback wired');
assert.ok(withAvatar.includes('Satoru Gojo'), 'avatar: push name shown');
assert.ok(withAvatar.includes('254712345678'), 'avatar: number shown');
assert.ok(withAvatar.includes('Anime-MD'), 'avatar: bot name shown');
assert.ok(withAvatar.includes('>3</b> cmds'), 'avatar: total command count');
assert.ok(withAvatar.includes('"General":2') && withAvatar.includes('"AI":1'), 'avatar: category counts in payload');

// 2) no avatar -> gradient initials fallback
const noAvatar = getMenuHtml({
  botName: 'Anime-MD',
  userName: 'Satoru Gojo',
  userId: '254712345678',
  prefix: '.',
  totalCommands: 3,
  commandsData,
});
const bytes2 = checkCommon(noAvatar, 'fallback');
assert.ok(!noAvatar.includes('id="avi"'), 'fallback: no broken img');
assert.ok(noAvatar.includes('id="fb"') && noAvatar.includes('>SG</div>'), 'fallback: two-letter initials');

// 3) malicious payload
const evil = getMenuHtml({
  botName: '<script>alert("bot")</script>',
  userName: "<script>alert('xss')</script>",
  userId: '"><img src=x onerror=alert(1)>',
  prefix: '"><svg onload=alert(2)>',
  totalCommands: 'NaN',
  commandsData: malicious,
});
const bytes3 = checkCommon(evil, 'malicious');
assert.ok(!evil.includes("<script>alert('xss')</script>"), 'malicious: name escaped');
assert.ok(!evil.includes('<img src=x onerror=alert(2)>'), 'malicious: command name escaped');
assert.ok(!evil.includes('</div><script>alert(3)</script>'), 'malicious: description escaped');
assert.ok(evil.includes('&lt;script&gt;alert'), 'malicious: escaped entities present');
assert.ok(evil.includes('>1</b> cmds'), 'malicious: invalid total replaced by real command count');

// 4) missing/odd commandsData fields
const sparse = getMenuHtml({
  userName: undefined,
  userId: undefined,
  totalCommands: undefined,
  commandsData: {
    categories: { General: 'x' },
    byCategory: { General: [{ name: 'ping', description: null, aliases: null }] },
  },
});
const bytes4 = checkCommon(sparse, 'sparse');
assert.ok(sparse.includes('"General":1'), 'sparse: count from data');

console.log('menu smoke test PASSED');
console.log(`  avatar payload:    ${bytes1.toLocaleString()} bytes`);
console.log(`  fallback payload:  ${bytes2.toLocaleString()} bytes`);
console.log(`  malicious payload: ${bytes3.toLocaleString()} bytes`);
console.log(`  sparse payload:    ${bytes4.toLocaleString()} bytes`);
console.log(`  limit:             ${HTML_BYTE_LIMIT.toLocaleString()} bytes`);
