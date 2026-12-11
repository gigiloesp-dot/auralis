import test from 'node:test';
import assert from 'node:assert/strict';
import {createCharacter} from '../js/characters/Character.js';
import {LEVEL_TIERS} from '../js/equipment/catalog.js';
import {equipmentItemStats,normalizeEquipmentItem} from '../js/equipment/items.js';
import {LEGENDARY_ITEM_MIN_LEVEL} from '../js/equipment/rarity.js';
import {rollMonsterLoot} from '../js/monsters/loot.js';
import {testGearPatch} from '../js/systems/testGear.js';

const classes=['archer','assassin','cannoneer','mage','paladin','warrior'];
const outcomes=['critical10','critical20','vampirism1','vampirism2'];
const rates=[0,0,.015,.03];
const draws=[.0375,.1125,.1875,.2625];

test('every eligible legendary weapon rolls one affix per test grant, including repeated level 56 bows',()=>{
 for(const classId of classes){
  for(const [tier,level] of LEVEL_TIERS.entries()){
   if(level<LEGENDARY_ITEM_MIN_LEVEL)continue;
   const hero=createCharacter({classId,level:56});
   const id=`weapon_${classId}_${tier}`;
   for(const [i,draw] of draws.entries()){
    let rolls=0;
    const {patch}=testGearPatch(hero,id,'legendary',()=>{rolls++;return draw;});
    assert.equal(rolls,1);
    Object.assign(hero,patch);
    const item=hero.inventory.at(-1);
    assert.equal(item.affix,outcomes[i],id);
    assert.equal(equipmentItemStats(item,classId).lifeSteal,rates[i],id);
    assert.equal(normalizeEquipmentItem(item,{rng:()=>{throw Error('owned affixes must not reroll');}}).affix,outcomes[i]);
   }
   assert.deepEqual(hero.inventory.map(item=>item.affix),outcomes);
  }
 }
});

test('world boss weapon rolls remain random across all classes and legendary tiers',()=>{
 for(const classId of classes){
  const hero=createCharacter({classId,level:56});
  for(const [tier,level] of LEVEL_TIERS.entries()){
   if(level<LEGENDARY_ITEM_MIN_LEVEL)continue;
   const eligible=LEVEL_TIERS.filter(value=>value>=LEGENDARY_ITEM_MIN_LEVEL&&Math.abs(level-value)<=5);
   for(const [i,draw] of draws.entries()){
    const sequence=[.99,.99,.99,.99,0,0,(eligible.indexOf(level)+.5)/eligible.length,draw];
    const [item]=rollMonsterLoot(hero,{boss:true,bossType:'world',level,loot:'none'},()=>sequence.shift()??.99);
    assert.equal(item.id,`weapon_${classId}_${tier}`);
    assert.equal(item.affix,outcomes[i]);
    assert.equal(equipmentItemStats(item,classId).lifeSteal,rates[i]);
   }
  }
 }
});

test('nonlegendary test gear does not consume any random draw',()=>{
 const hero=createCharacter({classId:'archer',level:56});
 const {patch}=testGearPatch(hero,'weapon_archer_11','epic',()=>{throw Error('unexpected RNG');});
 assert.equal(patch.inventory[0].affix,undefined);
});
