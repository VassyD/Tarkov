const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const save=(k,v)=>localStorage.setItem('p:'+k,JSON.stringify(v));
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem('p:'+k))??d}catch(e){return d}};
// Data is fetched from tarkov.dev by a GitHub Action (scripts/fetch-data.mjs) and served from data/ on the same site.
async function gql(_q,key){
  const r=await fetch('data/'+key+'.json');
  if(!r.ok)throw new Error('data/'+key+'.json returned '+r.status+'. Run the "Update Tarkov data" action once');
  return r.json();
}
const fail=e=>{$('#out').innerHTML='<p class="err">Could not load data: '+esc(e.message)+'.</p>'};
const S={get level(){return +load('level',1)||1},get faction(){return load('faction','USEC')}};
const normTasks=a=>a.map(t=>({factionName:'Any',taskRequirements:[],...t,taskRequirements:t.taskRequirements||[]}));
const mine=t=>t.factionName==='Any'||t.factionName===S.faction;
const avail=(t,done)=>!done.has(t.id)&&t.minPlayerLevel<=S.level&&t.taskRequirements.every(r=>done.has(r.task.id));
function nav(on){
  const G=[['Stash',[['index','Dashboard'],['quests','Quests'],['kappa','Kappa'],['hideout','Hideout']]],['Intel',[['ammo','Ammo']]]];
  document.body.insertAdjacentHTML('afterbegin','<aside><b class="brand">RaidLog</b>'+G.map(([g,l])=>`<div class="grp">${g}</div>`+l.map(([h,n])=>`<a href="${h}.html"${h===on?' class="on"':''}>${n}</a>`).join('')).join('')+`<div class="set"><label>Your level<input type="number" id="lvl" min="1" max="79" value="${S.level}"></label><label>Faction<select id="fac"><option>USEC</option><option>BEAR</option></select></label></div></aside>`);
  $('#fac').value=S.faction;
  $('#lvl').onchange=e=>{save('level',Math.max(1,Math.min(79,+e.target.value||1)));location.reload()};
  $('#fac').onchange=e=>{save('faction',e.target.value);location.reload()};
}
function bar(el,n,total){el.innerHTML=`<span class="m">${n} of ${total} done</span><div class="bar"><i style="width:${total?n/total*100:0}%"></i></div>`}
