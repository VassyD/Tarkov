const API='https://api.tarkov.dev/graphql';
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const save=(k,v)=>localStorage.setItem('p:'+k,JSON.stringify(v));
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem('p:'+k))??d}catch(e){return d}};
async function gql(q,key){
  try{const c=JSON.parse(localStorage.getItem('c:'+key)||'null');if(c&&Date.now()-c.t<36e5)return c.d}catch(e){}
  // No custom headers on either request, so the browser skips the CORS preflight that was failing.
  let r;
  try{r=await fetch(API+'?query='+encodeURIComponent(q))}catch(e){r=null}
  if(!r||!r.ok)r=await fetch(API,{method:'POST',body:JSON.stringify({query:q})});
  if(!r.ok)throw new Error('HTTP '+r.status);
  const j=await r.json();if(j.errors)throw new Error(j.errors[0].message);
  try{localStorage.setItem('c:'+key,JSON.stringify({t:Date.now(),d:j.data}))}catch(e){}
  return j.data;
}
const fail=e=>{$('#out').innerHTML='<p class="err">Could not load data from api.tarkov.dev ('+esc(e.message)+'). Reload to try again.</p>'};
function nav(on){
  const L=[['index.html','Home'],['quests.html','Quests'],['hideout.html','Hideout'],['ammo.html','Ammo']];
  document.body.insertAdjacentHTML('afterbegin','<header><b>RaidLog</b>'+L.map(l=>`<a href="${l[0]}"${l[0].startsWith(on)?' class="on"':''}>${l[1]}</a>`).join('')+'</header>');
}
function bar(el,n,total){el.innerHTML=`<span class="m">${n} of ${total} done</span><div class="bar"><i style="width:${total?n/total*100:0}%"></i></div>`}
