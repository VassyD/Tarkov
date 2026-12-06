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
  let cfg;try{const r=await fetch('config.json');if(!r.ok)return null;cfg=await r.json()}catch(e){return null}
  if(!cfg.supabaseUrl||!cfg.supabaseKey)return null;
  await new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js';s.onload=ok;s.onerror=no;document.head.appendChild(s)});
  sb=supabase.createClient(cfg.supabaseUrl,cfg.supabaseKey);
  const {data:{session}}=await sb.auth.getSession();
  if(session&&await pull())location.reload();
  return session;
}
function acct(session){
  const el=$('#acct');
  if(session===null){el.innerHTML='<span class="m">Sync is not set up.</span>';return}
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
function nav(on){
  const G=[['Stash',[['index','Dashboard'],['quests','Quests'],['kappa','Kappa'],['hideout','Hideout']]],['Intel',[['maps','Maps'],['ammo','Ammo'],['market','Market']]]];
  document.body.insertAdjacentHTML('afterbegin','<aside><b class="brand">RaidLog</b>'+G.map(([g,l])=>`<div class="grp">${g}</div>`+l.map(([h,n])=>`<a href="${h}.html"${h===on?' class="on"':''}>${n}</a>`).join('')).join('')+`<div class="set"><label>Your level<input type="number" id="lvl" min="1" max="79" value="${S.level}"></label><label>Faction<select id="fac"><option>USEC</option><option>BEAR</option></select></label></div><div class="set" id="acct"></div></aside>`);
  $('#fac').value=S.faction;
  $('#lvl').onchange=e=>{save('level',Math.max(1,Math.min(79,+e.target.value||1)));setTimeout(()=>location.reload(),200)};
  $('#fac').onchange=e=>{save('faction',e.target.value);setTimeout(()=>location.reload(),200)};
  initSync().then(acct).catch(()=>{$('#acct').innerHTML='<span class="m">Sync is unavailable right now.</span>'});
}
function bar(el,n,total){el.innerHTML=`<span class="m">${n} of ${total} done</span><div class="bar"><i style="width:${total?n/total*100:0}%"></i></div>`}
