import test from 'node:test';
import assert from 'node:assert/strict';
import {createCharacter} from '../js/characters/Character.js';
import {GENERATED_ITEMS} from '../js/equipment/catalog.js';
import {GALA_JEWELRY_ITEMS,galaJewelryId} from '../js/equipment/galaJewelry.js';
import {ITEM_DEFS,equipItem,equipmentItemStats,equipmentStats,itemDefinition,itemName} from '../js/equipment/items.js';
import {rollGalaJewelryDrop} from '../js/loot/galaJewelryDrops.js';
import {createGroundDrops,groundLootState,pickupGroundDrop} from '../js/loot/groundLoot.js';
import {Save} from '../js/systems/save.js';

const boss={key:'gala:40:visit-1:keeper',id:'keeper',x:200,y:200,kind:{boss:true}};

test('Gala has six exclusive effects per slot and tier, including grandfathered plain jewelry',()=>{
 assert.equal(Object.keys(GALA_JEWELRY_ITEMS).length,36);
 for(const [id,def] of Object.entries(GALA_JEWELRY_ITEMS)){
  assert.equal(ITEM_DEFS[id],undefined);
  assert.equal(GENERATED_ITEMS[id],undefined);
  assert.equal(itemDefinition({id}),def);
  assert.equal(GENERATED_ITEMS[def.baselineId].level,{40:42,46:48,54:52}[def.level]);
  for(const classId of ['archer','mage','warrior','paladin','cannoneer','assassin']){
   const standard=equipmentItemStats({id:def.baselineId},classId),stats=equipmentItemStats({id},classId);
   assert.equal(standard.lifeSteal+standard.criticalDamageBonus,0);
   assert.equal(stats.attack,standard.attack*2+(def.galaJewelryEffect==='attacking'?{40:30,46:35,54:40}[def.level]:0));
   assert.equal(stats.defense,def.galaJewelryEffect==='guarding'?{40:60,46:70,54:80}[def.level]:0);
   assert.equal(stats.attackSpeedBonus,def.galaJewelryEffect==='swift'?{40:.03,46:.03,54:.05}[def.level]:0);
   assert.equal(stats.lifeSteal,def.galaJewelryEffect==='draining'?.02:0);
   assert.equal(stats.criticalDamageBonus,def.galaJewelryEffect==='sundering'?.15:0);
  }
  for(const lang of ['ru','en','es'])assert.equal(itemName({id},lang),def.names[lang]);
 }
});

test('one separate seeded event produces 5% two, 20% one, 75% none and distinct item rolls',()=>{
 const makeRoll=chance=>(_key,_when,salt)=>salt.endsWith('count')?chance:salt==='gala-jewelry-v1-effect-0'?.75:salt.endsWith('-0')?.1:.9;
 for(const [chance,count] of [[0,2],[.04999,2],[.05,1],[.24999,1],[.25,0],[.9,0]]){
  const drops=rollGalaJewelryDrop(boss,987,40,makeRoll(chance));
  assert.equal(drops.length,count);
  if(count>0)assert.deepEqual(drops[0],{id:galaJewelryId(40,'ring','draining'),rarity:'epic',quantity:1});
  if(count===2)assert.deepEqual(drops[1],{id:galaJewelryId(40,'amulet','sundering'),rarity:'epic',quantity:1});
 }
 assert.deepEqual(rollGalaJewelryDrop({...boss,kind:{boss:false}},987,40,makeRoll(0)),[]);
 assert.deepEqual(rollGalaJewelryDrop(boss,987,41,makeRoll(0)),[]);
 assert.deepEqual(rollGalaJewelryDrop(boss,NaN,40,makeRoll(0)),[]);
 for(const [effect,value] of [['attacking',0],['attacking',.17499],['guarding',.17501],['guarding',.34999],['swift',.35001],['swift',.52499],['plain',.52501],['plain',.69999],['draining',.70],['draining',.84999],['sundering',.85],['sundering',.99999]]){
  const [drop]=rollGalaJewelryDrop(boss,987,40,(_key,_when,salt)=>salt.includes('effect-')?value:.1);
  assert.equal(drop.id,galaJewelryId(40,'ring',effect));
 }
 const counts=[0,0,0],outcomes={plain:0,attacking:0,guarding:0,swift:0,draining:0,sundering:0};
 for(let i=0;i<10000;i++){
  const drops=rollGalaJewelryDrop(boss,1000+i,54);counts[drops.length]++;
  for(const item of drops)outcomes[itemDefinition(item).galaJewelryEffect]++;
  assert.deepEqual(rollGalaJewelryDrop(boss,1000+i,54),drops);
 }
 assert.ok(Math.abs(counts[1]/10000-.20)<.015);
 assert.ok(Math.abs(counts[2]/10000-.05)<.009);
 for(const [effect,chance] of [['plain',.175],['attacking',.175],['guarding',.175],['swift',.175],['draining',.15],['sundering',.15]])assert.ok(Math.abs(outcomes[effect]/(counts[1]+2*counts[2])-chance)<.03);
});

test('Gala drops remain different through ground save, pickup, equip and another save',()=>{
 const at=Date.now();
 const region='gala-40',hero=createCharacter({name:'Tester',classId:'mage',level:40,region,x:200,y:200});
 const items=rollGalaJewelryDrop(boss,at,40,(_key,_at,salt)=>salt==='gala-jewelry-v1-effect-0'?.75:salt.endsWith('-1')?.9:0);
 assert.equal(items.length,2);
 const created=createGroundDrops(hero,boss,items,at,{now:at});
 assert.equal(created.ok,true);
 const restored=Save.normalize(hero);
 assert.equal(Object.keys(groundLootState(restored).drops).length,2);
 for(const id of created.ids)assert.equal(pickupGroundDrop(restored,id,{now:at+10,save:()=>true}).ok,true);
 for(const item of items)assert.ok(equipItem(restored,restored.inventory.findIndex(i=>i.id===item.id)).ok);
 const reloaded=Save.normalize(restored);
 const stats=equipmentStats(reloaded);
 assert.equal(reloaded.equipment.ring.id,items[0].id);
 assert.equal(reloaded.equipment.amulet.id,items[1].id);
 assert.equal(stats.lifeSteal,.02);
 assert.equal(stats.criticalDamageBonus,.15);
});

test('attack-only purple jewelry survives save and grants no critical or vampirism bonuses',()=>{
 const id=galaJewelryId(46,'amulet','plain');
 const hero=createCharacter({name:'Tester',classId:'mage',level:46,inventory:[{id,rarity:'epic'}]});
 assert.equal(equipItem(hero,hero.inventory.findIndex(i=>i.id===id)).ok,true);
 const restored=Save.normalize(hero);
 assert.deepEqual(restored.equipment.amulet,{id,rarity:'epic',quantity:1});
 const stats=equipmentItemStats(restored.equipment.amulet,restored);
 assert.equal(stats.attack,32);
 assert.equal(stats.lifeSteal,0);
 assert.equal(stats.criticalDamageBonus,0);
});

test('new purple jewelry retains its specific ordinary bonus through save and equip',()=>{
 for(const slot of ['ring','amulet'])for(const [effect,bonus,amount] of [['attacking','attack',40],['guarding','defense',80],['swift','attackSpeedBonus',.05]]){
  const id=galaJewelryId(54,slot,effect);
  const hero=createCharacter({name:'Tester',classId:'mage',level:54,inventory:[{id,rarity:'epic'}]});
  assert.ok(equipItem(hero,hero.inventory.findIndex(i=>i.id===id)).ok);
  const restored=Save.normalize(hero);
  assert.equal(restored.equipment[slot].id,id);
  assert.equal(restored.equipment[slot].rarity,'epic');
  const stats=equipmentItemStats(restored.equipment[slot],restored);
  assert.equal(stats[bonus],amount+(bonus==='attack'?itemDefinition({id}).attack:0));
  assert.equal(stats.lifeSteal+stats.criticalDamageBonus,0);
 }
});
