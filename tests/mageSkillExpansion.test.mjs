import test from 'node:test';
import assert from 'node:assert/strict';
import {getSkills,getLearnableSkills,learnSkill,skillRankLevel} from '../js/skills/skillData.js';
import {getPassiveSkills} from '../js/skills/passiveSkills.js';
import {assignSkillSlot,normalizeSkillSlots} from '../js/skills/skillSlots.js';
import {createCharacter} from '../js/characters/Character.js';
import {grantXp,xpForNextLevel} from '../js/systems/progression.js';
import {skillEffect,prepareSkill,activeSkillCosts} from '../js/combat/skillRuntime.js';
import {MonsterSystem} from '../js/monsters/MonsterSystem.js';
import {mageDamageTaken,mageDamageDealt,clearMageEffects} from '../js/combat/mageSkillEffects.js';
import {MAGE_SKILL_RELEASE as TIME} from '../js/skills/mageExpansion.js';
import {applyMonsterStun} from '../js/combat/monsterStun.js';
import {skillDescription,skillAdditionalDetails,passiveRankDescription} from '../js/ui/skillDescriptions.js';
import {temporaryEffects} from '../js/ui/temporaryEffects.js';

const enemy=(x,y,p={})=>({x,y,hp:1000,maxHp:1000,alive:true,active:true,kind:{},...p});
function fixture(monsters=[]){
 const damage=[],queue=[],updates=[],hero=createCharacter({classId:'mage',level:54});
 Object.assign(hero,{x:0,y:0,hp:550,maxHp:1000,mp:310,maxMp:500});
 const s={hero,monsters,now:1000,buffs:{},cooldowns:new Map(),scene:{facing:0,rig:{update(...args){updates.push(args);}}},safe:()=>false,
  sight:(a,b)=>!b.noSight&&!a.noSight,preferred:()=>null,onChange:()=>{},select:()=>{},label:()=>{},
  schedule:(at,run)=>queue.push({at,run}),
  strike(m,now,p,crit,projectile,after,magic){damage.push({m,now,p,magic,projectile});after(m);},
 };
 const advance=until=>{for(const t of queue.filter(t=>t.at<=until).sort((a,b)=>a.at-b.at)){queue.splice(queue.indexOf(t),1);s.now=t.at;t.run();}s.now=until;};
 const cast=(i,target=null)=>{const a=getSkills('mage')[i];hero.learnedSkills[a.id]=2;s.preferred=()=>target;return MonsterSystem.prototype.useSkill.call(s,a.id,s.now);};
 return {s,hero,damage,updates,advance,cast};
}
test('Mage follows the 15/6 rank gates to 54 and retained five saved skills and slots',()=>{
 for(const lang of ['ru','en','es']){
  const list=getSkills('mage',lang),pass=getPassiveSkills('mage',lang);
  assert.deepEqual(list.map(s=>s.id),Array.from({length:15},(_,i)=>'mage_'+i));assert.equal(pass.length,6);
  assert.equal(new Set([...list,...pass].map(s=>s.iconSvg)).size,21);
  assert.deepEqual(list.slice(0,5).map(s=>[s.level,skillEffect('mage',s.index)]),[[1,'burn'],[5,'guard'],[12,'slow'],[20,'area'],[30,'meteor']]);
  assert.deepEqual(list.slice(5).map(s=>s.level),[3,8,15,18,23,26,33,36,38,40]);
  for(const s of [...list,...pass]){
   const levels=[1,2,3,4,5].map(r=>skillRankLevel(s,r));
   assert.equal(levels[0],s.level);assert.ok(levels[4]<=54&&levels.every((v,i)=>!i||v>levels[i-1]));
  }
  assert.equal(skillRankLevel(list.at(-1),5),54);
  for(const s of list)for(const text of [s.name,s.description,skillDescription(s,5,skillEffect('mage',s.index),lang),...skillAdditionalDetails(s,5,{},lang)]){
   assert.doesNotMatch(text,/undefined|NaN/);if(lang!=='ru')assert.doesNotMatch(text,/[А-Яа-яЁё]/);
  }
  for(const p of pass){assert.ok(passiveRankDescription(p.key,5,lang,'mage'));assert.ok(p.ranked&&p.automatic);}
 }
 const fresh=createCharacter({classId:'mage'});
 for(let l=1;l<54;l++)assert.equal(grantXp(fresh,xpForNextLevel(l)),true);
 assert.equal(fresh.skillPoints,106);
 for(const skill of getLearnableSkills('mage'))for(let i=0;i<5;i++)assert.equal(learnSkill(fresh,skill.id),true,skill.id);
 assert.equal(fresh.skillPoints,1);
 for(let l=54;l<56;l++)assert.equal(grantXp(fresh,xpForNextLevel(l)),true);
 assert.equal(fresh.skillPoints,5);
 assert.equal(assignSkillSlot(fresh,'passive_mage_sparkcraft',0),false);
 const old=createCharacter({classId:'mage',level:5,skillPoints:4,learnedSkills:{mage_1:4},skillSlots:[null,'mage_1',null,null]});
 assert.deepEqual(normalizeSkillSlots(old),[null,'mage_1',null,null]);assert.equal(prepareSkill(old,'mage_1',0).rank,4);
 assert.equal(learnSkill(old,'mage_1'),false);
});
test('Ray taps use exact skill/facing metadata and pierce visible narrow line only',()=>{
 const a=enemy(110,8),b=enemy(160,20),c=enemy(150,29),d=enemy(100,-12,{noSight:true}),e=enemy(100,0,{returning:true}),f=fixture([a,b,c,d,e]);
 assert.equal(f.cast(5).ok,true);
 assert.equal(f.hero.castAnimation.skillId,'mage_5');assert.equal(f.hero.castAnimation.until,1780);
 assert.equal(f.updates[0][2].skillId,'mage_5');
 f.advance(1000+TIME.standard-1);assert.equal(f.damage.length,0);
 f.advance(1000+TIME.standard);assert.deepEqual(f.damage.map(x=>x.m),[a,b]);assert.ok(f.damage.every(x=>x.magic&&!x.projectile));
});
test('Rune is planted before its later telegraphed blast; Vortex pulses; Eclipse has one climax',()=>{
 const a=enemy(100,0),b=enemy(145,10),f=fixture([a,b]);
 assert.equal(f.cast(7,a).ok,true);f.advance(2119);assert.equal(f.damage.length,0);f.advance(2120);assert.equal(f.damage.length,2);
 assert.equal(f.cast(10,a).ok,true);f.advance(3310);assert.equal(f.damage.length,8);
 assert.equal(f.cast(14,a).ok,true);assert.equal(f.hero.castAnimation.until,4360);f.advance(4069);assert.equal(f.damage.length,8);
 f.advance(4070);assert.equal(f.damage.length,10);
});
test('Chain never hits the same enemy twice, Gravity and Frost never slow bosses, and silence from stun cancels unreleased damage',()=>{
 const a=enemy(70,0),b=enemy(134,20,{bossType:'world'}),c=enemy(228,40),d=enemy(300,0,{returning:true}),f=fixture([a,b,c,d]);
 assert.equal(f.cast(9,a).ok,true);f.advance(1380);
 assert.deepEqual(f.damage.map(x=>x.m),[a,b,c]);assert.ok(f.damage[0].p>f.damage[1].p&&f.damage[1].p>f.damage[2].p);
 assert.equal(f.cast(12,b).ok,true);f.advance(1760);assert.ok(a.slowUntil>1760);assert.equal(b.slowUntil,undefined);
 assert.equal(f.cast(6).ok,true);f.advance(2140);assert.equal(f.hero.x,0);assert.ok(f.s.buffs.mageFrostStep.until>2140);
 const count=f.damage.length;assert.equal(f.cast(14,b).ok,true);assert.equal(applyMonsterStun(f.hero,950,2141),true);f.advance(3200);assert.equal(f.damage.length,count);
});
test('Mirror, Aurora and Renewal apply finite effects; passive modifiers match their localized cards',()=>{
 const f=fixture(),{hero:h,s}=f;
 for(const p of getPassiveSkills('mage'))h.learnedSkills[p.id]=5;
 const mirror=getSkills('mage')[8];assert.equal(activeSkillCosts(mirror,h).mana,mirror.mana-5);
 assert.equal(f.cast(8).ok,true);f.advance(1380);assert.equal(s.buffs.mageMirror.capacity,200);
 assert.equal(mageDamageTaken(h,s.buffs,100,1380,true),45);assert.equal(s.buffs.mageMirror.capacity,155);
 assert.equal(mageDamageTaken(h,s.buffs,1,1380,true),1);
 assert.equal(f.cast(13).ok,true);f.advance(1760);
 assert.equal(mageDamageDealt(h,s.buffs,enemy(10,0,{slowUntil:8000}),100,1760,true),131);
 assert.equal(mageDamageDealt(h,s.buffs,enemy(10,0),100,1760,false),100);
 const before=h.mp;assert.equal(f.cast(11).ok,true);f.advance(2140);assert.equal(h.mp,before-6+100);
 assert.deepEqual(temporaryEffects(h,s.buffs,2140).map(e=>e.id),['mage_8','mage_13']);
 clearMageEffects(s);assert.deepEqual(temporaryEffects(h,s.buffs,2140),[]);
});
