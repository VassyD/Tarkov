import {writeFileSync,mkdirSync} from 'node:fs';
const API='https://api.tarkov.dev/graphql';
const Q={
  tasks:'{tasks{id name minPlayerLevel kappaRequired trader{name} map{name} objectives{description}}}',
  hideout:'{hideoutStations{id name levels{level itemRequirements{count item{name}}}}}',
  ammo:'{ammo{item{name} caliber damage penetrationPower armorDamage initialSpeed}}'
};
mkdirSync('data',{recursive:true});
for(const [key,query] of Object.entries(Q)){
  const r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query})});
  const t=await r.text();
  if(!r.ok){console.error(key,'HTTP',r.status,t.slice(0,300));process.exit(1)}
  const j=JSON.parse(t);
  if(j.errors){console.error(key,'GraphQL',JSON.stringify(j.errors).slice(0,300));process.exit(1)}
  writeFileSync(`data/${key}.json`,JSON.stringify(j.data));
  console.log(key,'ok',t.length,'bytes');
}
