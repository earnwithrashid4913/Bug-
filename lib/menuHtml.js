// file: lib/menuHtml.js
/**
 * Gojo Satoru themed WebView menu — deep blue / cyan / violet, glassmorphism.
 * Sender avatar (embedded data URI) with gradient-initials fallback, bot logo,
 * command search/categories. Footer is the exact FOOTER bytes from lib/brand.js.
 */
import { FOOTER } from './brand.js';

const MAX_DESC = 48;
const MAX_COMMANDS = 1200;

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeText(v, fallback = '') {
  if (v === null || v === undefined) return fallback;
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
    const description = safeText(raw.description, 'No description').slice(0, MAX_DESC);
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
  const total = all.length;
  return { categories, byCategory, all, total };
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
} = {}) {
  const data = normalizeCommands(commandsData);
  const safeBot = esc(safeText(botName, 'Anime-MD'));
  const safeUser = esc(safeText(userName, 'User'));
  const safeUid = esc(safeText(userId, '—'));
  const safeStatus = esc(safeText(userStatus, 'Limitless'));
  const safePrefix = esc(safeText(prefix, '.'));
  const total = Number(totalCommands) > 0 ? Math.floor(Number(totalCommands)) : data.total;

  // Only one embedded user avatar; everything else degrades to CSS/initials.
  const avatarSrc = toDataUri(avatarBase64) || (/^https?:\/\//i.test(String(avatarUrl || '')) ? esc(avatarUrl) : '');
  const hasAvatar = Boolean(avatarSrc);
  const initial = initialsOf(userName, botName);

  const botLogoSrc =
    toDataUri(botLogoBase64) ||
    (/^https?:\/\//i.test(String(botLogoUrl || '')) ? esc(botLogoUrl) : '');
  const banner = /^https?:\/\//i.test(String(bannerUrl || '')) ? esc(bannerUrl) : '';

  const safeJson = JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');

  const footerHtml = esc(FOOTER);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover"/>
<title>${safeBot}</title>
<style>
:root{
  --bg:#04060f;
  --deep:#0a1030;
  --blue:#0a5cff;
  --cyan:#37e8ff;
  --violet:#8b5cf6;
  --text:#f2f6ff;
  --dim:#8b94ad;
  --card:rgba(255,255,255,.045);
  --line:rgba(120,220,255,.18);
}
*{margin:0;padding:0;box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{width:100%;min-height:100%;background:var(--bg);color:var(--text);
  font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;
  -webkit-text-size-adjust:100%;overflow-x:hidden}
body{min-height:100vh;min-height:100dvh;display:flex;justify-content:center;align-items:flex-start;
  padding:12px 12px 26px;
  background:
    radial-gradient(circle at 50% -8%,rgba(10,92,255,.34),transparent 52%),
    radial-gradient(circle at 8% 42%,rgba(139,92,246,.16),transparent 46%),
    radial-gradient(circle at 96% 88%,rgba(55,232,255,.14),transparent 48%),
    var(--bg)}
.shell{width:100%;max-width:380px;position:relative;border-radius:30px;overflow:hidden;
  background:linear-gradient(165deg,rgba(18,28,64,.72),rgba(6,9,22,.86));
  border:1px solid var(--line);
  box-shadow:0 18px 46px rgba(0,0,0,.55),0 0 32px rgba(55,232,255,.1),inset 0 1px 0 rgba(255,255,255,.06);
  animation:rise .5s cubic-bezier(.2,.9,.25,1.05) both}
@keyframes rise{from{opacity:0;transform:translateY(18px) scale(.97)}to{opacity:1;transform:none}}
.eyes{height:2px;width:100%;background:linear-gradient(90deg,transparent,var(--cyan),var(--violet),transparent);
  opacity:.85;transform-origin:center;animation:sweep 4.5s ease-in-out infinite}
@keyframes sweep{0%,100%{transform:scaleX(.55);opacity:.4}50%{transform:scaleX(1);opacity:.95}}
.top{display:flex;align-items:center;gap:10px;padding:14px 16px 10px}
.logo{width:38px;height:38px;border-radius:12px;flex:0 0 auto;display:flex;align-items:center;justify-content:center;
  overflow:hidden;background:linear-gradient(140deg,#0a5cff,#8b5cf6);
  box-shadow:0 0 16px rgba(55,232,255,.35)}
.logo img{width:100%;height:100%;object-fit:cover;display:block}
.logo .lg{font-size:15px;font-weight:900;letter-spacing:.5px}
.top .bn{font-size:14px;font-weight:800;letter-spacing:.4px;line-height:1.2}
.top .bs{font-size:9.5px;color:var(--cyan);letter-spacing:2.4px;text-transform:uppercase;margin-top:3px}
.banner{position:relative;height:78px;overflow:hidden;
  background:linear-gradient(120deg,#061a52 0%,#2a0a63 55%,#04060f 100%)}
.banner img{width:100%;height:100%;object-fit:cover;display:block;opacity:.8}
.banner:after{content:"";position:absolute;inset:0;
  background:linear-gradient(180deg,transparent 20%,rgba(4,6,15,.94) 100%)}
.hero{position:relative;z-index:2;margin-top:-34px;padding:0 16px 12px;text-align:center}
.ring{width:80px;height:80px;margin:0 auto 9px;border-radius:50%;padding:3px;
  background:conic-gradient(from 210deg,var(--cyan),var(--blue),var(--violet),var(--cyan));
  box-shadow:0 0 18px rgba(55,232,255,.45),0 0 40px rgba(139,92,246,.25);
  animation:hue 6s ease-in-out infinite}
@keyframes hue{0%,100%{transform:translateY(0);opacity:1}50%{transform:translateY(-2px);opacity:.92}}
.av{width:100%;height:100%;border-radius:50%;overflow:hidden;background:#081026;
  display:flex;align-items:center;justify-content:center}
.av img{width:100%;height:100%;object-fit:cover;display:block}
.av .fb{width:100%;height:100%;display:flex;align-items:center;justify-content:center;
  font-size:27px;font-weight:900;color:#eafcff;letter-spacing:1px;
  background:linear-gradient(135deg,#0a5cff 0%,#5b21b6 100%)}
.name{font-size:17px;font-weight:800;letter-spacing:.3px;word-break:break-word}
.sub{display:inline-block;margin-top:6px;padding:3px 12px;border-radius:999px;font-size:9px;
  color:var(--cyan);text-transform:uppercase;letter-spacing:2px;
  background:rgba(55,232,255,.08);border:1px solid rgba(55,232,255,.22)}
.meta{font-size:10.5px;color:var(--dim);margin-top:9px;line-height:1.5;word-break:break-word}
.meta b{color:#dbe6ff}
.meta code{color:#c4b5fd;font-size:10px}
.body{padding:0 12px 16px}
.search input{width:100%;padding:12px 14px;border-radius:16px;border:1px solid rgba(120,220,255,.18);
  background:rgba(255,255,255,.04);color:var(--text);font-size:13px;outline:none;margin-bottom:11px;
  transition:border-color .2s,box-shadow .2s}
.search input:focus{border-color:var(--cyan);box-shadow:0 0 0 3px rgba(55,232,255,.1)}
.search input::placeholder{color:#5b6479}
.tabs{display:flex;gap:7px;margin-bottom:11px}
.tab{flex:1;padding:8px 10px;border-radius:14px;border:1px solid rgba(255,255,255,.07);
  background:rgba(255,255,255,.03);color:var(--dim);font-size:11px;font-weight:800;
  letter-spacing:.4px;cursor:pointer;transition:color .2s,border-color .2s,transform .15s}
.tab:active{transform:scale(.97)}
.tab.on{color:#031018;border-color:transparent;background:linear-gradient(120deg,var(--cyan),#7dd3fc)}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:9px}
.cat{min-height:74px;padding:12px;border-radius:18px;background:var(--card);
  border:1px solid rgba(255,255,255,.06);cursor:pointer;
  transition:transform .18s,border-color .18s,box-shadow .18s}
.cat:active{transform:scale(.97)}
.cat:hover{border-color:rgba(55,232,255,.34);box-shadow:0 0 16px rgba(55,232,255,.1)}
.cat .n{font-size:12.5px;font-weight:800}
.cat .c{font-size:10px;color:var(--dim);margin-top:5px}
.panel{display:none}.panel.active{display:block;animation:fade .22s ease both}
@keyframes fade{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
.toolbar{display:flex;align-items:center;gap:8px;margin-bottom:9px}
.back{padding:7px 11px;border-radius:12px;border:1px solid rgba(55,232,255,.3);
  background:rgba(55,232,255,.07);color:var(--cyan);font-size:11.5px;font-weight:800;cursor:pointer}
.lt{font-size:12.5px;font-weight:800;color:#dbe6ff}
.cmd{padding:12px 13px;border-radius:16px;margin-bottom:8px;background:var(--card);
  border:1px solid rgba(255,255,255,.06);cursor:pointer;
  transition:border-color .18s,transform .18s}
.cmd:active{transform:scale(.985)}
.cmd:hover{border-color:rgba(55,232,255,.32)}
.cmd .cn{font-size:12.5px;font-weight:800;color:var(--cyan);word-break:break-word}
.cmd .als{font-size:10px;color:#7a8499;margin-top:3px;word-break:break-word}
.cmd .desc{font-size:11px;color:#b9c1d4;margin-top:5px;line-height:1.4}
.empty{text-align:center;color:#5b6479;padding:26px 8px;font-size:12px}
.toast{position:fixed;left:50%;bottom:20px;transform:translateX(-50%) translateY(10px);
  background:rgba(6,10,24,.97);border:1px solid rgba(55,232,255,.4);color:#eaf2ff;
  padding:9px 15px;border-radius:999px;font-size:11px;font-weight:800;
  opacity:0;pointer-events:none;transition:opacity .2s,transform .2s;z-index:40}
.toast.show{opacity:1;transform:translateX(-50%) translateY(0)}
.ft{text-align:center;font-size:9px;color:#66708a;letter-spacing:.5px;line-height:1.7;
  padding:10px 8px 2px;white-space:pre-line;border-top:1px solid rgba(255,255,255,.05);margin-top:10px}
@media (prefers-reduced-motion: reduce){
  *{animation:none!important;transition:none!important}
}
</style>
</head>
<body>
<div class="shell">
  <div class="eyes"></div>
  <div class="top">
    <div class="logo">${
      botLogoSrc
        ? `<img src="${botLogoSrc}" alt="logo" onerror="this.parentNode.innerHTML='<span class=lg>AM</span>'"/>`
        : `<span class="lg">AM</span>`
    }</div>
    <div>
      <div class="bn">${safeBot}</div>
      <div class="bs">Six Eyes · Menu</div>
    </div>
  </div>
  <div class="banner">${
    banner ? `<img src="${banner}" alt="banner" onerror="this.remove()"/>` : ''
  }</div>
  <div class="hero">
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
    <div class="meta">ID <code>${safeUid}</code> · <b id="tot">${total}</b> cmds · <code>${safePrefix}</code></div>
  </div>
  <div class="body">
    <div class="search"><input id="q" type="search" placeholder="Search commands..." autocomplete="off" aria-label="Search commands"/></div>
    <div class="tabs">
      <button type="button" class="tab on" id="tabCats">Categories</button>
      <button type="button" class="tab" id="tabAll">All commands</button>
    </div>
    <div id="home" class="panel active"><div class="grid" id="grid"></div></div>
    <div id="list" class="panel">
      <div class="toolbar"><button type="button" class="back" id="back">← Back</button><div class="lt" id="listTitle"></div></div>
      <div id="cmds"></div>
    </div>
    <div class="ft">${footerHtml}</div>
  </div>
</div>
<div class="toast" id="toast">Copied</div>
<script>
const DATA=${safeJson};
const PREFIX=${JSON.stringify(String(prefix || '.'))};
(function(){
  'use strict';
  var grid=document.getElementById('grid'),home=document.getElementById('home'),list=document.getElementById('list');
  var cmds=document.getElementById('cmds'),listTitle=document.getElementById('listTitle');
  var q=document.getElementById('q'),toast=document.getElementById('toast');
  var tabCats=document.getElementById('tabCats'),tabAll=document.getElementById('tabAll');
  var cats=DATA.categories||{},byCat=DATA.byCategory||{},all=DATA.all||[];
  function toastMsg(m){toast.textContent=m;toast.classList.add('show');setTimeout(function(){toast.classList.remove('show')},1300)}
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
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(m){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]})}
  function match(c,f){f=f.toLowerCase();if(String(c.name||'').toLowerCase().indexOf(f)>=0)return true;if(String(c.description||'').toLowerCase().indexOf(f)>=0)return true;return (Array.isArray(c.aliases)?c.aliases:[]).some(function(a){return String(a).toLowerCase().indexOf(f)>=0})}
  function renderGrid(filter){
    grid.innerHTML='';var shown=0;
    Object.keys(cats).sort().forEach(function(k){
      var items=(Array.isArray(byCat[k])?byCat[k]:[]).filter(function(c){return !filter||match(c,filter)});
      if(!items.length&&filter)return;
      var n=Number(cats[k]);var count=filter?items.length:(isFinite(n)?n:items.length);
      if(!count)return;shown++;
      var el=document.createElement('div');el.className='cat';
      el.innerHTML='<div class="n">'+esc(k)+'</div><div class="c">'+count+' commands</div>';
      el.onclick=function(){openCat(k,filter)};grid.appendChild(el);
    });
    if(!shown)grid.innerHTML='<div class="empty">No categories</div>';
  }
  function openCat(name,filter){
    home.classList.remove('active');list.classList.add('active');listTitle.textContent=name;
    renderCmds((Array.isArray(byCat[name])?byCat[name]:[]).filter(function(c){return !filter||match(c,filter)}));
    window.scrollTo(0,0);
  }
  function renderCmds(items){
    cmds.innerHTML='';
    if(!items.length){cmds.innerHTML='<div class="empty">No commands</div>';return}
    items.forEach(function(c){
      var el=document.createElement('div');el.className='cmd';
      var als=(Array.isArray(c.aliases)&&c.aliases.length)?'Aliases: '+c.aliases.map(function(a){return PREFIX+a}).join(', '):'';
      el.innerHTML='<div class="cn">'+esc(PREFIX+c.name)+'</div>'+(als?'<div class="als">'+esc(als)+'</div>':'')+'<div class="desc">'+esc(c.description||'')+'</div>';
      el.onclick=function(){copyCmd(c.name)};cmds.appendChild(el);
    });
  }
  function showAll(filter){
    home.classList.remove('active');list.classList.add('active');listTitle.textContent=filter?'Search':'All';
    renderCmds(filter?all.filter(function(c){return match(c,filter)}):all.slice());window.scrollTo(0,0);
  }
  document.getElementById('back').onclick=function(){list.classList.remove('active');home.classList.add('active');tabCats.classList.add('on');tabAll.classList.remove('on');window.scrollTo(0,0)};
  tabCats.onclick=function(){tabCats.classList.add('on');tabAll.classList.remove('on');list.classList.remove('active');home.classList.add('active');renderGrid(q.value.trim())};
  tabAll.onclick=function(){tabAll.classList.add('on');tabCats.classList.remove('on');showAll(q.value.trim())};
  q.addEventListener('input',function(){var f=q.value.trim();if(f){tabAll.classList.add('on');tabCats.classList.remove('on');showAll(f)}else{tabCats.classList.add('on');tabAll.classList.remove('on');list.classList.remove('active');home.classList.add('active');renderGrid('')}});
  renderGrid('');
})();
</script>
</body>
</html>`;
}

export default { getMenuHtml };
