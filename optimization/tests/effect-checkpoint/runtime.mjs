import {registerHooks} from 'node:module';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {resetIds} from './fixture-id.mjs';
const hook=registerHooks({resolve(s,c,next){return s==='node:crypto'&&/\/(presence|fieldSkills|fieldCombat)\.mjs$/.test(c.parentURL??'')?next(new URL('./fixture-id.mjs',import.meta.url).href,c):next(s,c);}});
const load=p=>import(new URL('../combined-long/'+p,import.meta.url));
const [{createFieldCombat},{createSharedMonsters},{createPresence},{fieldWalkable,fieldMonsterAttackSight},{getRegionContent},{monsterDescriptors},{createCharacter},{isPkSafe},{applyFieldProgress}]=await Promise.all([
 load('server/fieldCombat.mjs'),load('server/sharedMonsters.mjs'),load('server/presence.mjs'),load('server/fieldNavigation.mjs'),load('game/js/world/regionContent.js'),
 load('game/js/monsters/MonsterStream.js'),load('game/js/characters/Character.js'),load('game/js/world/pkSafety.js'),load('game/js/systems/fieldProgress.js'),
]);hook.deregister();
const area=getRegionContent('forest'),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const clean=x=>JSON.parse(JSON.stringify(x));
function places(){
 const list=monsterDescriptors(area).filter(p=>(p.boss||p.bossType)&&!isPkSafe(area,p));
 const result=[];
 for(const distToTarget of [35,110]){
  const pairs=list.filter(p=>result.every(r=>dist(r.target,p)>1000)).flatMap(target=>Array.from({length:16},(_,i)=>{
   const angle=i*Math.PI/8,x=target.x+Math.cos(angle)*distToTarget,y=target.y+Math.sin(angle)*distToTarget;
   return {target,x,y};
  })).filter(p=>!isPkSafe(area,p)&&fieldWalkable(area,p.x,p.y,12)&&fieldMonsterAttackSight(area,p,p.target,10));
  assert(pairs.length);result.push(pairs[0]);
 }
 return result;
}
export function simulation(saved=null,first=0,restore=null){
 resetIds();
 let now=100000+first*100,idx=first,seed=restore?.rngState??78755;
 const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const users=places().map((p,i)=>{
  const classId=i?'archer':'assassin',name='test-authored-'+i,account={username:name},skills=i?[]:['assassin_9','assassin_12'];
  const hero=saved?structuredClone(saved[i]):createCharacter({name,classId,x:p.x,y:p.y,region:'forest',level:40,learnedSkills:Object.fromEntries(skills.map(id=>[id,1])),skillSlots:skills});
  return {account,hero,visit:'100000-'+i,p};
 });
 const byName=new Map(users.map(u=>[u.account.username,u]));
 let outbox=[];
 const monsters=createSharedMonsters({now:()=>now,snapshotGrid:true});monsters.activate(area);
 const world=createPresence({authority:true,now:()=>now});
 const events={receipt(row,r){const u=byName.get(row.account.username);applyFieldProgress(u.hero,[r]);outbox.push({username:row.account.username,slot:row.slot??1,receipt:r});},
 kill(){throw Error('fixture boss should survive');},relocate(){throw Error('no move or retreat skill in authored fixture');}};
 const field=createFieldCombat({now:()=>now,random:rng,monsters,enableAbilities:true,authoredBasics:true,events});
 function raw(u){return monsters.actors(area,u.p).find(m=>m.id===u.p.target.id);}
 const bindings=()=>users.map(u=>({u,m:raw(u)}));
 function captureEffect(){
  return {version:1,scope:{region:area.id,kind:'public-forest-fixture',account:users[0].account.username,slot:1,visit:users[0].visit},tick:idx,simNow:now,rngState:seed,
   hero:users.map(u=>u.hero),targets:bindings().map(({u,m})=>{
    if(!m.alive||m.hp<=0||m.returning)throw Error('unsupported live target checkpoint');
    if(m.poison&&(!m.fieldPoison||m.fieldPoison.instance!==m.poison||m.fieldPoison.owner!==u.account.username+'\0'+1))throw Error('unsupported poison owner');
    const nearby=monsters.actors(area,u.p).filter(q=>q.poison&&q.id!==m.id);if(nearby.length)throw Error('unsupported secondary poison');
    return {id:m.id,life:m.life,x:m.x,y:m.y,hp:m.hp,maxHp:m.maxHp,contributors:[...m.contributors],poison:m.poison?{...m.poison,owner:u.account.username,slot:1}:null};
   })};
 }
 if(restore){
  const wanted={region:area.id,kind:'public-forest-fixture',account:users[0].account.username,slot:1,visit:users[0].visit};
  assert.deepEqual(restore.scope,wanted);
  assert(restore.version===1&&restore.tick===first&&restore.simNow===now&&Number.isSafeInteger(restore.rngState)&&restore.rngState>=0&&restore.rngState<=0xffffffff&&restore.targets?.length===users.length);
  for(const [i,{u,m}] of bindings().entries()){
   const p=restore.targets[i];
   if(p.id!==m.id||p.life!==m.life||p.maxHp!==m.maxHp||!Number.isFinite(p.hp)||p.hp<=0||p.hp>m.maxHp||p.x!==m.x||p.y!==m.y)throw Error('checkpoint target/life mismatch');
   if(!Array.isArray(p.contributors)||p.contributors.length>1||p.contributors.some(x=>x!==u.account.username+'\0'+1))throw Error('invalid semantic contributors');
   m.hp=p.hp;m.contributors=new Set(p.contributors);
   if(p.poison){
    const {owner,slot,next,until,ticks,damage,...rest}=p.poison;
    if(owner!==u.account.username||slot!==1||!Number.isSafeInteger(next)||!Number.isSafeInteger(until)||next<=now||next>until||!Number.isInteger(ticks)||ticks<1||ticks>20||!Number.isFinite(damage)||damage<=0||Object.keys(rest).length)throw Error('invalid semantic poison');
    m.poison={next,until,ticks,damage};m.fieldPoison={instance:m.poison,owner:owner+'\0'+slot};
   }
  }
 }
 return {captureEffect,roster:users.map(u=>structuredClone(u.hero)),step({seq,marks}){
  assert.equal(seq,idx+1);idx=seq;now=100000+seq*100;outbox=[];
  const old=Math.random,actualNow=Date.now;Math.random=rng;Date.now=()=>now;
  try{
   const frames=users.map(u=>{
    world.input(u.account,1,u.hero,{}, {area:'forest',visit:u.visit,seq,x:u.p.x,y:u.p.y,screenFacing:0,motionWire:1});
    const p=world.pose(u.account,1,u.visit);
    field.skill(u.account,1,u.hero,p,null,true);field.updateSimulationActor({...p,account:u.account,slot:1},u.hero);
    return p;
   });
   field.advanceSkills(area,now,frames);
   const cmds=[];
   for(const action of marks){
    const i=action==='basic-archer'?1:0,u=users[i],p=frames[i],m=raw(u);
    const facing=Math.atan2(m.y-u.p.y,m.x-u.p.x);
    const r=action.startsWith('basic')?field.basic(u.account,1,u.hero,p,{id:seq,target:m.id,life:m.life,facing}):field.skill(u.account,1,u.hero,p,{seq,id:action==='quick'?'assassin_9':'assassin_12',targetId:m.id,facing},true);
    cmds.push({action,result:r});
   }
   const state=users.map((u,i)=>{
    const m=raw(u),p=frames[i];
    return {mp:u.hero.mp,hp:u.hero.hp,targetHp:m.hp,targetMaxHp:m.maxHp,poison:m.poison?{...m.poison,owns:!!m.fieldPoison}:null,shots:field.projectiles(u.hero,p,u.account,1).map(({id,...shot})=>shot),hits:field.hits(u.account,1)};
   });
   const trace=clean({seq,cmds,state,outbox});
   return {hash:createHash('sha256').update(JSON.stringify(trace)).digest('hex'),outbox:trace.outbox,trace};
  }finally{Math.random=old;Date.now=actualNow;}
 }};
}
