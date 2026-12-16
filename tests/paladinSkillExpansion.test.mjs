import test from 'node:test';
import assert from 'node:assert/strict';
import {getSkills,getLearnableSkills,learnSkill,skillRankLevel} from '../js/skills/skillData.js';
import {getPassiveSkills} from '../js/skills/passiveSkills.js';
import {skillEffect,prepareSkill,activeSkillCosts} from '../js/combat/skillRuntime.js';
import {paladinDamageTaken,paladinDamageDealt,paladinShieldSwing,paladinHealing,castPaladinExpansion} from '../js/combat/paladinSkillEffects.js';
import {applyMonsterStun} from '../js/combat/monsterStun.js';
import {skillDescription,skillAdditionalDetails,passiveRankDescription} from '../js/ui/skillDescriptions.js';
import {grantXp,xpForNextLevel} from '../js/systems/progression.js';
import {createCharacter} from '../js/characters/Character.js';
import {temporaryEffects} from '../js/ui/temporaryEffects.js';

const hero=(props={})=>({classId:'paladin',level:54,hp:500,maxHp:1000,mp:100,maxMp:200,x:0,y:0,learnedSkills:{},skillPoints:106,...props});
const enemy=(x,y,p={})=>({x,y,hp:1000,maxHp:1000,alive:true,active:true,kind:{},...p});
function fixture(enemies=[]){
 const damage=[],queue=[],h=hero();
 const s={hero:h,monsters:enemies,buffs:{},now:1000,
  sight:(_,m)=>!m.noSight,schedule:(at,run)=>queue.push({at,run}),label:()=>{},onChange:()=>{},cancelWindup:m=>{m.windup=null;},
  strike(m,now,p,crit,projectile,after,magic){damage.push({m,now,p,projectile,magic});after(m);},
 };
 const advance=until=>{for(const x of queue.filter(x=>x.at<=until).sort((a,b)=>a.at-b.at)){queue.splice(queue.indexOf(x),1);s.now=x.at;x.run();}s.now=until;};
 const cast=(i,target=null)=>{const a=getSkills('paladin')[i];h.learnedSkills[a.id]=2;const c=prepareSkill(h,a.id,s.now);assert.equal(c.ok,true,a.id);castPaladinExpansion(s,c,target,s.now,0);};
 return {h,s,damage,advance,cast};
}

test('Paladin uses 15 localized actives, six ranked passives and staged ranks; the five saved IDs retain existing effects',()=>{
 for(const lang of ['ru','en','es']){
  const list=getSkills('paladin',lang),pass=getPassiveSkills('paladin',lang);
  assert.deepEqual(list.map(s=>s.id),Array.from({length:15},(_,i)=>'paladin_'+i));
  assert.equal(pass.length,6);
  assert.equal(new Set([...list,...pass].map(s=>s.iconSvg)).size,21);
  assert.deepEqual(list.slice(0,5).map(s=>[s.level,skillEffect('paladin',s.index)]),[[1,'holy'],[5,'guard'],[12,'heal'],[20,'aura'],[30,'judgment']]);
  assert.deepEqual(list.slice(5).map(s=>s.level),[3,8,15,18,23,26,33,36,38,40]);
  for(const s of [...list,...pass]){
   const levels=[1,2,3,4,5].map(r=>skillRankLevel(s,r));
   assert.equal(levels[0],s.level);
   assert.ok(levels[4]<=54&&levels.every((v,i)=>!i||v>levels[i-1]));
  }
  assert.equal(skillRankLevel(list.at(-1),5),54);
  assert.ok(pass.every(s=>s.ranked&&s.automatic&&passiveRankDescription(s.key,5,lang,'paladin')));
  for(const s of list){
   assert.ok(skillDescription(s,5,skillEffect('paladin',s.index),lang));
   assert.ok(Array.isArray(skillAdditionalDetails(s,5,hero(),lang)));
  }
 }
 const h=createCharacter({classId:'paladin'});
 for(let l=1;l<54;l++)assert.equal(grantXp(h,xpForNextLevel(l)),true);
 assert.equal(h.skillPoints,106);
 for(const s of getLearnableSkills('paladin'))for(let i=0;i<5;i++)assert.equal(learnSkill(h,s.id),true,s.id);
 assert.equal(h.skillPoints,1);
 for(let l=54;l<56;l++)assert.equal(grantXp(h,xpForNextLevel(l)),true);
 assert.equal(h.skillPoints,5);
 const veteran=hero({level:5,learnedSkills:{paladin_1:4}});
 assert.equal(prepareSkill(veteran,'paladin_1',0).rank,4);
 assert.equal(learnSkill(veteran,'paladin_1'),false);
});
test('Ram and Bell control ordinary enemies only, never attack through obstacles or move anybody',()=>{
 const a=enemy(80,0,{windup:{at:2000}}),b=enemy(60,0,{bossType:'mini'}),c=enemy(30,0,{noSight:true}),f=fixture([a,b,c]);
 f.cast(5,a);f.advance(1335);assert.equal(a.stunUntil,1935);assert.equal(a.windup,null);
 f.cast(5,b);f.advance(1670);assert.equal(b.stunUntil,undefined);
 f.cast(5,c);f.advance(2005);assert.equal(c.stunUntil,undefined);
 f.cast(12);f.advance(2340);assert.ok(a.slowUntil>2340);assert.equal(b.slowUntil,undefined);assert.equal(c.slowUntil,undefined);
 assert.ok(f.damage.every(hit=>!hit.projectile&&hit.m!==c));
 assert.equal(f.h.x,0);assert.equal(a.x,80);
});
test('Lance hits a narrow visible line; Verdict is frontal and stops in stun',()=>{
 const a=enemy(80,12),b=enemy(85,31),c=enemy(-40,0),d=enemy(50,0,{returning:true}),f=fixture([a,b,c,d]);
 f.cast(9);f.advance(1335);assert.deepEqual(f.damage.map(x=>x.m),[a]);
 f.damage.length=0;f.cast(14);f.advance(1680);
 assert.deepEqual(f.damage.map(x=>x.m),[a,b]);assert.equal(applyMonsterStun(f.h,800,1681),true);
 f.advance(2100);assert.equal(f.damage.length,2);
});
test('Utilities heal, cleanse only poison/slow, place local Sanctuary and manage MP',()=>{
 const f=fixture();f.h.monsterAfflictions={poison:{until:5000},slow:{until:5000}};
 f.cast(7);f.advance(1335);assert.deepEqual(f.h.monsterAfflictions,{});assert.equal(f.h.hp,570);
 f.cast(11);f.advance(1735);assert.equal(f.h.hp,610);
 f.h.x=125;f.advance(4735);assert.equal(f.h.hp,610);
 f.cast(13);f.advance(5070);assert.equal(f.h.mp,128);
});
test('Six Paladin passives and wards change only the advertised outcomes',()=>{
 const h=hero({hp:350}),b={paladinSeal:{until:5000,capacity:40},paladinOath:{until:5000,bonus:.22}};
 for(const p of getPassiveSkills('paladin'))h.learnedSkills[p.id]=5;
 assert.equal(paladinShieldSwing(h),1.45*1.2);assert.equal(paladinHealing(h,100),115);
 assert.equal(activeSkillCosts(getSkills('paladin')[1],h).mana,10);
 assert.equal(paladinDamageTaken(h,b,20,1000,false),0);assert.equal(b.paladinSeal.capacity,22);
 assert.equal(paladinDamageTaken(h,b,100,1100,false),68);assert.equal(b.paladinAnswer.until,6100);
 assert.equal(paladinDamageDealt(h,b,100,1200,true),132);
 assert.equal(paladinDamageDealt(h,b,100,1300,true),110);
 assert.equal(paladinDamageTaken(h,b,100,1400,true),75);
 assert.equal(b.paladinLastLightReady,25400);
 assert.deepEqual(temporaryEffects(h,b,1500).map(e=>e.id),['passive_paladin_lastLight']);
 assert.equal(paladinDamageTaken({...h,classId:'mage'},b,100,1500,true),100);
});
