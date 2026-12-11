import test from 'node:test';
import assert from 'node:assert/strict';
import {getSkills,getRankedPassives,learnSkill,skillRankLevel} from '../js/skills/skillData.js';
import {getPassiveSkills} from '../js/skills/passiveSkills.js';
import {activeSkillCosts,prepareSkill,skillEffect} from '../js/combat/skillRuntime.js';
import {attackIntervalMs} from '../js/combat/attackTiming.js';
import {cannoneerPassiveId,CANNONEER_CAST_DURATIONS,cannoneerRankValues} from '../js/skills/cannoneerExpansion.js';
import {cannoneerDamageTaken,cannoneerEnemySpeed,cannoneerEvades,cannoneerMissChance,clearCannoneerEffects} from '../js/combat/cannoneerSkillEffects.js';
import {applyHeroAffliction,heroMovementMultiplier} from '../js/monsters/movementProfiles.js';
import {MonsterSystem} from '../js/monsters/MonsterSystem.js';
import {skillDescription,skillAdditionalDetails} from '../js/ui/skillDescriptions.js';
import {temporaryEffects} from '../js/ui/temporaryEffects.js';
const names=['cannoneer_0','cannoneer_1','cannoneer_2','cannoneer_3','cannoneer_4'];
const dummy=(id,x,y,extra={})=>({id,x,y,alive:true,active:true,hp:10000,kind:{},...extra});
const all=[...getSkills('cannoneer'),...getRankedPassives('cannoneer')];
const hero=(more={})=>({classId:'cannoneer',x:0,y:0,level:54,hp:1000,maxHp:1000,mp:500,maxMp:500,stats:{agility:5},learnedSkills:Object.fromEntries(all.map(s=>[s.id,2])),...more});
function simulation(mobs=[]){
 const h=hero(),sys={hero:h,scene:{facing:0,rig:{update(...args){sys.rig=args;}},world:{}},buffs:{},cooldowns:new Map(),monsters:mobs,ready:[],hits:[],labels:[],now:100,select(){},sight:()=>true,canFight:()=>true,safe:()=>false,preferred(range){return this.monsters.find(m=>m.alive&&m.active&&Math.hypot(m.x-h.x,m.y-h.y)<=range&&this.sight(h,m));},label(x,y,name){this.labels.push(name);},onChange(){},schedule(at,action){this.ready.push({at,action});},move(m,x,y){Object.assign(m,{x,y});},cancelWindup(m){m.windup=null;},strike(m,at,factor,critical,projectile,onHit,magic){this.hits.push({m:m.id,at,dmg:typeof factor==='function'?factor(m):factor,projectile,magic});onHit(m);},use(id,now=100){this.now=now;return MonsterSystem.prototype.useSkill.call(this,'cannoneer_'+id,now);},tick(at){this.now=at;const ready=this.ready.filter(e=>e.at<=at);this.ready=this.ready.filter(e=>e.at>at);for(const e of ready.sort((a,b)=>a.at-b.at))e.action();}};
 return sys;
}
test('Cannoneer has exactly 15 actives and 6 ranked passives in RU/EN/ES, prior five keep IDs/levels/ranks/costs',()=>{
 assert.deepEqual(all.slice(0,5).map(s=>s.id),names);
 assert.deepEqual(all.slice(0,5).map(s=>s.level),[1,5,12,20,30]);
 assert.deepEqual(all.slice(0,5).map(s=>s.mana),[8,15,22,29,36]);
 assert.deepEqual(getSkills('cannoneer').map(s=>s.level).sort((a,b)=>a-b),[1,3,5,7,10,12,15,18,20,23,26,30,34,37,40]);
 assert.deepEqual(getRankedPassives('cannoneer').map(s=>s.level),[6,11,17,22,29,38]);
 for(const lang of ['ru','en','es']){
  const skills=getSkills('cannoneer',lang),passives=getPassiveSkills('cannoneer',lang);
  assert.equal(skills.length,15);assert.equal(passives.length,6);
  assert.equal(new Set([...skills,...passives].map(s=>s.iconSvg)).size,21);
  for(const s of skills){assert.ok(s.description);assert.ok(skillDescription(s,2,skillEffect('cannoneer',s.index),lang));assert.ok(Array.isArray(skillAdditionalDetails(s,2,hero(),lang)));}
 }
 const old=hero({level:6,learnedSkills:{cannoneer_0:5,cannoneer_1:3},skillSlots:[...names.slice(0,2)]});
 assert.equal(prepareSkill(old,names[0],100).rank,5);
 assert.equal(prepareSkill(old,names[1],100).rank,3);
 assert.deepEqual(old.skillSlots,names.slice(0,2));
});
test('Rank gates increase independently and permit all V ranks at 54 without requiring endgame points',()=>{
 const h=hero({level:54,learnedSkills:{},skillPoints:106});
 for(const s of all){
  const lv=[1,2,3,4,5].map(r=>skillRankLevel(s,r));
  assert.equal(lv[0],s.level);
  assert.ok(lv.every((l,j)=>j===0||l>lv[j-1]));
  assert.ok(lv[4]<=54);
  for(let i=1;i<=5;i++)assert.equal(learnSkill(h,s.id),true);
  assert.equal(learnSkill(h,s.id),false);
 }
 assert.equal(h.skillPoints,1);
 assert.equal(skillRankLevel(all[14],5),54);
});
test('Every skill dispatches exact metadata, spends MP, sets cooldown and has its expected release clock',()=>{
 for(let id=0;id<15;id++){
  const sys=simulation([dummy('target',100,0)]),skill=all[id],mp=sys.hero.mp;
  assert.deepEqual(sys.use(id),{ok:true});
  assert.equal(sys.hero.castAnimation.skillId,skill.id);assert.equal(sys.hero.castAnimation.facing,0);
  assert.equal(sys.hero.castAnimation.until,100+(CANNONEER_CAST_DURATIONS[skill.id]||780));
  assert.equal(sys.rig[2].skillId,skill.id);
  assert.equal(sys.hero.mp,mp-activeSkillCosts(skill,sys.hero).mana);
  assert.equal(sys.cooldowns.get(skill.id),100+skill.cooldown*1000);
  const event=sys.ready[0].at;
  assert.equal(event,100+({0:1000,4:900,14:840}[id]||350));
  sys.tick(event);
  if([0,2,4,5,10,13,14].includes(id))assert.equal(sys.hits[0].m,'target');
 }
});
test('Ricochet selects exactly one visible second target, mark boosts and is consumed by one active hit',()=>{
 const first=dummy('first',100,0),wall=dummy('wall',125,35),second=dummy('second',162,4),third=dummy('third',188,0),sys=simulation([first,wall,second,third]);
 sys.sight=(a,b)=>b!==wall;
 assert.equal(sys.use(8).ok,true);sys.tick(450);assert.equal(sys.buffs.cannonBeacon.target,first);
 const base=prepareSkill(sys.hero,'cannoneer_5',500,sys.cooldowns).multiplier;
 assert.equal(sys.use(5,500).ok,true);sys.tick(850);
 assert.deepEqual(sys.hits.map(h=>h.m),['first','second']);assert.ok(sys.hits.every(h=>h.magic));
 assert.ok(Math.abs(sys.hits[0].dmg-base*(1+cannoneerRankValues(2).beaconBonus+.04))<1e-10);
 assert.ok(Math.abs(sys.hits[1].dmg-base*.62)<1e-10);
 assert.equal(sys.buffs.cannonBeacon,undefined);
});
test('Steam Step stops on collision; ordinary cinders and control only; Forge Heart cannot hit through walls',()=>{
 const regular=dummy('normal',80,0,{specialState:{releaseAt:999},windup:{at:999}}),boss=dummy('boss',85,7,{kind:{boss:true},specialState:{releaseAt:999}}),wall=dummy('wall',105,-7),sys=simulation([regular,boss,wall]);
 sys.sight=(a,b)=>b!==wall;
 sys.scene.world.isWalkable=(x,y)=>y<23;
 sys.use(6);sys.tick(450);
 assert.ok(Math.abs(sys.hero.x)<1e-9);assert.equal(sys.hero.y,21);
 assert.equal(cannoneerEvades(sys,boss,451,()=>.001),true);
 sys.use(7,600);sys.tick(950);
 assert.equal(cannoneerEvades(sys,regular,1600,()=>.001),true);
 assert.equal(cannoneerEvades(sys,boss,1600,()=>.001),false);
 sys.use(9,1100);sys.tick(1450);
 assert.ok(cannoneerEnemySpeed(sys,regular,100,1460)<100);
 assert.equal(cannoneerEnemySpeed(sys,boss,100,1460),100);
 sys.use(10,1600);sys.tick(1950);
 assert.equal(regular.specialState,null);
 assert.equal(regular.windup,null);
 assert.ok(boss.specialState);
 sys.use(13,2000);sys.tick(2350);assert.ok(regular.slowUntil>2350);assert.equal(boss.slowUntil,undefined);
 const count=sys.hits.length;sys.use(14,2500);sys.tick(3339);assert.equal(sys.hits.length,count);
 sys.tick(3340);assert.equal(sys.hits.length,count+2);assert.ok(sys.hits.every(x=>x.m!=='wall'));
});
test('Overheat affects only cadence, Patch is a shield, passive reductions and Rivet expire cleanly',()=>{
 const sys=simulation(),h=sys.hero,baseline=attackIntervalMs(h,100);
 sys.use(11);sys.tick(450);assert.ok(attackIntervalMs(h,451)<baseline);assert.equal(attackIntervalMs(h,20000),baseline);
 assert.equal(cannoneerMissChance(h,.05,true),.05);assert.equal(cannoneerMissChance(h,.05,false),.030000000000000002);
 assert.equal(activeSkillCosts(all[1],h).mana,13);
 assert.equal(activeSkillCosts(all[12],h).mana,17);
 sys.use(12,510);sys.tick(860);
 assert.equal(sys.buffs.cannonPatch.capacity,120);assert.equal(h.hp,h.maxHp);
 assert.equal(cannoneerDamageTaken(h,sys.buffs,100,861),0);
 assert.equal(sys.buffs.cannonPatch.capacity,20);
 assert.equal(cannoneerDamageTaken(h,sys.buffs,100,10000,true),94);
 h.hp=330;assert.equal(cannoneerDamageTaken(h,sys.buffs,100,10001),100);
 assert.equal(sys.buffs.cannonRivet.capacity,50);
 assert.equal(cannoneerDamageTaken(h,sys.buffs,40,10002),0);
 assert.ok(temporaryEffects(h,sys.buffs,10002,'en').some(s=>s.id===cannoneerPassiveId('rivet')));
 applyHeroAffliction(h,{type:'slow',multiplier:.50,duration:2000},10000);
 assert.equal(heroMovementMultiplier(h,10001),.56);
 clearCannoneerEffects(sys);
 assert.equal(h.cannoneerHeat,undefined);assert.equal(sys.buffs.cannonRivet,undefined);
});
