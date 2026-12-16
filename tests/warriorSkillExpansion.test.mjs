import test from 'node:test';
import assert from 'node:assert/strict';
import {getSkills,getRankedPassives,getLearnableSkills,learnSkill,skillRankLevel} from '../js/skills/skillData.js';
import {getPassiveSkills} from '../js/skills/passiveSkills.js';
import {prepareSkill,commitSkill,activeSkillCosts} from '../js/combat/skillRuntime.js';
import {attackIntervalMs,AttackCycle} from '../js/combat/attackTiming.js';
import {castWarriorExpansion,warriorDamageTaken,warriorDamageDealt,warriorDash,warriorThirdHit} from '../js/combat/warriorSkillEffects.js';
import {skillDescription,skillAdditionalDetails,passiveRankDescription} from '../js/ui/skillDescriptions.js';
import {temporaryEffects} from '../js/ui/temporaryEffects.js';
import {assignSkillSlot,normalizeSkillSlots} from '../js/skills/skillSlots.js';

const hero=(props={})=>({classId:'warrior',level:54,hp:100,maxHp:100,mp:30,maxMp:200,x:0,y:0,stats:{agility:5},learnedSkills:{},skillPoints:0,...props});
const passive=(h,k,r)=>h.learnedSkills['passive_warrior_'+k]=r;
const enemy=(x,y,boss=false)=>({x,y,hp:1000,maxHp:1000,alive:true,active:true,kind:{boss}});
function fixture(h=hero(),enemies=[]){
 const damage=[],queue=[];
 const s={hero:h,scene:{facing:0,world:{isWalkable:()=>true}},monsters:enemies,buffs:{},obstacles:[],now:1000,
  sight:()=>true, schedule:(at,run)=>queue.push({at,run}),label:()=>{},onChange:()=>{},cancelWindup:m=>{m.windup=null;},
  strike(m,now,p,crit,projectile,after){damage.push({m,now,p,crit,projectile});after(m);},
 };
 const advance=until=>{for(const x of queue.filter(x=>x.at<=until).sort((a,b)=>a.at-b.at)){queue.splice(queue.indexOf(x),1);s.now=x.at;x.run();}s.now=until;};
 const cast=i=>{const skill=getSkills(h.classId)[i];h.learnedSkills[skill.id]??=2;const a=prepareSkill(h,skill.id,s.now);assert.equal(a.ok,true,skill.id);return a;};
 return {s,damage,advance,cast};
}

test('Warrior adds 10 stable IDs and 6 ranked passives, localized and gated without changing others',()=>{
 for(const lang of ['ru','en','es']){
  const list=getSkills('warrior',lang),pass=getPassiveSkills('warrior',lang);
  assert.equal(list.length,15);assert.equal(pass.length,6);
  assert.deepEqual(list.slice(0,5).map(s=>[s.id,s.level]),[1,5,12,20,30].map((l,i)=>['warrior_'+i,l]));
  assert.deepEqual(list.slice(5).map(s=>s.level),[3,8,15,18,23,26,33,36,38,40]);
  assert.deepEqual(pass.map(s=>s.level),[4,9,14,21,28,35]);
  assert.ok(pass.every(s=>s.ranked&&s.automatic&&s.maxRank===5));
  assert.equal(new Set([...list,...pass].map(s=>s.iconSvg)).size,21);
  for(const s of list)for(const r of [1,5]){
   assert.ok(skillDescription(s,r,s.effect,lang).length>20,s.id);
   assert.ok(Array.isArray(skillAdditionalDetails(s,r,hero(),lang)));
  }
  assert.ok(pass.every(s=>passiveRankDescription(s.key,5,lang,'warrior').length>0));
  for(const skill of [...list,...pass]){const r=[1,2,3,4,5].map(x=>skillRankLevel(skill,x));assert.equal(r[0],skill.level);assert.ok(r[4]<=54&&r.every((v,i)=>!i||v>r[i-1]));}
 }
 assert.equal(getSkills('cannoneer').length,15);assert.equal(getSkills('archer').length,15);assert.equal(getRankedPassives('assassin').length,6);
 const novice=hero({level:5,skillPoints:2,learnedSkills:{warrior_1:4},skillSlots:[null,null,'warrior_1',null]});
 assert.equal(learnSkill(novice,'warrior_1'),false);
 assert.equal(learnSkill(novice,'passive_warrior_steadyGrip'),true);
 assert.equal(assignSkillSlot(novice,'passive_warrior_steadyGrip',1),false);
 assert.deepEqual(normalizeSkillSlots(novice),[null,null,'warrior_1',null]);
 assert.equal(prepareSkill(novice,'warrior_1',0).rank,4);
 const final=hero({skillPoints:106});
 for(const s of getLearnableSkills('warrior'))for(let i=0;i<5;i++)assert.equal(learnSkill(final,s.id),true,s.id);
 assert.equal(final.skillPoints,1);
});

test('Dash stops on actual obstacles and lunge hits only the reachable selected target',()=>{
 const h=hero(),target=enemy(145,0),bystander=enemy(60,0);
 const f=fixture(h,[target,bystander]);f.s.obstacles=[{x:64,y:0,r:20}];
 assert.equal(warriorDash(h,0,120,f.s.scene.world,f.s.obstacles),32);h.x=0;
 castWarriorExpansion(f.s,f.cast(5),target,1000,0);f.advance(1334);assert.equal(h.x,0);
 f.advance(1335);assert.equal(h.x,32);assert.equal(f.damage.length,0);
 h.x=0;f.s.obstacles=[];castWarriorExpansion(f.s,f.cast(5),target,1400,0);f.advance(1735);
 assert.equal(f.damage.length,1);assert.equal(f.damage[0].m,target);assert.equal(f.damage[0].projectile,false);
});

test('Low Sweep and Interrupt control ordinary enemies only and clear a live windup immediately on contact',()=>{
 const wolf=enemy(60,0),boss=enemy(65,0,true),f=fixture(hero(),[wolf,boss]);
 for(const m of [wolf,boss]){
  let removed=0;m.specialState={releaseAt:3000,marker:{destroy(){removed++;}}};
  castWarriorExpansion(f.s,f.cast(7),m,1000,0);f.advance(1335);
  assert.equal(removed,m===wolf?1:0);
  assert.equal(m.specialState===null,m===wolf);
 }
 for(const m of [wolf,boss]){
  castWarriorExpansion(f.s,f.cast(6),m,1600,0);f.advance(1935);
  assert.equal(Boolean(m.slowUntil>1935),m===wolf);
 }
 assert.equal(f.damage.length,4);
});

test('Earth Split and Steel Storm use the locked frontal direction and skip scenery, returning, and rear mobs',()=>{
 const a=enemy(75,12),b=enemy(75,45),c=enemy(-45,0),d=enemy(80,-10),e=enemy(110,1),f=fixture(hero({mp:200}),[a,b,c,d,e]);
 d.returning=true;f.s.sight=(_,p)=>p!==e;
 castWarriorExpansion(f.s,f.cast(8),a,1000,0);f.advance(1335);
 assert.deepEqual(f.damage.map(x=>x.m),[a]);
 f.damage.length=0;castWarriorExpansion(f.s,f.cast(14),a,1500,0);
 f.advance(3000);assert.deepEqual(f.damage.map(x=>x.m),[a,b,a,b,a,b]);
 assert.deepEqual([...new Set(f.damage.map(x=>x.now))],[1847,2057,2267]);
});

test('Intercept is once, frontal and physical; all six passives apply narrowly',()=>{
 const h=hero(),buffs={};
 assert.equal(warriorDamageTaken(h,buffs,10.5,1020,false,null),10.5);
 assert.equal(warriorDamageDealt(h,buffs,{armorBreakUntil:9000},10.5,1020),10.5);
 for(const k of ['steadyGrip','firmStance','exactAnswer','veteran','breach','lastStand'])passive(h,k,5);
 assert.equal(warriorThirdHit(h,true),1.2);assert.equal(warriorThirdHit(h,false),1);
 const [_,guard]=getSkills('warrior');assert.equal(activeSkillCosts(guard,h).mana,10);
 assert.equal(prepareSkill({...h,learnedSkills:{...h.learnedSkills,warrior_1:1}},'warrior_1',0).skill.mana,10);
 const f=fixture(h);castWarriorExpansion(f.s,f.cast(9),null,1000,0);
 assert.equal(warriorDamageTaken(h,f.s.buffs,20,1020,true,{x:20,y:0}),20);
 assert.equal(warriorDamageTaken(h,f.s.buffs,20,1020,false,{x:-20,y:0}),18);
 assert.ok(f.s.buffs.warriorIntercept);
 assert.equal(warriorDamageTaken(h,f.s.buffs,20,1020,false,{x:20,y:0}),9);
 assert.equal(f.s.buffs.warriorIntercept,undefined);
 assert.equal(warriorDamageDealt(h,f.s.buffs,{armorBreakUntil:9000},100,1040),135);
 assert.equal(warriorDamageDealt(h,f.s.buffs,{armorBreakUntil:9000},100,1040),110);
 assert.equal(warriorDamageTaken(h,buffs,80,1500,true,null),60);
 assert.equal(buffs.warriorLastStandReady,25500);
 assert.equal(warriorDamageTaken(h,buffs,80,5000,true,null),80);
 assert.equal(warriorDamageTaken({...h,classId:'mage'},buffs,80,25500,true,null),80);
});

test('Second Wind is capped, delayed, positively priced and cooldown-bound; Steel Rhythm only affects new ordinary cycles',()=>{
 const h=hero({mp:195}),f=fixture(h),cooldowns=new Map();
 const wind=f.cast(12);commitSkill(h,wind,1000,cooldowns);assert.equal(h.mp,185);assert.equal(cooldowns.get(wind.skill.id),39000);
 assert.deepEqual(prepareSkill(h,wind.skill.id,1001,cooldowns),{ok:false,reason:'cooldown'});
 castWarriorExpansion(f.s,wind,null,1000,0);f.advance(1334);assert.equal(h.mp,185);f.advance(1335);assert.equal(h.mp,200);
 const rhythm=f.cast(10),normal=attackIntervalMs(h,2000),prior=new AttackCycle();prior.start(2000,h);
 castWarriorExpansion(f.s,rhythm,null,2200,0);assert.equal(prior.interval,normal);assert.ok(attackIntervalMs(h,2220)<normal);assert.equal(attackIntervalMs(h,10000),normal);
 assert.equal(attackIntervalMs({...h,classId:'mage'},2220),attackIntervalMs({...h,classId:'mage'},10000));
 assert.ok(temporaryEffects(h,{},2220,'es').some(s=>s.id==='warrior_10'&&s.name==='Ritmo de acero'));
});
