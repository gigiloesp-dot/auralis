import test from 'node:test';
import assert from 'node:assert/strict';
import {createCharacter} from '../js/characters/Character.js';
import {getSkills} from '../js/skills/skillData.js';
import {prepareSkill} from '../js/combat/skillRuntime.js';
import {skillDamagePercent} from '../js/combat/skillDamage.js';
import {MonsterSystem} from '../js/monsters/MonsterSystem.js';

const classes=['archer','assassin','warrior','paladin','mage','cannoneer'];
const item=(id,rarity='epic')=>({id,rarity,quantity:1});

test('each class uses the same unlock-level ladder and retains all five ranks',()=>{
 for(const classId of classes){
  const skills=getSkills(classId).sort((a,b)=>a.level-b.level);
  const h=createCharacter({level:56,classId});
  for(let rank=1;rank<=5;rank++){
   let prior=0;
   for(const skill of skills){
    h.learnedSkills[skill.id]=rank;
    const cast=prepareSkill(h,skill.id,100);
    assert.ok(cast.ok,skill.id);
    assert.ok(cast.multiplier>=prior,skill.id);
    assert.equal(cast.multiplier,(skillDamagePercent(skill)+20*(rank-1))/100);
    prior=cast.multiplier;
   }
   assert.equal(skillDamagePercent(skills[0],rank),120+20*(rank-1));
   assert.equal(skillDamagePercent(skills.at(-1),rank),220+20*(rank-1));
  }
 }
});

test('skills use current equipment, rage and the attack stat shown for each class',()=>{
 const originalRandom=Math.random;
 try{
  Math.random=()=>.999;
  for(const classId of classes){
   const h=createCharacter({level:56,classId,stats:{strength:25,intelligence:65},equipment:{weapon:item('weapon_'+classId+'_11'),ring:item('ring_5')}});
   const fight=Object.create(MonsterSystem.prototype);Object.assign(fight,{hero:h,buffs:{},scene:{}});
   const skill=(p,magic)=>fight.damage(p,false,100,magic,true);
   const basic=fight.damage(1,false,100,classId==='mage').damage;
   assert.ok(skill(1.2,false).damage>basic);
   assert.ok(skill(2.2,false).damage>skill(1.2,false).damage);
   assert.equal(skill(1.7,true).damage,skill(1.7,false).damage);
   assert.equal(skill(1.7,true).magic,true);
   const beforeStat=skill(1.7,false).damage;
   h.stats[classId==='mage'?'intelligence':'strength']+=15;
   assert.ok(skill(1.7,false).damage>beforeStat);
   const afterStat=skill(1.7,false).damage;
   h.stats[classId==='mage'?'strength':'intelligence']+=15;
   assert.equal(skill(1.7,false).damage,afterStat);
   delete h.equipment.ring;
   const withoutRing=skill(1.7,false).damage;
   h.equipment.ring=item('ring_5');
   assert.ok(skill(1.7,false).damage>withoutRing);
   fight.buffs.rage=200;
   assert.ok(skill(1.7,false).damage>withoutRing*1.3);
  }
 }finally{Math.random=originalRandom;}
});
