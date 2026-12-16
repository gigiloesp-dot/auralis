import test from 'node:test';
import assert from 'node:assert/strict';
import {affixFor,rollLegendaryAffix,legendaryAffixStats,LEGENDARY_AFFIXES} from '../js/equipment/rarity.js';
import {itemDefinition,normalizeEquipmentItem,equipmentItemStats,equipmentStats} from '../js/equipment/items.js';
import {createCharacter} from '../js/characters/Character.js';
import {attackIntervalMs} from '../js/combat/attackTiming.js';
import {createGroundDrops,groundLootState,pickupGroundDrop} from '../js/loot/groundLoot.js';
import {Save} from '../js/systems/save.js';
const w={id:'weapon_archer_11',rarity:'legendary',quantity:1};
const armor={id:'chest_11',rarity:'legendary',quantity:1};
const shield={id:'shield_11',rarity:'legendary',quantity:1};
test('legendary roll keeps exactly 30% rare and 70% ordinary, with only slot-appropriate ranges',()=>{
 for(const item of [w,armor,shield]){
  const def=itemDefinition(item),counts={},seen=new Set();
  for(let i=0;i<10000;i++){
   const id=rollLegendaryAffix(def,(i+.5)/10000),stats=legendaryAffixStats(id,def);
   const [key]=Object.keys(stats);counts[key]=(counts[key]||0)+1;seen.add(id);
   if(key==='attack')assert.ok(stats.attack>=30&&stats.attack<=40);
   if(key==='defense')assert.ok(stats.defense>=60&&stats.defense<=80);
   if(key==='attackSpeedBonus')assert.ok([.03,.05].includes(stats.attackSpeedBonus));
  }
  assert.equal(counts.criticalDamageBonus+counts.lifeSteal,3000);
  assert.deepEqual(Object.keys(counts).slice(2),def.slot==='weapon'?['attack','attackSpeedBonus']:['defense']);
  assert.equal(seen.size,def.slot==='weapon'?17:25);
 }
});
test('flat bonuses are additive and stay exact through refinement and combat stats',()=>{
 for(const [item,ordinary,field,expected] of [[w,'attack40','attack',40],[w,'speed3','attackSpeedBonus',.03],[w,'speed5','attackSpeedBonus',.05],[armor,'defense60','defense',60],[shield,'defense80','defense',80]]){
  for(const refinement of [0,13]){
   const baseline=equipmentItemStats({...item,refinement,affix:'critical10'},'archer');
   const ordinaryStats=equipmentItemStats({...item,refinement,affix:ordinary},'archer');
   assert.ok(Math.abs(ordinaryStats[field]-baseline[field]-expected)<.00001);
   assert.equal(ordinaryStats.criticalDamageBonus,0);assert.equal(ordinaryStats.lifeSteal,0);
  }
 }
 const h=createCharacter({level:56,classId:'archer',equipment:{weapon:{...w,affix:'critical10'}}});
 const slower=attackIntervalMs(h,0);h.equipment.weapon={...w,affix:'speed5'};
 assert.ok(attackIntervalMs(h,0)<slower);assert.equal(equipmentStats(h).attackSpeedBonus,.06);
});
test('preserves new drops through the ground and bag save path and old affixes never reroll',()=>{
 const h=createCharacter({level:56,classId:'archer',x:1000,y:1000});
 const item=normalizeEquipmentItem(w,{rng:()=>.999});
 assert.equal(item.affix,'speed5');
 const now=Date.now(),id=createGroundDrops(h,{id:'world-boss',x:h.x,y:h.y},[item],now,{now}).ids[0];
 const restored=createCharacter(Save.normalize(h));
 assert.equal(groundLootState(restored).drops[id].item.affix,'speed5');
 assert.ok(pickupGroundDrop(restored,id,{now,save:()=>true}).ok);
 assert.equal(restored.inventory.at(-1).affix,'speed5');
 for(const affix of Object.keys(LEGENDARY_AFFIXES))assert.equal(normalizeEquipmentItem({...w,affix},{rng:()=>{throw new Error('must not reroll');}}).affix,affix);
 assert.equal(affixFor(w,itemDefinition(w)),normalizeEquipmentItem(w).affix);
 assert.equal(legendaryAffixStats('defense80',itemDefinition(w)),null);
});
