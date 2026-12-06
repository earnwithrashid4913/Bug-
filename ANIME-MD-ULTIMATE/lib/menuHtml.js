// file: lib/menuHtml.js
/**
 * Gojo-theme WebView — compact max 360px, radius 40px, glassmorphism.
 * Banner + real DP glow + categories. Footer locked.
 */
export function getMenuHtml({
  botName = 'Anime-MD',
  userName = 'User',
  userId = '',
  userStatus = 'Limitless',
  prefix = '.',
  avatarBase64 = '',
  avatarUrl = '',
  bannerUrl = '',
  totalCommands = 0,
  commandsData = {},
} = {}) {
  const data = JSON.parse(JSON.stringify(commandsData || {}));
  const forceDesc = {
    play: 'Instant audio · list in groups',
    video: 'Instant HD video · list in groups',
    ytmp3: 'YT audio from link',
    ytmp4: 'YT video from link',
    menu: 'Open this menu',
  };
  const patchList = (arr) => {
    if (!Array.isArray(arr)) return;
    for (const c of arr) {
      if (!c?.name) continue;
      const key = String(c.name).toLowerCase();
      if (forceDesc[key] && (!c.description || c.description === 'No description' || c.description.length < 6)) {
        c.description = forceDesc[key];
      }
      if (c.description) c.description = String(c.description).slice(0, 48);
    }
  };
  patchList(data.all);
  if (data.byCategory) for (const k of Object.keys(data.byCategory)) patchList(data.byCategory[k]);

  const safeJson = JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
  const safeBot = esc(botName);
  const safeUser = esc(userName);
  const safeUid = esc(userId || '—');
  const safeStatus = esc(userStatus || 'Limitless');
  const safePrefix = esc(prefix || '.');
  const total = Number(totalCommands) || 0;

  let avatarSrc = '';
  if (avatarBase64 && String(avatarBase64).startsWith('data:')) avatarSrc = avatarBase64;
  else if (avatarBase64) avatarSrc = `data:image/png;base64,${avatarBase64}`;
  else if (avatarUrl) avatarSrc = esc(avatarUrl);
  const hasAvatar = Boolean(avatarSrc);
  const initial = (String(userName || botName || 'G').replace(/[^a-zA-Z0-9]/g, '')[0] || 'G').toUpperCase();
  const banner = bannerUrl
    ? esc(bannerUrl)
    : 'https://files.catbox.moe/cvdoo3.png';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover"/>
<title>${safeBot}</title>
<style>
:root{
  --gojo-dark:#060913;
  --gojo-blue:#0051ff;
  --gojo-cyan:#00f0ff;
  --gojo-purple:#9d00ff;
  --glass:rgba(0,81,255,.1);
  --border:rgba(0,240,255,.22);
  --text:#f4f7ff;
  --dim:#8b93a7;
}
*{margin:0;padding:0;box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{
  width:100%;min-height:100%;background:var(--gojo-dark);color:var(--text);
  font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;
  -webkit-text-size-adjust:100%;overflow-x:hidden;
}
body{
  min-height:100vh;min-height:100dvh;display:flex;justify-content:center;align-items:flex-start;
  padding:12px;padding-bottom:28px;
  background:
    radial-gradient(circle at 50% 0%,rgba(0,81,255,.32) 0%,transparent 48%),
    radial-gradient(circle at 50% 100%,rgba(157,0,255,.22) 0%,transparent 48%),
    var(--gojo-dark);
}
.shell{
  width:100%;max-width:360px;
  background:var(--glass);
  backdrop-filter:blur(22px);-webkit-backdrop-filter:blur(22px);
  border:1px solid var(--border);
  border-radius:40px;
  overflow:hidden;
  box-shadow:0 0 48px rgba(0,240,255,.14),inset 0 0 28px rgba(157,0,255,.08);
  animation:floatIn .55s cubic-bezier(.175,.885,.32,1.2) both;
}
@keyframes floatIn{from{opacity:0;transform:translateY(24px) scale(.94)}to{opacity:1;transform:translateY(0) scale(1)}}
.banner{
  height:96px;width:100%;position:relative;
  background:linear-gradient(135deg,#001a4d 0%,#3b0066 55%,#060913 100%);
  overflow:hidden;
}
.banner img{width:100%;height:100%;object-fit:cover;display:block;opacity:.85}
.banner::after{
  content:"";position:absolute;inset:0;
  background:linear-gradient(180deg,transparent 30%,rgba(6,9,19,.92) 100%);
}
.profile-wrap{padding:0 18px 14px;margin-top:-36px;position:relative;z-index:2;text-align:center}
.av-ring{
  width:76px;height:76px;margin:0 auto 10px;border-radius:50%;padding:3px;
  background:linear-gradient(135deg,var(--gojo-cyan),var(--gojo-purple),var(--gojo-blue));
  box-shadow:0 0 24px rgba(0,240,255,.55),0 0 48px rgba(157,0,255,.25);
  animation:glow 2.8s ease-in-out infinite;
}
@keyframes glow{0%,100%{box-shadow:0 0 18px rgba(0,240,255,.45)}50%{box-shadow:0 0 32px rgba(157,0,255,.6)}}
.av{
  width:100%;height:100%;border-radius:50%;overflow:hidden;
  background:#0a1020;display:flex;align-items:center;justify-content:center;
}
.av img{width:100%;height:100%;object-fit:cover}
.av .fb{font-size:28px;font-weight:900;color:#e0f7ff;background:linear-gradient(135deg,#003 triple,#5b00a8)}
.av .fb{font-size:28px;font-weight:900;color:#e0f7ff;width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#002a80,#5b00a8)}
.name{font-size:17px;font-weight:800;letter-spacing:.4px}
.sub{font-size:10px;color:var(--gojo-cyan);text-transform:uppercase;letter-spacing:2px;margin-top:4px}
.meta{font-size:11px;color:var(--dim);margin-top:6px;line-height:1.45}
.meta code{color:#c4b5fd;font-size:10px}
.body{padding:0 14px 18px}
.search input{
  width:100%;padding:12px 14px;border-radius:22px;border:1px solid rgba(0,240,255,.18);
  background:rgba(255,255,255,.04);color:var(--text);font-size:13px;outline:none;margin-bottom:12px;
}
.search input:focus{border-color:var(--gojo-cyan);box-shadow:0 0 0 3px rgba(0,240,255,.12)}
.search input::placeholder{color:#5c6578}
.tabs{display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap}
.tab{
  padding:7px 12px;border-radius:999px;border:1px solid rgba(255,255,255,.08);
  background:rgba(255,255,255,.03);color:var(--dim);font-size:11px;font-weight:700;cursor:pointer;
}
.tab.on{color:var(--gojo-cyan);border-color:rgba(0,240,255,.4);background:rgba(0,240,255,.1)}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.cat{
  min-height:78px;padding:14px 12px;border-radius:22px;
  background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.06);
  cursor:pointer;transition:transform .2s,border-color .2s,box-shadow .2s;
}
.cat:active{transform:scale(.97)}
.cat:hover{border-color:rgba(0,240,255,.35);box-shadow:0 0 18px rgba(0,240,255,.12)}
.cat .n{font-size:13px;font-weight:700}
.cat .c{font-size:10px;color:var(--dim);margin-top:5px}
.panel{display:none}.panel.active{display:block}
.toolbar{display:flex;align-items:center;gap:8px;margin-bottom:10px}
.back{
  padding:8px 12px;border-radius:16px;border:1px solid rgba(0,240,255,.28);
  background:rgba(0,240,255,.08);color:var(--gojo-cyan);font-size:12px;font-weight:700;cursor:pointer;
}
.lt{font-size:13px;font-weight:700}
.cmd{
  padding:13px 14px;border-radius:20px;margin-bottom:8px;
  background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.06);cursor:pointer;
  transition:border-color .2s,transform .2s;
}
.cmd:active{transform:scale(.985)}
.cmd:hover{border-color:rgba(0,240,255,.35)}
.cmd .name{font-size:13px;font-weight:700;color:var(--gojo-cyan)}
.cmd .als{font-size:10px;color:#7a8499;margin-top:3px}
.cmd .desc{font-size:11px;color:#b8c0d0;margin-top:5px;line-height:1.35}
.empty{text-align:center;color:#5c6578;padding:28px 8px;font-size:12px}
.toast{
  position:fixed;left:50%;bottom:22px;transform:translateX(-50%) translateY(12px);
  background:rgba(8,12,24,.96);border:1px solid rgba(0,240,255,.4);color:#e8eefc;
  padding:10px 16px;border-radius:999px;font-size:11px;font-weight:700;
  opacity:0;pointer-events:none;transition:.2s;z-index:40;
}
.toast.show{opacity:1;transform:translateX(-50%) translateY(0)}
.ft{text-align:center;font-size:9px;color:#5c6578;letter-spacing:.6px;line-height:1.65;padding:6px 10px 4px;white-space:pre-line}
.ft span{color:var(--gojo-cyan);font-weight:700}
</style>
</head>
<body>
<div class="shell">
  <div class="banner"><img src="${banner}" alt="banner" onerror="this.style.display='none'"/></div>
  <div class="profile-wrap">
    <div class="av-ring"><div class="av">${hasAvatar ? `<img src="${avatarSrc}" alt="dp"/>` : `<div class="fb">${initial}</div>`}</div></div>
    <div class="name">${safeUser}</div>
    <div class="sub">${safeStatus}</div>
    <div class="meta">ID <code>${safeUid}</code> · ${safeBot} · <b id="tot">${total}</b> cmds · <code>${safePrefix}</code></div>
  </div>
  <div class="body">
    <div class="search"><input id="q" type="search" placeholder="Search commands..." autocomplete="off"/></div>
    <div class="tabs">
      <button type="button" class="tab on" id="tabCats">Categories</button>
      <button type="button" class="tab" id="tabAll">All</button>
    </div>
    <div id="home" class="panel active"><div class="grid" id="grid"></div></div>
    <div id="list" class="panel">
      <div class="toolbar"><button type="button" class="back" id="back">← Back</button><div class="lt" id="listTitle"></div></div>
      <div id="cmds"></div>
    </div>
    <div class="ft">★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 <span>𝔒𝔫𝔩𝔶 𝔉𝔦𝔛𝔄</span> ★
𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 <span>𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖</span></div>
  </div>
</div>
<div class="toast" id="toast">Copied</div>
<script>
const DATA=${safeJson};
const PREFIX=${JSON.stringify(String(prefix || '.'))};
(function(){
  const grid=document.getElementById('grid'),home=document.getElementById('home'),list=document.getElementById('list'),cmds=document.getElementById('cmds'),listTitle=document.getElementById('listTitle'),q=document.getElementById('q'),toast=document.getElementById('toast');
  const tabCats=document.getElementById('tabCats'),tabAll=document.getElementById('tabAll');
  const cats=DATA.categories||{},byCat=DATA.byCategory||{},all=DATA.all||[];
  function toastMsg(m){toast.textContent=m;toast.classList.add('show');setTimeout(()=>toast.classList.remove('show'),1300);}
  function copyCmd(name){const t=PREFIX+name;if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(()=>toastMsg('Copied '+t)).catch(()=>toastMsg(t));else toastMsg(t);}
  function esc(s){return String(s||'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));}
  function match(c,f){f=f.toLowerCase();if((c.name||'').toLowerCase().includes(f))return true;if((c.description||'').toLowerCase().includes(f))return true;return (c.aliases||[]).some(a=>String(a).toLowerCase().includes(f));}
  function renderGrid(filter){
    grid.innerHTML='';let shown=0;
    Object.keys(cats).sort().forEach((k)=>{
      const items=(byCat[k]||[]).filter(c=>!filter||match(c,filter));
      if(!items.length&&filter)return;
      const count=filter?items.length:(cats[k]||0);if(!count)return;shown++;
      const el=document.createElement('div');el.className='cat';
      el.innerHTML='<div class="n">'+esc(k)+'</div><div class="c">'+count+' commands</div>';
      el.onclick=()=>openCat(k,filter);grid.appendChild(el);
    });
    if(!shown)grid.innerHTML='<div class="empty">No categories</div>';
  }
  function openCat(name,filter){
    home.classList.remove('active');list.classList.add('active');listTitle.textContent=name;
    renderCmds((byCat[name]||[]).filter(c=>!filter||match(c,filter)));window.scrollTo(0,0);
  }
  function renderCmds(items){
    cmds.innerHTML='';
    if(!items.length){cmds.innerHTML='<div class="empty">No commands</div>';return;}
    items.forEach((c)=>{
      const el=document.createElement('div');el.className='cmd';
      const als=(c.aliases||[]).length?'Aliases: '+(c.aliases||[]).map(a=>PREFIX+a).join(', '):'';
      el.innerHTML='<div class="name">'+esc(PREFIX+c.name)+'</div>'+(als?'<div class="als">'+esc(als)+'</div>':'')+'<div class="desc">'+esc(c.description||'')+'</div>';
      el.onclick=()=>copyCmd(c.name);cmds.appendChild(el);
    });
  }
  function showAll(filter){
    home.classList.remove('active');list.classList.add('active');listTitle.textContent=filter?'Search':'All';
    renderCmds(filter?all.filter(c=>match(c,filter)):all.slice());window.scrollTo(0,0);
  }
  document.getElementById('back').onclick=()=>{list.classList.remove('active');home.classList.add('active');tabCats.classList.add('on');tabAll.classList.remove('on');window.scrollTo(0,0);};
  tabCats.onclick=()=>{tabCats.classList.add('on');tabAll.classList.remove('on');list.classList.remove('active');home.classList.add('active');renderGrid(q.value.trim());};
  tabAll.onclick=()=>{tabAll.classList.add('on');tabCats.classList.remove('on');showAll(q.value.trim());};
  q.addEventListener('input',()=>{const f=q.value.trim();if(f){tabAll.classList.add('on');tabCats.classList.remove('on');showAll(f);}else{tabCats.classList.add('on');tabAll.classList.remove('on');list.classList.remove('active');home.classList.add('active');renderGrid('');}});
  renderGrid('');
})();
</script>
</body>
</html>`;
}

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export default { getMenuHtml };
