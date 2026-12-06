import {physicalSkillTick} from '../js/combat/heroAttackRange.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {getSkills,getLearnableSkills,learnSkill,skillRankLevel} from '../js/skills/skillData.js';
import {getPassiveSkills} from '../js/skills/passiveSkills.js';
import {MonsterSystem} from '../js/monsters/MonsterSystem.js';
import {prepareSkill,commitSkill} from '../js/combat/skillRuntime.js';
import {assassinRankValues} from '../js/skills/assassinExpansion.js';
import {castAssassinExpansion,assassinSealDamage,assassinSmokeDamage,assassinCriticalBonus} from '../js/combat/assassinSkillEffects.js';
import {temporaryEffects} from '../js/ui/temporaryEffects.js';
import {assignSkillSlot,normalizeSkillSlots} from '../js/skills/skillSlots.js';
import {createSkillDraft,changeSkillDraft,saveSkillDraft} from '../js/skills/skillDraft.js';
import {createCharacter} from '../js/characters/Character.js';
import {passiveRankDescription,skillAdditionalDetails} from '../js/ui/skillDescriptions.js';
const hero=(level=54)=>createCharacter({classId:'assassin',level});
const build=(level=54)=>{
 const h=hero(level);h.mp=200;h.maxMp=300;
 h.learnedSkills=Object.fromEntries(getLearnableSkills('assassin').map(s=>[s.id,3]));
 h.x=h.y=0;return h;
};
test('Assassin has 15 + 6 RU/EN/ES skills and distinct icons; old IDs are unchanged',()=>{
 for(const lang of ['ru','en','es']){
  const actives=getSkills('assassin',lang),passives=getPassiveSkills('assassin',lang);
  assert.equal(actives.length,15);assert.equal(passives.length,6);
  assert.deepEqual(actives.slice(0,5).map(s=>s.id),Array.from({length:5},(_,i)=>'assassin_'+i));
  assert.equal(new Set(actives.slice(5).map(s=>s.effect)).size,10);
  assert.equal(new Set([...actives,...passives].map(s=>s.iconSvg)).size,21);
  assert.ok([...actives,...passives].every(s=>s.name.length>3));
  assert.equal(new Set(actives.map(s=>s.level)).size,15);
  for(const s of [...actives,...passives]){
   assert.ok(s.description.length>(s.index<5?8:15),s.id);
   if(lang!=='ru')assert.doesNotMatch(s.name+s.description,/[А-Яа-яЁё]/);
   if(s.ranked){assert.ok(passiveRankDescription(s.key,1,lang,'assassin'));assert.notEqual(passiveRankDescription(s.key,1,lang,'assassin'),passiveRankDescription(s.key,5,lang,'assassin'));}
  }
  for(const s of actives.slice(5))assert.doesNotMatch(skillAdditionalDetails(s,5,hero(),lang).join(' '),/undefined|NaN/);
 }
});
test('all 105 ranks can be bought by 54; points and unlocks function across level 1–56',()=>{
 const list=getLearnableSkills('assassin'),h=hero(1);h.skillPoints=0;
 const schedule=list.map(s=>({s,ranks:Array.from({length:5},(_,i)=>skillRankLevel(s,i+1))}));
 assert.deepEqual(schedule.find(x=>x.s.id==='assassin_1').ranks,[5,10,16,23,31]);
 assert.equal(Math.max(...schedule.map(x=>x.ranks[4])),54);
 assert.ok(schedule.every(x=>x.ranks[0]===x.s.level&&x.ranks[0]<=40&&x.ranks.every((v,i)=>!i||v>x.ranks[i-1])));
 // Some levels unlock more ranks than the two points earned that level.
 for(let lvl=1;lvl<=56;lvl++){
  h.level=lvl;if(lvl>1)h.skillPoints+=2;
  for(const {s} of schedule)while(learnSkill(h,s.id)){}
  if(lvl===54)assert.deepEqual(Object.values(h.learnedSkills),Array(21).fill(5));
 }
 assert.equal(h.skillPoints,5);
});
test('old ranks and slots survive; training, slot filters and resource charges stay consistent',()=>{
 const h=hero(5);h.skillPoints=10;h.learnedSkills={assassin_0:4,assassin_1:5};h.skillSlots=['assassin_1',null,'assassin_0',null];
 const saved=JSON.parse(JSON.stringify(h)),restored=createCharacter(saved);restored.mp=80;
 assert.deepEqual(normalizeSkillSlots(restored),h.skillSlots);assert.deepEqual(restored.learnedSkills,h.learnedSkills);
 assert.equal(prepareSkill(restored,'assassin_1',100).ok,true);assert.equal(learnSkill(restored,'assassin_0'),false);
 const d=createSkillDraft(restored);assert.equal(changeSkillDraft(restored,d,'passive_assassin_guard',1),true);assert.equal(changeSkillDraft(restored,d,'passive_assassin_guard',1),false);
 assert.equal(saveSkillDraft(restored,d,()=>true).ok,true);assert.equal(assignSkillSlot(restored,'passive_assassin_guard',1),false);
 for(const s of getSkills('assassin').slice(5)){
  const h=build(),cd=new Map(),cast=prepareSkill(h,s.id,100,cd);
  assert.equal(cast.ok,true);
  assert.equal(cast.skill.mana,s.mana-3);assert.equal(cast.skill.cooldown,s.cooldown-1.5);
  commitSkill(h,cast,100,cd);assert.equal(h.mp,200-cast.skill.mana);
  assert.equal(prepareSkill(h,s.id,101,cd).reason,'cooldown');
  assert.equal(prepareSkill(build(s.level-1),s.id,100,cd).reason,'unlearned');
  assert.equal(assignSkillSlot(h,s.id,4),true);
 }
 assert.equal(prepareSkill(build(),'assassin_0',0).skill.mana,8,'old skills are not discounted');
});
const mob=(x,y)=>({x,y,hp:500,maxHp:500,alive:true,active:true,kind:{}});
function fixture(){
 const h=build(),target=mob(65,0),neighbor=mob(78,16),next=mob(-42,14),far=mob(85,-12),hidden=mob(70,-7);
 let hits=[],events=[];
 const s={hero:h,scene:{},buffs:{},monsters:[target,neighbor,next,far,hidden],cooldowns:new Map(),now:100,select(){},onChange(){},label(){},
 preferred:r=>Math.hypot(target.x,target.y)<=r?target:null,sight:(a,b)=>a!==hidden&&b!==hidden,
 schedule(at,run){events.push({at,run});},
 strike(m,now,value,crit,projectile,after){hits.push({m,value,projectile});m.hp-=Math.round(30*value);if(m.hp<=0)m.alive=false;after(m);}};
 return {s,target,neighbor,next,far,hidden,hits,events};
}
const apply=(f,i,retreat=()=>{})=>castAssassinExpansion(f.s,prepareSkill(f.s.hero,'assassin_'+i,100),f.target,100,retreat);
test('dusk slow, smoke and focus grant different timed effects; no-target casts use actual combat entry',()=>{
 let f=fixture();apply(f,5);assert.equal(f.target.slowUntil,100+assassinRankValues(3).slowSeconds*1000);assert.equal(f.hits.length,1);
 f=fixture();f.s.preferred=()=>null;
 assert.equal(MonsterSystem.prototype.useSkill.call(f.s,'assassin_5',100).reason,'target');assert.equal(f.s.hero.mp,200);
 assert.equal(MonsterSystem.prototype.useSkill.call(f.s,'assassin_6',100).ok,true);assert.equal(f.s.hero.castAnimation.skillId,'assassin_6');
 assert.equal(assassinSmokeDamage(f.s.hero,f.s.buffs,100,200),68);assert.equal(assassinSmokeDamage(f.s.hero,f.s.buffs,100,6000),100);
 assert.equal(MonsterSystem.prototype.useSkill.call(f.s,'assassin_10',100).ok,true);
 assert.equal(assassinCriticalBonus(f.s.hero,f.s.buffs,200,false),17);assert.equal(assassinCriticalBonus(f.s.hero,f.s.buffs,200,true),0);
 assert.deepEqual(temporaryEffects(f.s.hero,f.s.buffs,200,'es').map(s=>s.name),['Cortina de humo','Instinto de caza']);
});
test('ring, poison, rupture, retreat and multi-hit effects obey range, sight, and distinct mechanics',()=>{
 let f=fixture();apply(f,7);assert.equal(f.hits.length,4);assert.ok(f.hits.every(h=>h.m!==f.hidden));
 f=fixture();apply(f,8);assert.equal(assassinSealDamage(f.s.hero,f.target,100,100),114);assert.equal(assassinSealDamage(f.s.hero,f.neighbor,100,100),100);
 const base=prepareSkill(f.s.hero,'assassin_13',100).multiplier;apply(f,13);assert.ok(f.hits.at(-1).value>base*1.47);assert.equal(f.target.assassinSeal,undefined);
 f=fixture();apply(f,9);assert.equal(f.hits.length,1);assert.deepEqual(f.events.map(e=>e.at),[260,420]);f.target.y=300;f.events[0].run();f.target.y=0;f.events[1].run();assert.equal(f.hits.length,1);
 f=fixture();let retreat=0;apply(f,11,n=>retreat=n);assert.equal(retreat,79);assert.equal(f.hits.length,1);
 f=fixture();apply(f,12);assert.equal(f.hits.length,1);assert.equal(f.target.poison.damage,physicalSkillTick(f.s.hero,prepareSkill(f.s.hero,'assassin_12',100).multiplier*assassinRankValues(3).poisonFactor));assert.equal(f.target.poison.ticks,6);assert.ok(f.neighbor.poison&&f.far.poison&&!f.hidden.poison&&!f.next.poison);
 f=fixture();apply(f,14);assert.deepEqual(f.events.map(e=>e.at),[100,480,860]);f.events[0].run();assert.equal(f.hits.length,4);
 f.s.hero.x=500;f.events[1].run();assert.equal(f.hits.length,4,'pulses move with the hero');
});
test('passive kill reward and conditional low-health damage do not double proc',()=>{
 const f=fixture();f.target.hp=2;const base=prepareSkill(f.s.hero,'assassin_5',100).multiplier;apply(f,5);
 assert.equal(f.hits[0].value,base*1.06);assert.equal(f.s.hero.mp,203);
 f.target.alive=true;f.target.hp=1;apply(f,5);assert.equal(f.s.hero.mp,203);
});
