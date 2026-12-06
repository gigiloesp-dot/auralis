import test from 'node:test';
import assert from 'node:assert/strict';
import {createCharacter} from '../js/characters/Character.js';
import {equipmentItemStats,equipmentStats,weaponAttackRange} from '../js/equipment/items.js';
import {heroAttackRange,rollAttack} from '../js/combat/heroAttackRange.js';
import {combatSpec} from '../js/combat/skillRuntime.js';
import {calculateDamage} from '../js/combat/combat.js';
import {MonsterSystem} from '../js/monsters/MonsterSystem.js';
import {derivedAttributes} from '../js/systems/attributes.js';
import {gearRangeValue,gearRows,gearValue} from '../js/ui/gearLabels.js';
const epic=id=>({id,rarity:'epic'});
const classes=['paladin','warrior','assassin','archer','mage','cannoneer'];
const close=(a,b,d=.00012)=>assert.ok(Math.abs(a-b)<d,`${a} vs ${b}`);
test('spreads apply only to weapons, preserve original minimum and cap at +30% in all classes and tiers',()=>{
 for(const classId of classes)for(let level=0;level<=11;level++){
  const weapon=epic('weapon_'+classId+'_'+level),stats=equipmentItemStats(weapon,classId),{min,max}=weaponAttackRange(weapon,classId);
  assert.ok(min>0);assert.equal(min,stats.attack);close(max,min*1.30);
  const h=createCharacter({classId,level:56,equipment:{weapon,ring:epic('ring_11'),amulet:epic('amulet_11')}});
  const gear=equipmentStats(h),attr=derivedAttributes(h),spec=combatSpec(classId);
  const sum=heroAttackRange(h,classId==='mage');
  close(sum.min,(12+56*2+gear.attack+(classId==='mage'?attr.magicAttack:attr.physicalAttack))*spec.attackMultiplier);
  close(sum.max-sum.min,(max-min)*spec.attackMultiplier);
  delete h.equipment.weapon;const fixed=heroAttackRange(h);assert.equal(fixed.min,fixed.max);
  assert.deepEqual(weaponAttackRange(h.equipment.ring,h),{min:0,max:0});
 }
});
test('weapon roll uses real combat formula and each ordinary strike can differ',()=>{
 const h=createCharacter({classId:'archer',level:27,equipment:{weapon:epic('weapon_archer_5')}});
 const m=Object.assign(Object.create(MonsterSystem.prototype),{hero:h,scene:{},buffs:{}});
 const range=heroAttackRange(h),random=Math.random;
 try{
  for(const [sample,value] of [[0,range.min],[.5,(range.min+range.max)/2],[1,range.max]]){
   const draws=[.999,sample];Math.random=()=>draws.shift()??.999;
   const hit=m.damage(1,false,0);
   assert.equal(hit.critical,false);assert.equal(hit.damage,calculateDamage({attack:value}));
  }
 }finally{Math.random=random;}
 assert.equal(rollAttack({min:70,max:91},()=>.5),80.5);
 assert.equal(rollAttack({min:70,max:70},()=>{throw Error('Fixed attack should not roll');}),70);
});
test('item and defense display use localized single decimals; jewelry keeps a fixed attack',()=>{
 assert.equal(gearRangeValue('attack',70,91,'en',true),'+70–+91');
 assert.equal(gearRangeValue('attack',70,70,'ru'),'70');
 assert.equal(gearValue('defense',92.44995,'ru'),'92,4');
 assert.equal(gearValue('defense',98.22,'en'),'98.2');
 assert.equal(gearValue('defense',98.22,'es'),'98,2');
 const weapon=gearRows(epic('weapon_archer_5'),'archer').find(s=>s.key==='attack');
 assert.ok(weapon.max>weapon.value);
 assert.equal(gearRows(epic('ring_11'),'archer').find(s=>s.key==='attack').max,undefined);
});
