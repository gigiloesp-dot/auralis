import test from 'node:test';
import assert from 'node:assert/strict';
import {createCharacter} from '../js/characters/Character.js';
import {equipmentStats,equipItem,itemDefinition,INVENTORY_CAPACITY} from '../js/equipment/items.js';
import {EQUIPMENT_SLOTS} from '../js/equipment/armor.js';
import {merchantStock,sellItem} from '../js/systems/trading.js';
import {rollLoot,rollMonsterLoot} from '../js/monsters/loot.js';
import {Save} from '../js/systems/save.js';
const classes=['warrior','archer','mage','paladin','assassin','cannoneer'];
const helmet={id:'helmet_5',rarity:'legendary'};
const bag=Array.from({length:INVENTORY_CAPACITY},()=>({id:'copperRing',rarity:'common'}));
const isHelmet=i=>itemDefinition(i)?.slot==='helmet';
test('all six classes have no head slot, stats, new offers or new loot for it',()=>{
 assert.ok(!EQUIPMENT_SLOTS.includes('helmet'));
 for(const classId of classes){
  const hero=createCharacter({classId,level:42,equipment:{helmet}});
  assert.equal(hero.equipment.helmet,undefined);
  assert.deepEqual(hero.inventory,[helmet]);
  assert.deepEqual(equipItem(hero,0),{ok:false,reason:'notEquipment'});
  assert.deepEqual(equipmentStats({...hero,equipment:{helmet,boots:{id:'boots_0',rarity:'common'}}}),{attack:0,defense:1});
  assert.ok(merchantStock(hero,{roles:['merchant','specialMerchant'],maxLevel:42}).every(i=>!isHelmet(i)));
  for(const bossType of ['mini','world','dungeon','arena'])for(let i=0;i<32;i++){
   let step=0;
   const rng=()=>step++%2===0?.00001:i/32;
   assert.ok(rollMonsterLoot(hero,{boss:true,bossType,level:28,loot:'other'},rng).every(i=>!isHelmet(i)));
  }
  for(let i=0;i<32;i++){const draws=[.009,i/32,.1];assert.ok(rollLoot(hero,{type:'other',level:28},()=>draws.shift()??.9).every(i=>!isHelmet(i)));}
  assert.ok(sellItem(hero,0).ok);
 }
});
test('full legacy save keeps a single inactive reserve and restores it when a cell is free',()=>{
 const old={version:3,x:1000,y:1100,gold:127,level:35,equipment:{helmet,boots:{id:'boots_4',rarity:'rare'}},inventory:bag,quests:{forestWolves:{state:'claimed'}}};
 const data=new Map([[Save.key(1),JSON.stringify(old)]]);
 globalThis.localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};
 const migrated=Save.load(1);
 assert.deepEqual(JSON.parse(data.get(Save.headgearBackupKey(1))),old);
 assert.equal(migrated.equipment.helmet,undefined);assert.deepEqual(migrated.retiredHeadgear,[helmet]);assert.deepEqual(migrated.inventory,bag);
 const live=createCharacter(migrated);
 assert.deepEqual(live.retiredHeadgear,[helmet]);assert.equal(live.inventory.length,60);
 assert.ok(Save.write(live,1));assert.deepEqual(Save.load(1).retiredHeadgear,[helmet]);
 live.inventory.pop();assert.ok(Save.write(live,1));
 const reload=Save.load(1);assert.equal(reload.retiredHeadgear,undefined);assert.equal(reload.equipment.helmet,undefined);
 assert.equal(reload.inventory.length,60);assert.deepEqual(reload.inventory.filter(isHelmet),[helmet]);
 assert.deepEqual(reload.equipment,live.equipment);assert.deepEqual(reload.quests,old.quests);assert.equal(reload.gold,127);
 assert.ok(Save.write(createCharacter(reload),1));assert.equal(Save.load(1).inventory.filter(isHelmet).length,1);
});
