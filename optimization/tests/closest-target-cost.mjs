import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';
const dir=process.env.AURALIS_MONSTER_TEST_SOURCE;
if(!dir)throw Error('Explicit isolated test source required');
const source=pathToFileURL(resolve(dir)+'/');
const [{selectFieldTargetsOnce},{getRegionContent}]=await Promise.all([
 'server/fieldMonsterMotion.mjs','game/js/world/regionContent.js'
].map(p=>import(new URL(p,source))));
const area=getRegionContent('north'),p0={x:600,y:450,aggroPlayer:'fixture-3',damageThreat:new Map()};
const players=Array.from({length:100},(_,i)=>({id:'fixture-'+i,hp:100,x:511+i%7,y:502+i%9}));
const safe=new Map(players.map(p=>[p,false]));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const base=()=>{
 const eligible=players.filter(p=>p.hp>0&&dist(p0,p)<(p0.damageThreat?.has(p.id)||p.id===p0.aggroPlayer?Math.max(850,2*425+40):850));
 const detected=eligible.filter(p=>!(safe.get(p)));
 return {detected,closest:detected.reduce((best,p)=>!best||dist(p0,p)<dist(p0,best)?p:best,null)};
};
const candidate=()=>selectFieldTargetsOnce(p0,area,players,425,safe);
const initial=base();assert.deepEqual(candidate(),initial);
function times(fn){
 const t=performance.now();let count=0;
 for(let i=0;i<20000;i++){const out=fn();count+=out.detected.length;}
 assert.equal(count,2_000_000);
 return +(performance.now()-t).toFixed(2);
}
const data=[];
for(let i=0;i<6;i++){
 let a,b;if(i%2){b=times(candidate);a=times(base);}else{a=times(base);b=times(candidate);}
 data.push({baseMs:a,candidateMs:b});
}
const original=Math.hypot;
function count(fn){
 let n=0;
 Math.hypot=(...x)=>{n++;return original(...x);};
 try{fn();}finally{Math.hypot=original;}
 return n;
}
const old=count(base),next=count(candidate);
assert.equal(old,298);assert.equal(next,100);
console.log(JSON.stringify({detected:initial.detected.length,baseDistances:old,candidateDistances:next,selectionsPerSample:20000,data}));
