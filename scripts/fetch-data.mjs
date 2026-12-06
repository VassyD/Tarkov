// Discovery step: shows the shape of json.tarkov.dev data in the Action log so the real converter can be written from evidence.
import {writeFileSync,mkdirSync} from 'node:fs';
const BASE='https://json.tarkov.dev/';
mkdirSync('data/raw',{recursive:true});
const peek=v=>{
  if(Array.isArray(v))return `array(${v.length}) first=${JSON.stringify(v[0]).slice(0,900)}`;
  if(v&&typeof v==='object'){const k=Object.keys(v);return `object(${k.length} keys) keys=${k.slice(0,15).join(',')} first=${JSON.stringify(v[k[0]]).slice(0,900)}`}
  return String(v).slice(0,300);
};
const SAVE=new Set(['regular/tasks','regular/tasks_en','regular/hideout','regular/hideout_en']);
const PATHS=['endpoints',...SAVE,'regular/items','regular/items_en'];
for(const p of PATHS){
  try{
    const r=await fetch(BASE+p);
    const t=await r.text();
    console.log('==',p,'HTTP',r.status,t.length,'bytes');
    if(!r.ok){console.log(t.slice(0,300));continue}
    let v;try{v=JSON.parse(t)}catch{console.log('not JSON:',t.slice(0,1500));continue}
    console.log(peek(v));
    if(SAVE.has(p))writeFileSync('data/raw/'+p.split('/').pop()+'.json',t);
  }catch(e){console.log('==',p,'failed:',e.message)}
}
