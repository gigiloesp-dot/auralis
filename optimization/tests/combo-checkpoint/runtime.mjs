import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {places} from './authored-fixture.mjs';
import {createFieldSkillRuntime} from '../combined-long/server/fieldSkillRuntime.mjs';
import {createSharedMonsters} from '../combined-long/server/sharedMonsters.mjs';
import {castAssassinExpansion} from '../combined-long/game/js/combat/assassinSkillEffects.js';
import {getRegionContent} from '../combined-long/game/js/world/regionContent.js';
import {createCharacter} from '../combined-long/game/js/characters/Character.js';
import {prepareSkill} from '../combined-long/game/js/combat/skillRuntime.js';
export const context=Object.freeze({account:'test-authored-0',slot:1,visit:'100000-0',region:'forest',mode:'single-quick-cuts-v1'});
export const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const START=100000,CUT=100080,INTERRUPTED_CUT=100170,id='assassin_9';
const clean=x=>JSON.parse(JSON.stringify(x));
export function build(saved=null,{changedLife=false}={}){
 let time=saved?.time??START,generator=saved?.rng??78755;
 const rng=()=>((generator=(Math.imul(generator,1664525)+1013904223)>>>0)/4294967296);
 const area=getRegionContent(context.region),place=places()[0],actor=saved?structuredClone(saved.hero):createCharacter({name:context.account,classId:'assassin',x:place.x,y:place.y,region:'forest',level:40,learnedSkills:{[id]:1},skillSlots:[id]});
 const shared=createSharedMonsters({now:()=>time,snapshotGrid:true});shared.activate(area);
 const target=shared.actors(area,actor).find(m=>m.id===place.target.id);assert(target?.alive);
 if(changedLife)target.life++;
 const combat=[],events=[],waves=[];
 const runtime=createFieldSkillRuntime({content:area,actor,monsters:a=>shared.actors(area,a),authoredBasics:true,now:time,
  deal(m,damage,at,props){
   const result=shared.resolveStrike(area,{id:m.id,life:m.life,attacker:context.account+'\0'+context.slot,damage,pose:{id:'fixture-assassin',x:actor.x,y:actor.y}});
   if(result.dealt>0)combat.push({id:m.id,life:m.life,damage:result.dealt,at,critical:props.critical,magic:props.magic});
   if(result.kill)throw Error('fixture requires surviving target');
   return result;
  },events:e=>events.push(e)});
 const c=runtime.context;
 const withClock=f=>{const a=Date.now,b=Math.random;Date.now=()=>time;Math.random=rng;try{return f();}finally{Date.now=a;Math.random=b;}};
 const bindings=new Set();
 let source=null,interrupted=false,completed=0,strikes=0;
 const native=c.strike;
 c.strike=function(...args){strikes++;return native.call(c,...args);};
 function wrapped({at,n,run},life,restored=false){
  return ()=>{
   const before=strikes;const already=interrupted;
   if(restored&&target.life!==life){interrupted=true;waves.push({n,at,outcome:'stale-life'});return;}
   if(restored&&interrupted){waves.push({n,at,outcome:'interrupted'});completed=n;return;}
   run();
   if(strikes===before)interrupted=true;
   completed=n;
   waves.push({n,at,outcome:strikes>before?'attempt':already?'interrupted':'new-interruption'});
  };
 }
 function restore(checkpoint){
  assert(checkpoint.version===1&&[CUT,INTERRUPTED_CUT].includes(checkpoint.time)&&Number.isInteger(checkpoint.rng)&&checkpoint.rng>=0&&checkpoint.rng<=0xffffffff);
  assert.deepEqual(checkpoint.context,context);
  assert(actor.name===context.account&&actor.region===context.region&&actor.classId==='assassin'&&actor.hp>0);
  const {cast,enemy,pending}=checkpoint;
  if(bindings.has(cast.key))throw Error('combo already restored');
  if(enemy.id!==target.id||enemy.life!==target.life||!target.alive)throw Error('stale combo target life');
  if(enemy.maxHp!==target.maxHp||enemy.hp<=0||enemy.hp>target.maxHp||enemy.x!==target.x||enemy.y!==target.y||
    !Array.isArray(enemy.contributors)||enemy.contributors.length!==1||enemy.contributors[0]!==context.account+'\0'+context.slot)throw Error('unsupported target state');
  const expectedCompleted=checkpoint.time===CUT?1:2;
  if(cast.key!=='quick-cuts:100000:1'||cast.at!==START||cast.id!==id||cast.completed!==expectedCompleted||
    typeof cast.interrupted!=='boolean'||(cast.completed===1&&cast.interrupted)||!Number.isFinite(cast.multiplier)||cast.rank!==1||
    cast.cooldownUntil!==actor.combatCooldowns?.[id])throw Error('invalid combo descriptor');
  assert.deepEqual(pending,[{n:2,at:START+160},{n:3,at:START+320}].slice(expectedCompleted-1));
  assert(pending.every(x=>x.at>checkpoint.time));
  const knowledge=withClock(()=>prepareSkill({...actor,mp:actor.maxMp},id,START,new Map()));
  assert(knowledge.ok&&knowledge.rank===cast.rank&&knowledge.multiplier===cast.multiplier&&knowledge.effect==='quickCuts');
  target.hp=enemy.hp;target.contributors=new Set(enemy.contributors);
  const schedule=c.schedule,strike=c.strike,facing=c.scene.facing;
  const built=[];let suppressed=0;
  c.schedule=(at,run)=>{built.push({at,n:2+built.length,run});};
  c.strike=()=>{suppressed++;}; // native first impact constructor must not execute a second hit
  try{
   withClock(()=>castAssassinExpansion(c,{effect:'quickCuts',multiplier:cast.multiplier,rank:cast.rank,skill:knowledge.skill},target,cast.at,()=>{throw Error('no retreat');}));
  }finally{c.schedule=schedule;c.strike=strike;c.scene.facing=facing;}
  assert.equal(suppressed,1);assert.deepEqual(built.map(({run,...d})=>d),[{n:2,at:START+160},{n:3,at:START+320}]);
  completed=cast.completed;interrupted=cast.interrupted;source=cast;
  for(const entry of built.filter(s=>s.n>completed))c.schedule(entry.at,wrapped(entry,enemy.life,true));
  bindings.add(cast.key);
 }
 if(saved)restore(saved);
 return {target,combat,waves,events,actor,
  launch(){
   assert(!source&&!saved);
   const desc=withClock(()=>prepareSkill(actor,id,time,c.cooldowns));assert(desc.ok&&desc.effect==='quickCuts');
   const original=c.schedule;
   let n=1;
   c.schedule=(at,run)=>original.call(c,at,wrapped({at,n:++n,run},target.life));
   try{assert(withClock(()=>runtime.cast({id,targetId:target.id,facing:0},time)).ok);}finally{c.schedule=original;}
   assert.equal(strikes,1);assert.equal(combat.length,1);assert.equal(c.pendingEffects.length,2);
   source={key:'quick-cuts:100000:1',at:START,id,rank:desc.rank,multiplier:desc.multiplier,cooldownUntil:c.cooldowns.get(id)};completed=1;
  },
  step(t){assert(t>=time);time=t;withClock(()=>runtime.step(t));return {time,hp:target.hp,mp:actor.mp,pending:c.pendingEffects.map(x=>x.at)};},
  restoreAgain(){restore(saved);},
  checkpoint(){
   assert([CUT,INTERRUPTED_CUT].includes(time));assert(source);
   const pending=c.pendingEffects.map((s,i)=>({n:completed+i+1,at:s.at}));
   return clean({version:1,context,time,rng:generator,hero:actor,enemy:{id:target.id,life:target.life,hp:target.hp,maxHp:target.maxHp,x:target.x,y:target.y,contributors:[...target.contributors]},
    cast:{...source,completed,interrupted},pending});
  }
 };
}
