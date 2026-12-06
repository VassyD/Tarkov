// Builds data/tasks.json, hideout.json and ammo.json from json.tarkov.dev (the GraphQL API at api.tarkov.dev has been down since July).
import {writeFileSync,mkdirSync} from 'node:fs';
const BASE='https://json.tarkov.dev/regular/';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function get(p,must=true){
  for(let i=1;i<=3;i++){
    try{const r=await fetch(BASE+p);if(!r.ok)throw new Error('HTTP '+r.status);return await r.json()}
    catch(e){console.log(p,'attempt',i,'failed:',e.message);if(i<3)await sleep(20000)}
  }
  if(must){console.error('giving up on',p);process.exit(1)}
  return null;
}
const T=await get('tasks'),Ten=await get('tasks_en'),H=await get('hideout'),Hen=await get('hideout_en'),I=await get('items'),Ien=await get('items_en');
const TR=await get('traders',false),TRen=await get('traders_en',false);
const MP=await get('maps',false),MPen=await get('maps_en',false);
const iname=id=>Ien.data[id+' Name']||String(id);
// Fallback trader names, used only if the traders files can't be read.
const trName={'54cb50c76803fa8b248b4571':'Prapor','54cb57776803fa99248b456e':'Therapist','58330581ace78e27b8b10cee':'Skier','5935c25fb3acc3127c3d8cd9':'Peacekeeper','5a7c2eca46aef81a7ca2145d':'Mechanic','5ac3b934156ae10c4430e83c':'Ragman','5c0647fdd443bc2504c2d371':'Jaeger','579dc571d53a0658a154fbec':'Fence'};
if(TR&&TRen){const d=TR.data?.traders??TR.data??{};for(const v of Object.values(d)){const n=TRen.data?.[v?.name];if(n&&v?.id)trName[v.id]=n}}

const mapName={};
if(MP&&MPen){const d=MP.data?.maps??MP.data??{};for(const m of Object.values(d)){const n=MPen.data?.[m?.name];if(n&&m?.id)mapName[m.id]=n}}

const raw=Object.values(T.data.tasks??T.data),td=Ten.data;
const rid=r=>r?.task?.id??r?.task??r?.taskId??r?.id;
// Rewards: the layout of finishRewards was not visible in earlier logs, so this reads the usual keys defensively.
const refId=x=>x==null?undefined:typeof x==='object'?x.id:x;
const rewardLines=fr=>{
  const out=[];if(!fr||typeof fr!=='object')return out;
  const arr=k=>Array.isArray(fr[k])?fr[k]:[];
  for(const x of arr('items')){
    const inner=Array.isArray(x.items)?x.items:[x];
    for(const y of inner){const id=refId(y.item??y.itemId??y.id);if(typeof id==='string')out.push((x.count||y.count||1)>1?`${x.count||y.count}× ${iname(id)}`:iname(id))}
  }
  for(const x of arr('traderStanding')){const n=trName[refId(x.trader)];if(n&&typeof x.standing==='number')out.push(`${n} reputation ${x.standing>0?'+':''}${x.standing}`)}
  for(const x of arr('offerUnlock')){const id=refId(x.item),n=trName[refId(x.trader)];if(typeof id==='string')out.push(`Unlocks ${iname(id)}${n?' at '+n+(x.level?' LL'+x.level:''):''}`)}
  for(const x of arr('traderUnlock')){const n=trName[refId(x.trader)];if(n)out.push(`Unlocks trader ${n}`)}
  for(const x of arr('skillLevelReward')){if(x.name)out.push(`${x.name} +${x.level}`)}
  return out;
};
let rwHit=0;
let dTotal=0,dHit=0;
const tasks=raw.map(t=>({
  id:t.id,name:td[t.name]??t.name,minPlayerLevel:t.minPlayerLevel??1,kappaRequired:!!t.kappaRequired,factionName:t.factionName||'Any',
  trader:{name:trName[t.trader]??String(t.trader)},
  map:(()=>{const ids=[typeof t.map==='object'?t.map?.id:t.map,...(t.objectives||[]).flatMap(o=>o.maps||[])];const n=[...new Set(ids.map(i=>mapName[i]).filter(Boolean))];return n.length?{name:n.join(', ')}:null})(),
  experience:t.experience||0,rewards:(()=>{const r=rewardLines(t.finishRewards);if(r.length)rwHit++;return r})(),wikiLink:t.wikiLink||'',image:t.taskImageLink||'',
  traderLevels:(t.traderRequirements||[]).filter(r=>r.requirementType==='level'&&trName[r.trader]).map(r=>({trader:trName[r.trader],level:r.value})),
  taskRequirements:(t.taskRequirements||[]).filter(r=>!r.status||r.status.includes('complete')).map(r=>({task:{id:rid(r)}})).filter(r=>typeof r.task.id==='string'),
  objectives:(t.objectives||[]).map(o=>{
    const txt=td[o.description]??td[o.description+' description']??td[o.id];dTotal++;if(txt)dHit++;
    const out={description:txt||o.type||''};
    const f=Array.isArray(o.items)?o.items[0]:o.item,iid=typeof f==='object'?f?.id:f;
    if(typeof iid==='string'){out.item={id:iid,name:iname(iid)};out.count=o.count||1;out.foundInRaid=!!o.foundInRaid}
    return out;
  })
}));

// Only a few tasks carry the kappaRequired flag in this data, so also mark every task on Collector's prerequisite chain.
const byId=Object.fromEntries(tasks.map(t=>[t.id,t]));
const colTask=tasks.find(t=>t.name==='Collector');
if(colTask){const seen=new Set(),st=[colTask.id];while(st.length){const id=st.pop();if(seen.has(id)||!byId[id])continue;seen.add(id);byId[id].taskRequirements.forEach(r=>st.push(r.task.id))}
  tasks.forEach(t=>{if(seen.has(t.id))t.kappaRequired=true})}

const hd=H.data.hideoutStations??H.data.stations??H.data;
const stations=Object.values(hd).filter(s=>s&&Array.isArray(s.levels)).map(s=>({id:s.id,name:Hen.data[s.name]??s.name,
  levels:s.levels.map(l=>({level:l.level,itemRequirements:(l.itemRequirements||[]).map(r=>({count:r.count,item:{id:r.item?.id??r.item,name:iname(r.item?.id??r.item)}}))}))}));

const items=Object.values(I.data.items??I.data);
const ammoRaw=items.filter(i=>(i.types||[]).includes('ammo')&&!i.types.includes('grenade'));
const ammo=ammoRaw.map(i=>{const p=i.properties||i;return{item:{name:Ien.data[i.name]??i.name},caliber:String(p.caliber??''),damage:p.damage??'',penetrationPower:p.penetrationPower??'',armorDamage:p.armorDamage??'',initialSpeed:p.initialSpeed??''}});

const market=items.map(i=>{const sells=(i.sellToTrader||[]).filter(x=>x.priceRUB>0).sort((a,b)=>b.priceRUB-a.priceRUB);
  return{id:i.id,name:Ien.data[i.name]??i.name,price:i.avg24hPrice||i.lastLowPrice||0,slots:Math.max(1,(i.width||1)*(i.height||1)),
    trader:sells[0]?{name:trName[sells[0].trader]??'Trader',price:sells[0].priceRUB}:null,change:i.changeLast48hPercent??null,icon:i.iconLink||''}}).filter(i=>i.price>0||i.trader);

mkdirSync('data',{recursive:true});
writeFileSync('data/tasks.json',JSON.stringify({tasks}));
writeFileSync('data/hideout.json',JSON.stringify({hideoutStations:stations}));
writeFileSync('data/items.json',JSON.stringify({items:market}));
writeFileSync('data/ammo.json',JSON.stringify({ammo}));

// Diagnostics for checking the conversion in the Action log.
console.log('tasks',tasks.length,'| kappaRequired',tasks.filter(t=>t.kappaRequired).length,'| objective text resolved',dHit,'of',dTotal);
console.log('rewards: tasks with item/standing rewards',rwHit,'| finishRewards keys:',[...new Set(raw.flatMap(t=>Object.keys(t.finishRewards||{})))].join(','),'| sample:',JSON.stringify(raw.find(t=>t.finishRewards&&Object.keys(t.finishRewards).length)?.finishRewards).slice(0,500));
const bl=raw.find(t=>(td[t.name]||'')==='A Big Loss');
console.log('A Big Loss:',bl?JSON.stringify({minPlayerLevel:bl.minPlayerLevel,traderRequirements:bl.traderRequirements,taskRequirements:bl.taskRequirements}):'not found');
console.log('tasks with traderRequirements:',raw.filter(t=>(t.traderRequirements||[]).length).length,'| sample:',JSON.stringify(raw.find(t=>(t.traderRequirements||[]).length)?.traderRequirements));
console.log('task keys:',Object.keys(raw[0]).join(','));
console.log('requirement sample:',JSON.stringify(raw.find(t=>t.taskRequirements?.length)?.taskRequirements?.[0]));
console.log('factions:',[...new Set(tasks.map(t=>t.factionName))].join(','),'| traders:',[...new Set(tasks.map(t=>t.trader.name))].join(','));
const col=tasks.find(t=>t.name==='Collector');
console.log('Collector item objectives:',col?col.objectives.filter(o=>o.item).length:'task not found');
if(col)console.log('Collector items:',col.objectives.filter(o=>o.item).map(o=>o.item.name+(o.count>1?' x'+o.count:'')).join(' | '));
console.log('market items',market.length,'| maps resolved',Object.keys(mapName).length,'| tasks with a map',tasks.filter(t=>t.map).length);
console.log('hideout stations',stations.length,'| ammo',ammo.length);
const bullet=ammoRaw[0];
console.log('ammo item keys:',Object.keys(bullet).join(','));
console.log('ammo item detail:',JSON.stringify(Object.fromEntries(Object.entries(bullet).filter(([k,v])=>!/Link|rice|Offer|^(width|height|weight|updated|discardLimit|categories|handbookCategories|containsItems|types)$/.test(k)))).slice(0,1500));
console.log('objective sample:',JSON.stringify(raw.find(t=>t.objectives?.length)?.objectives[0],(k,v)=>k==='zones'?undefined:v).slice(0,500));
