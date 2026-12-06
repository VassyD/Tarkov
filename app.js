const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const KEYS=['done','hideout','kappaItems','level','faction'];
let sb=null,pushTimer=null;
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem('p:'+k))??d}catch(e){return d}};
const save=(k,v)=>{localStorage.setItem('p:'+k,JSON.stringify(v));localStorage.setItem('p:updated',String(Date.now()));
  if(sb){clearTimeout(pushTimer);pushTimer=setTimeout(()=>push().catch(()=>{}),1500)}};
// Data is fetched from json.tarkov.dev by a GitHub Action (scripts/fetch-data.mjs) and served from data/ on the same site.
async function gql(_q,key){
  const r=await fetch('data/'+key+'.json',{cache:'no-cache'});
  if(!r.ok)throw new Error('data/'+key+'.json returned '+r.status+'. Run the "Update Tarkov data" action once');
  return r.json();
}
const fail=e=>{$('#out').innerHTML='<p class="err">Could not load data: '+esc(e.message)+'.</p>'};
const S={get level(){return +load('level',1)||1},get faction(){return load('faction','USEC')}};
const normTasks=a=>a.map(t=>({factionName:'Any',taskRequirements:[],...t,taskRequirements:t.taskRequirements||[]}));
const mine=t=>t.factionName==='Any'||t.factionName===S.faction;
const avail=(t,done)=>!done.has(t.id)&&t.minPlayerLevel<=S.level&&t.taskRequirements.every(r=>done.has(r.task.id));

// Optional sync through Supabase. Switched on by filling in config.json (see SETUP.md).
async function push(){
  const {data:{session}}=await sb.auth.getSession();if(!session)return;
  const d={};KEYS.forEach(k=>{const v=localStorage.getItem('p:'+k);if(v!==null)d[k]=JSON.parse(v)});
  const ts=Date.now();
  const {error}=await sb.from('progress').upsert({user_id:session.user.id,data:d,updated_at:new Date(ts).toISOString()});
  if(error)throw error;localStorage.setItem('p:updated',String(ts));
}
async function pull(){
  const {data,error}=await sb.from('progress').select('data,updated_at').maybeSingle();
  if(error)throw error;
  const local=+localStorage.getItem('p:updated')||0,remote=data?new Date(data.updated_at).getTime():0;
  if(remote>local){KEYS.forEach(k=>{if(k in data.data)localStorage.setItem('p:'+k,JSON.stringify(data.data[k]))});localStorage.setItem('p:updated',String(remote));return true}
  if(local>remote)await push();
  return false;
}
async function initSync(){
  let cfg;try{const r=await fetch('config.json',{cache:'no-cache'});if(!r.ok){window.syncWhy='config.json returned '+r.status;return null}cfg=await r.json()}catch(e){window.syncWhy='config.json is not valid JSON: '+e.message;return null}
  cfg.supabaseUrl=(cfg.supabaseUrl||'').trim().replace(/\/+$/,'');cfg.supabaseKey=(cfg.supabaseKey||'').trim();
  if(!cfg.supabaseUrl||!cfg.supabaseKey){window.syncWhy='config.json has an empty '+(cfg.supabaseUrl?'supabaseKey':'supabaseUrl');return null}
  if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(cfg.supabaseUrl)){window.syncWhy='supabaseUrl should look like https://abcd.supabase.co (no /rest/v1 or other path)';return null}
  await new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js';s.onload=ok;s.onerror=no;document.head.appendChild(s)});
  sb=supabase.createClient(cfg.supabaseUrl,cfg.supabaseKey);
  const {data:{session}}=await sb.auth.getSession();
  if(session&&await pull())location.reload();
  return session||false;
}
function acct(session){
  const el=$('#acct');
  if(session===null){el.innerHTML='<span class="m">Sync is not set up: '+esc(window.syncWhy||'unknown')+'</span>';return}
  if(!session){
    el.innerHTML='<label>Sync progress<input type="email" id="em" placeholder="you@email.com"></label><button id="sl">Email me a sign-in link</button><span class="m" id="sm"></span>';
    $('#sl').onclick=async()=>{const email=$('#em').value.trim();if(!email)return;
      const {error}=await sb.auth.signInWithOtp({email,options:{emailRedirectTo:location.origin+location.pathname}});
      $('#sm').textContent=error?error.message:'Check your email for the sign-in link.'};
  }else{
    el.innerHTML=`<span class="m">Synced as ${esc(session.user.email)}</span><button id="so">Sign out</button>`;
    $('#so').onclick=async()=>{await sb.auth.signOut();location.reload()};
  }
}
const ICON={
 home:'<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
 target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
 flame:'<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z"/>',
 building:'<rect x="4" y="3" width="16" height="18"/><path d="M8 7h2M14 7h2M8 11h2M14 11h2M8 15h2M14 15h2"/>',
 map:'<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
 crosshair:'<circle cx="12" cy="12" r="8"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',
 trend:'<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
 search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
 chev:'<path d="M6 9l6 6 6-6"/>'};
const svg=(n,z=18)=>`<svg width="${z}" height="${z}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;
const icon=id=>`https://assets.tarkov.dev/${id}-icon.webp`;
function nav(on){
  document.head.insertAdjacentHTML('beforeend','<link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;700&display=swap" rel="stylesheet">');
  const G=[['Stash',[['index','Dashboard','home'],['quests','Quests','target'],['kappa','Kappa','flame'],['hideout','Hideout','building']]],['Intel',[['maps','Maps','map'],['ammo','Ammo','crosshair'],['market','Market','trend']]]];
  let closed=[];try{closed=JSON.parse(localStorage.getItem('p:navClosed')||'[]')}catch(e){}
  document.body.insertAdjacentHTML('afterbegin',
   '<aside><a class="brand" href="index.html"><span class="logo">R</span>RAIDLOG</a><nav>'
   +G.map(([g,l])=>`<details class="navg" data-g="${g}"${closed.includes(g)?'':' open'}><summary>${g}${svg('chev',16)}</summary>${l.map(([h,n,ic])=>`<a href="${h}.html"${h===on?' class="on"':''}>${svg(ic)}${n}</a>`).join('')}</details>`).join('')
   +'</nav></aside>'
   +`<header class="top"><div class="search">${svg('search',16)}<input id="gs" type="search" placeholder="Search quests... (Ctrl+K)" aria-label="Search quests"></div>`
   +`<div class="topr"><select id="fac" aria-label="Faction"><option>USEC</option><option>BEAR</option></select><label class="lvl">LVL <input type="number" id="lvl" min="1" max="79" value="${S.level}" aria-label="Your level"></label>`
   +'<div class="signwrap"><button id="signin" class="btn">Sign in</button><div class="pop" id="acct" hidden></div></div></div></header>');
  document.querySelectorAll('.navg').forEach(d=>d.addEventListener('toggle',()=>{
    const c=[...document.querySelectorAll('.navg:not([open])')].map(x=>x.dataset.g);localStorage.setItem('p:navClosed',JSON.stringify(c))}));
  $('#fac').value=S.faction;
  $('#lvl').onchange=e=>{save('level',Math.max(1,Math.min(79,+e.target.value||1)));setTimeout(()=>location.reload(),200)};
  $('#fac').onchange=e=>{save('faction',e.target.value);setTimeout(()=>location.reload(),200)};
  $('#gs').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.value.trim())location.href='quests.html?q='+encodeURIComponent(e.target.value.trim())});
  document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('#gs').focus()}});
  $('#signin').onclick=e=>{e.stopPropagation();$('#acct').hidden=!$('#acct').hidden};
  document.addEventListener('click',e=>{if(!e.target.closest('.signwrap'))$('#acct').hidden=true});
  initSync().then(ses=>{acct(ses);$('#signin').textContent=ses?'Synced':(ses===null?'Sync off':'Sign in')}).catch(()=>{$('#acct').innerHTML='<span class="m">Sync is unavailable right now.</span>'});
}
function bar(el,n,total){el.innerHTML=`<span class="m">${n} of ${total} done</span><div class="bar"><i style="width:${total?n/total*100:0}%"></i></div>`}
