import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const dir=process.env.AURALIS_MONSTER_TEST_SOURCE;
if(!dir)throw Error('Explicit isolated test source required');
const source=pathToFileURL(resolve(dir)+'/');
const [{getRegionContent},{monsterDescriptors},{createSharedMonsters},{selectFieldTargetsOnce,fieldPlayerSafe}]=await Promise.all([
 'game/js/world/regionContent.js','game/js/monsters/MonsterStream.js','server/sharedMonsters.mjs','server/fieldMonsterMotion.mjs'
].map(p=>import(new URL(p,source))));
const places=['forest','north','ancient','desert'].map(getRegionContent);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const old=(m,c,players,leash,safety)=>{
 const eligible=players.filter(p=>p.hp>0&&distance(m,p)<(m.damageThreat?.has(p.id)||p.id===m.aggroPlayer?Math.max(850,2*leash+40):850));
 const detected=eligible.filter(p=>!(safety?.get(p)??fieldPlayerSafe(c,p)));
 const closest=detected.reduce((best,p)=>!best||distance(m,p)<distance(m,best)?p:best,null);
 return {detected,closest};
};
let seed=25701;
const roll=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
let pointCases=0;
for(const area of places){
 for(let trial=0;trial<420;trial++){
  const m={x:Math.floor(roll()*area.width),y:Math.floor(roll()*area.height),aggroPlayer:'p-3',damageThreat:new Map([['p-4',192]])};
  const leash=[0,125,405,850,1800,Infinity][trial%6];
  const players=Array.from({length:100},(_,i)=>({id:'p-'+i,x:m.x+(roll()-.5)*3500,y:m.y+(roll()-.5)*3500,hp:i%11===2?0:100}));
  players[0].x=m.x+40;players[0].y=m.y;players[1].x=m.x-40;players[1].y=m.y;
  players[5].x=m.x+850+(trial%3-1)*1e-8;players[5].y=m.y;
  players[6].x=NaN;players[7].x=Infinity;delete players[8];
  const safety=trial%5===0?null:new Map(players.filter(Boolean).filter((_,i)=>i%5!==0).map((p,i)=>[p,i%11===0]));
  const a=old(m,area,players,leash,safety),b=selectFieldTargetsOnce(m,area,players,leash,safety);
  assert.equal(a.closest,b.closest);assert.equal(a.detected.length,b.detected.length);
  for(let i=0;i<a.detected.length;i++)assert.equal(a.detected[i],b.detected[i]);
  pointCases++;
 }
}
const positions=places.map(area=>monsterDescriptors(area).filter(p=>p.x>100&&p.y>100&&p.x<area.width-100&&p.y<area.height-100).slice(0,800));
function simulate(fast,clustered){
 let time=100000;
 const mons=createSharedMonsters({now:()=>time,snapshotGrid:true,targetSelection:fast});
 const rooms=clustered?places.slice(1,2):places;
 for(const room of rooms)mons.activate(room);
 const h=createHash('sha256');let strikes=0,effects=0,kills=0,recovered=0,ms=0;
 const dead=new Map();
 for(let t=0;t<42;t++){
  time+=104;
  for(const [j,room] of rooms.entries()){
   const source=positions[clustered?1:j];
   const players=Array.from({length:clustered?100:25},(_,k)=>{
    const anchor=source[clustered?133:((k*37+Math.floor(t/8)*61)%source.length)];
    const angle=(k%16)*Math.PI/8,ring=clustered?10+(k%7)*7:12;
    return {id:'p-'+k,x:anchor.x+(t%5-2)*11+Math.cos(angle)*ring,y:anchor.y+(t%7-3)*9+Math.sin(angle)*ring,
     hp:k%17===2?0:10000,combatant:{level:56}};
   });
   if(t%3===0)for(const k of [1,4,9]){
    const p=players[k],row=mons.peekView(room,{...p,radius:180}).find(x=>x.hp>0);
    if(!row)continue;
    const outcome=mons.resolveStrike(room,{id:row.id,life:row.life,attacker:p.id,damage:t%9===0?100000:67,pose:p});
    h.update(JSON.stringify(outcome));
    if(outcome.kill){kills++;if(!dead.has(room))dead.set(room,new Set());dead.get(room).add(row.id);}
   }
   const start=performance.now();
   mons.step(room,players,(target,monster,t,hit)=>{
    strikes++;if(hit)effects++;h.update(JSON.stringify([target.id,monster.post.id,t,hit??null]));
   },true);
   ms+=performance.now()-start;
   h.update(JSON.stringify([players[1],players[14],players[21]].flatMap(p=>mons.peekView(room,p,true))));
  }
 }
 time+=1_000_000;
 for(const [room,ids] of dead)for(const id of ids){
  const next=mons.inspect(room,id);
  if(next?.hp>0)recovered++;
  h.update(JSON.stringify(next));
 }
 return {ms:+ms.toFixed(2),summary:h.digest('hex'),strikes,effects,kills,recovered};
}
const results={};
for(const [kind,c] of [['clustered',true],['dispersed',false]]){
 const pairs=[];
 for(let i=0;i<4;i++){
  let a,b;
  if(i%2){b=simulate(true,c);a=simulate(false,c);}else{a=simulate(false,c);b=simulate(true,c);}
  assert.deepEqual({...a,ms:null},{...b,ms:null});assert.ok(a.strikes>0&&a.kills>0&&a.recovered>0);
  pairs.push({baseMs:a.ms,candidateMs:b.ms,strikes:a.strikes,effects:a.effects,kills:a.kills,recovered:a.recovered});
 }
 results[kind]=pairs;
}
console.log(JSON.stringify({scenes:places.length,pointCases,players:100,ticks:42,results}));
