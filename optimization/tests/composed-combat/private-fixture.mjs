import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {registerHooks} from 'node:module';
import {mkdtempSync,mkdirSync,rmSync,cpSync} from 'node:fs';
import {join} from 'node:path';import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {resetIds} from './fixture-id.mjs';

const hook=registerHooks({resolve(s,c,next){return s==='node:crypto'&&/\/(presence|fieldSkills|fieldCombat)\.mjs$/.test(c.parentURL??'')?next(new URL('./fixture-id.mjs',import.meta.url).href,c):next(s,c);}});
const load=p=>import(new URL('../combined-long/'+p,import.meta.url));
const [{createFieldCombat},{createSharedMonsters},{createPresence},{fieldWalkable,fieldMonsterAttackSight},{stepFieldPlayer,prepareFieldTravel},{monsterDescriptors},{dungeonEntryProtected},{makeFieldReward},{monsterKillXp},{privateCombatArea},{DUNGEONS},{createCharacter},{equipmentForLevel},{applyFieldProgress}]=await Promise.all([
 load('server/fieldCombat.mjs'),load('server/sharedMonsters.mjs'),load('server/presence.mjs'),load('server/fieldNavigation.mjs'),load('server/fieldPlayer.mjs'),
 load('game/js/monsters/MonsterStream.js'),load('game/js/dungeons/partyDungeon.js'),load('server/fieldRewards.mjs'),load('game/js/systems/progression.js'),
 load('server/fieldInstances.mjs'),load('game/js/dungeons/dungeonData.js'),load('game/js/characters/Character.js'),load('game/js/equipment/catalog.js'),load('game/js/systems/fieldProgress.js'),
]);hook.deregister();

const names=['test-private-a','test-private-b','test-private-public'];const [mine,peer,publicName]=names;
const visit='100000-2';
const dungeon=DUNGEONS.find(d=>d.id==='dungeon1'),entrance={area:dungeon.region,x:dungeon.x,y:dungeon.y};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function plan(area,hero){
 const cell=24,pool=monsterDescriptors(area).filter(p=>!p.boss&&!p.bossType&&!dungeonEntryProtected(area,p.x,p.y)).sort((a,b)=>dist(a,hero)-dist(b,hero));
 assert(pool.length>0);
 const dest=pool[0],root={x:hero.x,y:hero.y,d:0,ix:0,iy:0},q=[root],seen=new Set(['0,0']);
 const neigh=[[1,0],[0,1],[-1,0],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
 for(let n=0;n<2600&&q.length;n++){
  q.sort((a,b)=>b.d+dist(b,dest)*1.5-a.d-dist(a,dest)*1.5);
  const a=q.pop();
  if(!dungeonEntryProtected(area,a.x,a.y)){
   const target=pool.find(p=>dist(a,p)<65&&fieldMonsterAttackSight(area,a,p,10));
   if(target){const path=[];for(let p=a;p.from;p=p.from)path.unshift({x:p.x,y:p.y});return {path,target:target.id};}
  }
  for(const [dx,dy] of neigh){
   const ix=a.ix+dx,iy=a.iy+dy,k=ix+','+iy;if(seen.has(k))continue;
   const b={x:hero.x+ix*cell,y:hero.y+iy*cell,ix,iy,d:a.d+Math.hypot(dx,dy)*cell,from:a};
   if(b.x<21||b.y<21||b.x>=area.width-21||b.y>=area.height-21||!fieldWalkable(area,b.x,b.y,12))continue;
   const reached=stepFieldPlayer(area,{x:a.x,y:a.y,hp:hero.hp},b,150);
   if(dist(b,reached)>.15)continue;
   seen.add(k);q.push(b);
  }
 }
 throw Error('bounded route to native dungeon minion not found');
}
function calculate(heroes){
 resetIds(1);let t=160000,seed=73849;
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const [a,b,o]=names.map(username=>({username})),[ha,hb,ho]=heroes;
 const shared=createSharedMonsters({now:()=>t}),world=createPresence({authority:true,now:()=>t}),field=createFieldCombat({random,now:()=>t,monsters:shared,authoredBasics:false});
 const ca=privateCombatArea(ha,a,1),cb=privateCombatArea(hb,b,1);
 assert.equal(ca.id,cb.id);assert.notEqual(ca.instanceKey,cb.instanceKey);assert.notEqual(ca.instanceVisit,cb.instanceVisit);
 assert.equal(privateCombatArea(ho,o,1),null);
 assert.throws(()=>shared.activate({...ca,instanceKey:null}),/authorized/);
 shared.activate(ca);shared.activate(cb);
 const input=(actor,hero,seq,p)=>world.input(actor,1,hero,{}, {area:p.area??hero.region,visit,seq,x:p.x,y:p.y,screenFacing:0,motionWire:1});
 assert.equal(input(o,ho,1,{area:ca.id,x:ha.x,y:ha.y}).wrongArea,ho.region);
 const pa0=input(a,ha,1,ha),pb0=input(b,hb,1,hb);
 assert.equal(pa0.players.length,0);assert.equal(pb0.players.length,0);
 assert.equal(world.encounterParticipants(a,1,visit,ha).length,1);assert.equal(world.encounterParticipants(b,1,visit,hb).length,1);
 const r=plan(ca,ha);
 for(const [i,p] of r.path.entries()){t+=400;input(a,ha,i+2,p);assert(dist(p,world.pose(a,1,visit))<.3);}
 const p=world.pose(a,1,visit);
 assert.equal(p.privateArea,true);const pose={area:p.area,x:p.x,y:p.y,privateArea:p.privateArea};
 const before=shared.inspect(cb,r.target);assert(before?.hp>0);
 for(let i=1;i<=30;i++){
  const m=shared.inspect(ca,r.target);
  const hit=field.basic(a,1,ha,p,{id:i,target:m.id,life:m.life,facing:0});
  assert.equal(hit.ok,true,JSON.stringify(hit));
  if(hit.kill){
   const k=hit.kill,result=makeFieldReward({id:k.receipt,at:k.at,kill:k,area:ca,hero:ha,rng:random});
   assert.equal(shared.inspect(ca,r.target).hp,0);assert.equal(shared.inspect(cb,r.target).hp,before.hp);
   return {b:{scope:ca.instanceKey,pose,revision:1,receipt:JSON.parse(JSON.stringify({...result,xp:monsterKillXp(result.xp,result.pkMonsterLevel,ha.level,0),drops:[]}))},proof:{routeSteps:r.path.length,attacks:i,otherSameMobHp:before.hp,privatePresencePeers:0,publicWrongArea:ho.region}};
  }
  t+=2200;
 }
 throw Error('test combat budget exhausted');
}
 function hero(username,level=40,x=dungeon.x,y=dungeon.y){
  return createCharacter({name:username,region:dungeon.region,x,y,level,classId:'warrior',equipment:{weapon:{id:equipmentForLevel(level,'weapon','warrior')[0],rarity:'legendary',refinement:13}}});
 }
 const enter={revision:0,transaction:'native-private-admission',command:{type:'enter_dungeon',id:dungeon.id,difficulty:'easy'}};

export {calculate,hero,entrance,enter,prepareFieldTravel,privateCombatArea,applyFieldProgress,names as privateNames};
