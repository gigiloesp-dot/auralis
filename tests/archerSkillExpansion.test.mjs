import test from 'node:test';
import assert from 'node:assert/strict';
import {getSkills} from '../js/skills/skillData.js';
import {getPassiveSkills} from '../js/skills/passiveSkills.js';
import {prepareSkill,commitSkill} from '../js/combat/skillRuntime.js';
import {archerMarkedDamage,archerVeilDamage,castArcherExpansion,archerLineTargets} from '../js/combat/archerSkillEffects.js';
import {assignSkillSlot,normalizeSkillSlots} from '../js/skills/skillSlots.js';
import {temporaryEffects} from '../js/ui/temporaryEffects.js';
const monster=(x,y,hp=500)=>({x,y,hp,maxHp:500,alive:true,active:true,kind:{}});
const hero=(level=56)=>({classId:'archer',level,hp:80,mp:80,maxMp:200,x:0,y:0,learnedSkills:{...Object.fromEntries(getSkills('archer').map(s=>[s.id,3])),passive_archer_quiver:2,passive_archer_breath:3,passive_archer_rhythm:2,passive_archer_distance:3},skillSlots:['archer_0',null,null,null]});
test('all ten new skills are localized, consume effective resources, and respect level and original slots',()=>{
 for(const lang of ['ru','en','es']){
  const list=getSkills('archer',lang);
  assert.equal(list.length,15);assert.equal(new Set(list.map(s=>s.iconSvg)).size,15);
  assert.equal(getPassiveSkills('archer',lang).length,6);
  assert.equal(new Set(list.slice(5).map(s=>s.effect)).size,10);
  for(const s of list.slice(5)){
   const h=hero(),cd=new Map(),cast=prepareSkill(h,s.id,100,cd);
   assert.ok(cast.ok);
   assert.equal(cast.skill.mana,s.mana-2);assert.equal(cast.skill.cooldown,s.cooldown-1);
   commitSkill(h,cast,100,cd);assert.equal(h.mp,82-s.mana);
   assert.equal(prepareSkill(h,s.id,101,cd).reason,'cooldown');
   assert.equal(prepareSkill(hero(s.level-1),s.id,101).reason,'unlearned');
   assert.ok(assignSkillSlot(h,s.id,4));
   assert.deepEqual(normalizeSkillSlots(h),['archer_0',null,null,s.id]);
   if(lang!=='ru')assert.doesNotMatch(s.name+s.description,/[А-Яа-яЁё]/);
  }
 }
});
const fixture=()=>{const h=hero(),target=monster(230,0),neighbor=monster(260,30),third=monster(280,5),boss=monster(268,50);boss.kind.boss=true;
 const points=[],hits=[],s={hero:h,scene:{},buffs:{},monsters:[target,neighbor,third,boss],now:100, onChange(){},label(){},sight:()=>true,
 move(m,x,y,n){points.push({m,x,y,n})},schedule:(at,run)=>points.push({at,run}),damage:()=>({damage:20}),
 strike(m,t,amount,c,projectile,after){let value=typeof amount==='function'?amount(m):amount;hits.push({m,t,value,projectile});m.hp-=Math.round(30*value);if(m.hp<=0)m.alive=false;after(m);}};
 return {s,target,neighbor,third,boss,points,hits};
};
const apply=(f,index,retreat=()=>{})=>castArcherExpansion(f.s,prepareSkill(f.s.hero,'archer_'+index,100),index===11?null:f.target,100,340,retreat);
test('expansion casts implement an actual line, poison, retreat, mark, bounce and frost',()=>{
 let f=fixture();assert.deepEqual(archerLineTargets(f.s.hero,f.target,f.s.monsters,340,()=>true),[f.target,f.third]);apply(f,5);assert.equal(f.hits.length,2);assert.ok(f.hits[0].value>f.hits[1].value);
 f=fixture();apply(f,6);assert.ok(f.target.poison.damage>0&&f.target.poison.until>6000);
 f=fixture();let retreat;apply(f,7,n=>retreat=n);assert.equal(retreat,86);assert.equal(f.hits.length,1);
 f=fixture();apply(f,8);assert.equal(archerMarkedDamage(f.s.hero,f.target,100,100),116);assert.equal(archerMarkedDamage(f.s.hero,f.neighbor,100,100),100);
 f=fixture();apply(f,9);assert.equal(new Set(f.hits.map(h=>h.m)).size,3);
 f=fixture();apply(f,10);assert.ok(f.neighbor.slowUntil>100&&f.hits.length>1);
});
test('one-hit shield, execution threshold, boss-safe pull and timed field use different mechanics',()=>{
 let f=fixture();apply(f,11);assert.ok(temporaryEffects(f.s.hero,f.s.buffs,100).some(x=>x.id==='archer_11'));assert.equal(archerVeilDamage(f.s.buffs,100,200),50);assert.equal(archerVeilDamage(f.s.buffs,100,300),100);
 f=fixture();f.target.hp=100;apply(f,12);const fin=f.hits[0].value;f=fixture();apply(f,12);assert.ok(fin>f.hits[0].value*1.49);
 f=fixture();apply(f,13);assert.ok(f.points.some(p=>p.m===f.neighbor));assert.ok(f.points.every(p=>p.m!==f.boss));
 f=fixture();apply(f,14);assert.deepEqual(f.points.map(p=>p.at),[450,1450,2450]);assert.equal(f.hits.length,0);f.s.now=450;f.points[0].run();assert.ok(f.hits.length>1);
 f=fixture();f.target.hp=4;apply(f,5);assert.equal(f.s.hero.mp,83);assert.equal(f.s.buffs.archerBreathReady,4100);
});

test('Archer unlocks and rank thresholds are separate; historical ranks survive the new gates',async()=>{
 const {skillRankLevel,learnSkill}=await import('../js/skills/skillData.js');
 const {createSkillDraft,changeSkillDraft,saveSkillDraft}=await import('../js/skills/skillDraft.js');
 const skills=getSkills('archer'),trap=skills.find(s=>s.id==='archer_1'),last=skills.find(s=>s.id==='archer_14');
 assert.equal(Math.max(...skills.map(s=>s.level)),40);assert.equal(Math.min(...skills.map(s=>s.level)),1);
 assert.deepEqual([1,2,3,4,5].map(i=>skillRankLevel(trap,i)),[5,10,16,23,31]);
 assert.equal(skillRankLevel(last,5),54);
 for(const s of skills){const steps=[1,2,3,4,5].map(i=>skillRankLevel(s,i));assert.ok(steps.every((v,i)=>!i||v>steps[i-1]));}
 const h={...hero(5),skillPoints:9,learnedSkills:{}};
 assert.ok(learnSkill(h,trap.id));assert.equal(learnSkill(h,trap.id),false);
 const d=createSkillDraft(h);assert.equal(changeSkillDraft(h,d,trap.id,1),false);
 d.ranks[trap.id]=2;d.points--;
 assert.deepEqual(saveSkillDraft(h,d),{ok:false,reason:'invalid'});
 h.level=10;assert.ok(learnSkill(h,trap.id));assert.equal(learnSkill(h,trap.id),false);
 h.level=16;assert.ok(learnSkill(h,trap.id));
 const existing={...hero(5),learnedSkills:{[trap.id]:5}};
 assert.ok(prepareSkill(existing,trap.id,100).ok);
 assert.equal(learnSkill(existing,trap.id),false);assert.equal(existing.learnedSkills[trap.id],5);
});

test('by level 54 all 105 Archer ranks are purchasable; passives never occupy a button',async()=>{
 const {getLearnableSkills,learnSkill,skillRankLevel}=await import('../js/skills/skillData.js');
 const {createSkillDraft,changeSkillDraft,draftSkillChanges,saveSkillDraft}=await import('../js/skills/skillDraft.js');
 const list=getLearnableSkills('archer');
 assert.equal(list.length,21);assert.equal(list.filter(s=>s.ranked&&s.type==='passive').length,6);
 assert.ok(list.every(s=>s.level<=40&&skillRankLevel(s,5)<=54));
 assert.equal(Math.max(...list.map(s=>skillRankLevel(s,5))),54);
 const low={...hero(4),learnedSkills:{},skillPoints:9};
 const d=createSkillDraft(low);assert.equal(changeSkillDraft(low,d,'passive_archer_style',1),true);
 assert.equal(changeSkillDraft(low,d,'passive_archer_style',1),false);
 assert.equal(draftSkillChanges(d),1);assert.deepEqual(saveSkillDraft(low,d),{ok:true});
 assert.equal(low.learnedSkills.passive_archer_style,1);assert.equal(assignSkillSlot(low,'passive_archer_style',1),false);
 const h={...hero(54),learnedSkills:{},skillPoints:(54-1)*2};
 for(const s of list)for(let rank=0;rank<5;rank++)assert.ok(learnSkill(h,s.id),s.id+' rank '+(rank+1));
 assert.equal(h.skillPoints,1);
 assert.equal(h.skillPoints+(56-54)*2,5);
});
