const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const save=(k,v)=>localStorage.setItem('p:'+k,JSON.stringify(v));
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem('p:'+k))??d}catch(e){return d}};
// Data is fetched from tarkov.dev by a GitHub Action (scripts/fetch-data.mjs) and served from data/ on the same site.
async function gql(_query,key){
  const r=await fetch('data/'+key+'.json');
  if(!r.ok)throw new Error('data/'+key+'.json returned '+r.status+'. Run the "Update Tarkov data" action once');
  return r.json();
}
const fail=e=>{$('#out').innerHTML='<p class="err">Could not load data: '+esc(e.message)+'.</p>'};
function nav(on){
  const L=[['index.html','Home'],['quests.html','Quests'],['hideout.html','Hideout'],['ammo.html','Ammo']];
  document.body.insertAdjacentHTML('afterbegin','<header><b>RaidLog</b>'+L.map(l=>`<a href="${l[0]}"${l[0].startsWith(on)?' class="on"':''}>${l[1]}</a>`).join('')+'</header>');
}
function bar(el,n,total){el.innerHTML=`<span class="m">${n} of ${total} done</span><div class="bar"><i style="width:${total?n/total*100:0}%"></i></div>`}
