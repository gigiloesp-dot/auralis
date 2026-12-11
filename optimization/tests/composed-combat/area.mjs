import {registerHooks} from 'node:module';
import {createHash} from 'node:crypto';
import {resetIds} from './fixture-id.mjs';

const hooksHandle=registerHooks({resolve(spec,ctx,next){
 if(spec==='node:crypto'&&/\/(presence|fieldCombat|fieldSkills)\.mjs$/.test(ctx.parentURL??''))return next(new URL('./fixture-id.mjs',import.meta.url).href,ctx);
 return next(spec,ctx);
}});
const base=new URL('../combined-long/',import.meta.url);
const load=p=>import(new URL(p,base));
const [{createPresence},{createFieldClock},{createSharedMonsters},{createFieldCombat},{fieldWalkable,fieldMonsterAttackSight},{getRegionContent},{monsterDescriptors},{isPkSafe},{createCharacter}]=await Promise.all([
 load('server/presence.mjs'),load('server/fieldClock.mjs'),load('server/sharedMonsters.mjs'),load('server/fieldCombat.mjs'),load('server/fieldNavigation.mjs'),load('game/js/world/regionContent.js'),load('game/js/monsters/MonsterStream.js'),load('game/js/world/pkSafety.js'),load('game/js/characters/Character.js'),
]);
hooksHandle.deregister();
const {makeFieldReward}=await load('server/fieldRewards.mjs');
const {monsterKillXp}=await load('game/js/systems/progression.js');
export function areaSimulation(region,index,n=6){
 resetIds();
 let t=100000,seed=(17+index)>>>0,tick=0;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const area=getRegionContent(region),descs=monsterDescriptors(area);
 const candidates=descs.filter(p=>p.x>500&&p.y>500&&!isPkSafe(area,p)&&!isPkSafe(area,{x:p.x-30,y:p.y})&&fieldWalkable(area,p.x-30,p.y,12)&&fieldMonsterAttackSight(area,{x:p.x-30,y:p.y},p,10));
 if(!candidates.length)throw Error('Missing fixture '+region);
 const mons=createSharedMonsters({now:()=>t,snapshotGrid:true});
 mons.activate(area);
 const world=createPresence({now:()=>t,authority:true,appearanceWire:true});
 const users=Array.from({length:n},(_,i)=>{
  const p=candidates[(i*49)%candidates.length],account={username:'test-'+region+'-'+i};
  const smith=i%2===0?'warrior':'archer',skill=smith+'_0';
  const hero=createCharacter({name:account.username,classId:smith,region,x:p.x-30,y:p.y,level:25,learnedSkills:{[skill]:1},skillSlots:[skill]});
  return {account,hero,skill,visit:'100000-'+i,p};
 });
 const byAccount=new Map(users.map(u=>[u.account.username,u]));
 let emitted=[],outbox=[];
 const count={input:0,motion:0,basic:0,cast:0,receipt:0,kill:0,relocate:0,nonempty:0};
 const hooks={receipt(row,r){const u=byAccount.get(row.account.username);u.hero.hp=Math.max(0,Math.min(u.hero.maxHp,u.hero.hp+(r.deltaHp??-(r.damage||0))));u.hero.mp=Math.max(0,Math.min(u.hero.maxMp,u.hero.mp+(r.deltaMp??0)));count.receipt++;outbox.push({username:row.account.username,slot:row.slot??1,receipt:r});emitted.push(['receipt',row.account.username,r]);},kill(row,k){const {area,...data}=k;const hero=byAccount.get(row.account.username).hero;
 const r=makeFieldReward({id:k.receipt,at:k.at,kill:k,area,hero,rng:rand});
 // Public solo route mirrors start.mjs queueKill's owner transform. Ground
 // drops use a distinct live publish path outside this pilot's scope.
 outbox.push({username:row.account.username,slot:row.slot??1,receipt:{...r,xp:monsterKillXp(r.xp,r.pkMonsterLevel,hero.level,0),drops:r.drops}});count.kill++;emitted.push(['kill',row.account.username,data]);},relocate(row,pos){count.relocate++;emitted.push(['move',row.account.username,pos]);return world.applySkillPose(row.account,row.slot,row.visit,null,pos);}};
 const field=createFieldCombat({now:()=>t,random:rand,monsters:mons,enableAbilities:true,authoredBasics:true,events:hooks});
 const clock=createFieldClock({now:()=>t,visits:()=>world.simulationVisits(),frame:p=>byAccount.get(p.account.username).hero,eligible:()=>true,failed:()=>false,onError:e=>{throw e;},
 prepare(p,h){field.tickAfflictions(p.account,1,h,r=>hooks.receipt(p,r));world.applyPvpState(p.account,1,p.visit,h.hp);field.updateSimulationActor(p,h);return {...p,combatant:h,content:area};},
 tickSkills(c,time,p){field.advanceSkills(c,time,p);},
 tickMonsters(c,p){const latest=p.flatMap(u=>{const f=byAccount.get(u.account.username),pose=world.pose(f.account,1,f.visit);if(!pose)return [];field.updateSimulationActor({...u,...pose},f.hero);return [{...u,...pose,hp:f.hero.hp,combatant:f.hero}];});field.advanceMonsters(c,latest,true);}
 });
 const before={};
 return {roster:users.map(u=>({username:u.account.username,hero:structuredClone(u.hero)})),step(seq){
  if(seq!==tick+1)throw Error('out-of-order sequence');
  tick=seq;t=100000+tick*100;emitted=[];outbox=[];
  const prevRand=Math.random;Math.random=rand;
  try{
   const frames=[];
   for(const [i,u] of users.entries()){
    if(tick>1&&i===n-1&&tick>=10&&tick<=24)continue; // exercise a short lapse in inputs; intentionally below presence expiry
    const {account,hero,visit,p}=u,sign=tick%8<4?1:-1;
    const cmd={area:region,visit,seq:tick,x:hero.x+6*sign,y:hero.y,screenFacing:0,motionWire:1,appearanceWire:1};
    const view=world.input(account,1,hero,{},cmd);
    const pose=world.pose(account,1,visit);
    if(!pose)throw Error('Fixture no authoritative pose');
    count.input++;
    if(before[i]&&before[i].x!==pose.x)count.motion++;
    before[i]=pose;
    const target=mons.inspect(area,p.id);
    let skill=null,basic=null;
    field.skill(account,1,hero,pose,null,true);
    if(i%2===1&&tick%19===4&&target?.hp>0){skill=field.skill(account,1,hero,pose,{id:u.skill,seq:tick,targetId:target.id,facing:0},true);if(skill?.ok){count.cast++;world.applySkillPose(account,1,visit,{...skill.cast,seq:skill.seq},skill.position);}}
    if(i%2===0&&tick%12===2&&target?.hp>0){basic=field.basic(account,1,hero,pose,{id:tick,target:target.id,life:target.life,facing:0});if(basic?.ok){count.basic++;if(basic.kill)hooks.kill({account},basic.kill);}}
    frames.push({view,skill,basic:basic?{ok:basic.ok,reason:basic.reason,dealt:basic.dealt,miss:basic.miss,killed:!!basic.kill}:null});
   }
   clock.step();
   const snapshots=users.map(u=>{const p=world.pose(u.account,1,u.visit);const snap=p?field.autonomousView(u.hero,p,u.account,1):[];if(snap.length)count.nonempty++;return [p&&[p.id,p.x,p.y],snap,u.hero.hp,u.hero.mp,p?field.projectiles(u.hero,p,u.account,1):[]];});
   const hash=createHash('sha256').update(JSON.stringify({seq,frames,snapshots,emitted})).digest('hex');
   return {hash,count:{...count},outbox:JSON.parse(JSON.stringify(outbox)),kills:JSON.parse(JSON.stringify(emitted.filter(row=>row[0]==="kill")))};
  }finally{Math.random=prevRand;}
 }};
}
