import test from 'node:test';
import assert from 'node:assert/strict';
import {createCharacter} from '../js/characters/Character.js';
import {addItem,equipmentStats,equipItem,itemDefinition,INVENTORY_CAPACITY} from '../js/equipment/items.js';
import {EQUIPMENT_SLOTS} from '../js/equipment/armor.js';
import {merchantStock,sellItem} from '../js/systems/trading.js';
import {rollLoot,rollMonsterLoot} from '../js/monsters/loot.js';
import {normalizeGroundLoot} from '../js/loot/groundLoot.js';
import {SharedStorage,STORAGE_KEY} from '../js/systems/storage.js';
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
  assert.deepEqual(hero.inventory,[]);assert.deepEqual(hero.retiredHeadgear,[helmet]);
  assert.equal(addItem(hero,helmet),false);
  assert.deepEqual(equipItem({...hero,inventory:[helmet]},0),{ok:false,reason:'notEquipment'});
  assert.deepEqual(equipmentStats({...hero,equipment:{helmet,boots:{id:'boots_0',rarity:'common'}}}),{attack:0,defense:1});
  assert.ok(merchantStock(hero,{roles:['merchant','specialMerchant'],maxLevel:42}).every(i=>!isHelmet(i)));
  for(const bossType of ['mini','world','dungeon','arena'])for(let i=0;i<32;i++){
   let step=0;
   const rng=()=>step++%2===0?.00001:i/32;
   assert.ok(rollMonsterLoot(hero,{boss:true,bossType,level:28,loot:'other'},rng).every(i=>!isHelmet(i)));
  }
  for(let i=0;i<32;i++){const draws=[.009,i/32,.1];assert.ok(rollLoot(hero,{type:'other',level:28},()=>draws.shift()??.9).every(i=>!isHelmet(i)));}
  assert.deepEqual(sellItem(hero,0),{ok:false,reason:'invalid'});
 }
});
test('full legacy save archives the retired item without returning it to the bag',()=>{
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
 const reload=Save.load(1);assert.deepEqual(reload.retiredHeadgear,[helmet]);assert.equal(reload.equipment.helmet,undefined);
 assert.equal(reload.inventory.length,59);assert.deepEqual(reload.inventory.filter(isHelmet),[]);
 assert.deepEqual(reload.equipment,live.equipment);assert.deepEqual(reload.quests,old.quests);assert.equal(reload.gold,127);
 assert.ok(Save.write(createCharacter(reload),1));assert.equal(Save.load(1).inventory.filter(isHelmet).length,0);assert.deepEqual(Save.load(1).retiredHeadgear,[helmet]);
});

test('legacy inventory, shared storage and old ground loot do not expose helmets',()=>{
 const oldBagHelmet={id:'helmet_1',rarity:'rare'},ring={id:'copperRing',rarity:'common'};
 const hero=createCharacter({inventory:[oldBagHelmet,ring],equipment:{helmet}});
 assert.equal(hero.inventory.length,1);assert.deepEqual(hero.retiredHeadgear,[oldBagHelmet,helmet]);
 const data=new Map([[STORAGE_KEY,JSON.stringify({version:1,items:[oldBagHelmet,ring]})]]);
 globalThis.localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};
 assert.deepEqual(SharedStorage.load(),[ring]);assert.ok(SharedStorage.transfer(hero,'withdraw',0,1).ok);
 assert.deepEqual(SharedStorage.load(),[]);
 assert.deepEqual(JSON.parse(data.get(STORAGE_KEY)).retiredHeadgear,[oldBagHelmet]);
 const now=Date.now(),drop=(id,item)=>({id,region:'forest',x:1030,y:1140,item,createdAt:now});
 const ground=normalizeGroundLoot({drops:{'drop-1':drop('drop-1',helmet),'drop-2':drop('drop-2',ring)}},{now});
 assert.deepEqual(Object.keys(ground.drops),['drop-2']);
});
