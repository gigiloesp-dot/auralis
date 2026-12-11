import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {places} from './authored-fixture.mjs';
import {createFieldSkillRuntime} from '../combined-long/server/fieldSkillRuntime.mjs';
import {createSharedMonsters} from '../combined-long/server/sharedMonsters.mjs';
import {MonsterSystem} from '../combined-long/game/js/monsters/MonsterSystem.js';
import {getRegionContent} from '../combined-long/game/js/world/regionContent.js';
import {createCharacter} from '../combined-long/game/js/characters/Character.js';
import {projectileSpec} from '../combined-long/game/js/combat/projectiles.js';
import {combatSpec} from '../combined-long/game/js/combat/skillRuntime.js';
export const context=Object.freeze({account:'test-authored-1',slot:1,visit:'100000-1',region:'forest',mode:'single-archer-basic-v1'});
export const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const START=100300,CUT=100400;
const clean=x=>JSON.parse(JSON.stringify(x));
export function build(saved=null,{changedLife=false}={}){
 let time=saved?.time??START,generator=saved?.rng??78755;
 const rng=()=>((generator=(Math.imul(generator,1664525)+1013904223)>>>0)/4294967296);
 const area=getRegionContent(context.region),place=places()[1],actor=saved?structuredClone(saved.hero):createCharacter({name:context.account,classId:'archer',x:place.x,y:place.y,region:'forest',level:40});
 const shared=createSharedMonsters({now:()=>time,snapshotGrid:true});shared.activate(area);
 const byId=id=>shared.actors(area,actor).find(m=>m.id===id);
 const target=byId(place.target.id);assert(target?.alive);
 if(changedLife)target.life++;
 const combat=[],events=[];
 const runtime=createFieldSkillRuntime({content:area,actor,monsters:a=>shared.actors(area,a),authoredBasics:true,now:time,
  deal(m,damage,at,props){
   const result=shared.resolveStrike(area,{id:m.id,life:m.life,attacker:context.account+'\0'+context.slot,damage,pose:{id:'fixture-archer',x:actor.x,y:actor.y}});
   if(result.dealt>0)combat.push({id:m.id,life:m.life,damage:result.dealt,at,critical:props.critical,magic:props.magic});
   if(result.kill)throw Error('fixture requires surviving target');
   return result;
  },events:e=>events.push(e)});
 const c=runtime.context;
 const withClock=f=>{const a=Date.now,b=Math.random;Date.now=()=>time;Math.random=rng;try{return f();}finally{Date.now=a;Math.random=b;}};
 const bindings=new Map();let attackLaunched=false;
 function restore(checkpoint){
  assert(checkpoint.version===1&&checkpoint.time===CUT&&Number.isInteger(checkpoint.rng)&&checkpoint.rng>=0&&checkpoint.rng<=0xffffffff);
  assert.deepEqual(checkpoint.context,context);
  assert(actor.name===context.account&&actor.region===context.region&&actor.classId==='archer'&&actor.hp>0);
  const {shot,enemy,roll}=checkpoint;
  if(c.domainShots.has(shot.id)||bindings.has(shot.id))throw Error('projectile already restored');
  if(enemy.id!==target.id||enemy.life!==target.life||shot.targetId!==target.id||shot.life!==target.life||!target.alive)throw Error('stale target life or identity');
  if(enemy.maxHp!==target.maxHp||enemy.hp!==target.hp||enemy.x!==target.x||enemy.y!==target.y||target.contributors.size!==0)throw Error('unsupported target state');
  const spec=projectileSpec(combatSpec(actor.classId).projectile);
  if(shot.kind!==combatSpec(actor.classId).projectile||!Number.isSafeInteger(shot.id)||shot.id!==1||shot.speed!==spec.speed||shot.radius!==spec.radius||shot.at!==START||shot.steppedAt!==CUT||
      ![shot.x,shot.y,shot.angle,shot.initial].every(Number.isFinite)||shot.initial<=0||shot.initial>160||
      !Number.isFinite(roll.damage)||roll.damage<=0||typeof roll.critical!=='boolean'||roll.magic!==false)throw Error('unsupported projectile descriptor');
  const launch=c.launch,damage=c.damage;
  let impact;
  c.launch=(m,callback)=>{assert.equal(m,target);impact=callback;return true;};
  c.damage=(...args)=>{assert.equal(args[0],1);return structuredClone(roll);};
  try{
   // Native strike builds the closure. We supply the already rolled launch
   // inputs and intercept its launch so it cannot enqueue or replay a shot.
   // Archer basic's only after-callback is shield-specific and inert here.
   withClock(()=>MonsterSystem.prototype.strike.call(c,target,shot.at,1,false,true,()=>{},undefined,undefined,{basic:true}));
  }finally{c.launch=launch;c.damage=damage;}
  assert.equal(typeof impact,'function');
  const {targetId:_id,...wire}=shot;
  c.domainShots.set(shot.id,{...wire,target,impact});bindings.set(shot.id,structuredClone(roll));c.shotSerial=shot.id;
 }
 if(saved)restore(saved);
 return {target,combat,events,
  launch(){
   assert(!attackLaunched&&!saved);attackLaunched=true;
   const originals=[],impl=c.damage;
   c.damage=function(...args){const amount=impl.call(c,...args);originals.push({args,roll:structuredClone(amount)});return amount;};
   try{
    assert(withClock(()=>runtime.basic({targetId:target.id,life:target.life,facing:0,moving:false},time)));
   }finally{c.damage=impl;}
   assert.equal(originals.length,1);assert.equal(c.domainShots.size,1);assert.equal(originals[0].args[0],1);
   const id=c.domainShots.keys().next().value;bindings.set(id,originals[0].roll);
  },
  step(t){assert(t>=time);time=t;withClock(()=>runtime.step(t));return {time,shots:runtime.projectiles(),hp:target.hp};},
  view(){return runtime.projectiles();},restoreAgain(){restore(saved);},
  checkpoint(){
   assert.equal(time,CUT);assert.equal(combat.length,0);assert.equal(c.domainShots.size,1);
   const [q]=c.domainShots.values();
   return clean({version:1,context,time,rng:generator,hero:actor,enemy:{id:target.id,life:target.life,hp:target.hp,maxHp:target.maxHp,x:target.x,y:target.y},
    shot:{id:q.id,targetId:q.target.id,life:q.life,kind:q.kind,angle:q.angle,x:q.x,y:q.y,speed:q.speed,radius:q.radius,color:q.color,initial:q.initial,at:q.at,steppedAt:q.steppedAt},
    roll:bindings.get(q.id)});
  }
 };
}
