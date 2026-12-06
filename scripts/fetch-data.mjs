import {writeFileSync,mkdirSync} from 'node:fs';
const API='https://api.tarkov.dev/graphql';
const Q={
  tasks:'{tasks{id name minPlayerLevel kappaRequired factionName trader{name} map{name} taskRequirements{task{id}} objectives{description ... on TaskObjectiveItem{count foundInRaid item{id name}}}}}',
  hideout:'{hideoutStations{id name levels{level itemRequirements{count item{name}}}}}',
  ammo:'{ammo{item{name} caliber damage penetrationPower armorDamage initialSpeed}}'
};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
mkdirSync('data',{recursive:true});
let failed=0;
for(const [key,query] of Object.entries(Q)){
  let ok=false;
  for(let attempt=1;attempt<=4&&!ok;attempt++){
    try{
      const r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query})});
      const t=await r.text();
      if(!r.ok)throw new Error('HTTP '+r.status+' '+t.slice(0,200));
      const j=JSON.parse(t);
      if(j.errors)throw new Error('GraphQL '+JSON.stringify(j.errors).slice(0,200));
      writeFileSync(`data/${key}.json`,JSON.stringify(j.data));
      console.log(key,'ok',t.length,'bytes');ok=true;
    }catch(e){
      console.error(key,'attempt',attempt,'failed:',e.message);
      if(attempt<4)await sleep(30000);
    }
  }
  if(!ok)failed++;
}
process.exit(failed?1:0);
