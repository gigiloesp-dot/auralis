import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bagExtraRows,bagRowPrice,buyBagRow,inventoryCapacity} from '../js/equipment/bagExpansion.js';
import {addItem,unequipItem} from '../js/equipment/items.js';
import {createCharacter} from '../js/characters/Character.js';
import {Save} from '../js/systems/save.js';
import {SharedStorage} from '../js/systems/storage.js';
import {NPCS} from '../js/npc/npcData.js';
import {buyRefinementScroll,merchantSellsPotions} from '../js/systems/trading.js';
import {claimStarterGift} from '../js/systems/starterGift.js';
import {createGroundDrops,pickupGroundDrop} from '../js/loot/groundLoot.js';
import {testGearPatch} from '../js/systems/testGear.js';
import {rollRefinementScrollDrop} from '../js/loot/refinementDrops.js';
import {CATACOMBS,createCatacombContent} from '../js/dungeons/catacombData.js';

const gear=()=>({id:'rustySword'});
const bag=size=>Array.from({length:size},gear);
const ok=()=>true;
test('all twenty rows unlock in order for the exact price ladder, with no reset or over-capacity',()=>{
 const h=createCharacter({inventory:bag(60),gold:9_510_000});
 assert.equal(inventoryCapacity(h),60);
 assert.deepEqual(buyBagRow(h,2,ok),{ok:false,reason:'order'});
 assert.equal(addItem(h,gear()),false);
 for(let i=1;i<=20;i++){
  const price=i===1?10_000:50_000*(i-1),gold=h.gold;
  assert.equal(bagRowPrice(i),price);
  assert.deepEqual(buyBagRow(h,i,ok),{ok:true,row:i,price,capacity:60+i*10});
  assert.equal(h.gold,gold-price);
  assert.equal(addItem(h,gear()),true);
  assert.equal(buyBagRow(h,i,ok).ok,false);
 }
 assert.equal(h.gold,0);assert.equal(inventoryCapacity(h),260);assert.equal(buyBagRow(h,21,ok).reason,'complete');
});
test('failed payments and canceled or stale purchases leave gold and capacity intact',()=>{
 const h={gold:9999,inventory:bag(60)};
 assert.equal(buyBagRow(h,1,ok).reason,'funds');
 h.gold=10_000;
 let calls=0;
 for(const save of [()=>false,()=>{throw Error('quota');},()=>undefined]){
  assert.equal(buyBagRow(h,1,()=>{calls++;return save();}).reason,'storage');
  assert.equal(h.gold,10000);assert.equal(Object.hasOwn(h,'bagExtraRows'),false);
 }
 assert.equal(calls,3);
 assert.equal(inventoryCapacity({bagExtraRows:21}),260);
 assert.equal(bagExtraRows({bagExtraRows:2.5}),0);
});
test('slot-specific save, export, storage transfers and live item insertion retain expanded capacity',()=>{
 const old=globalThis.localStorage,map=new Map();
 globalThis.localStorage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};
 try{
  const a=createCharacter({name:'one',inventory:bag(60),gold:10000,equipment:{weapon:gear()}});
  const b=createCharacter({name:'two',inventory:bag(60)});
  assert.equal(Save.write(a,1),true);assert.equal(Save.write(b,2),true);
  assert.equal(buyBagRow(a,1,()=>Save.write(a,1)).ok,true);
  assert.equal(unequipItem(a,'weapon'),true);
  const grant=testGearPatch(a,'rustySword','common');
  assert.equal(grant.patch.inventory.length,62);
  while(a.inventory.length<70)assert.equal(addItem(a,gear()),true);
  assert.equal(addItem(a,gear()),false);
  assert.equal(SharedStorage.transfer(a,'deposit',69,1).ok,true);
  assert.equal(SharedStorage.transfer(b,'withdraw',0,2).reason,'full');
  assert.equal(SharedStorage.transfer(a,'withdraw',0,1).ok,true);
  const reopened=createCharacter(Save.load(1));
  assert.equal(reopened.inventory.length,70);assert.equal(reopened.bagExtraRows,1);assert.equal(reopened.gold,0);
  assert.equal(createCharacter(Save.load(2)).bagExtraRows,0);
  assert.equal(Save.validateImport(Save.export(1)).data.inventory.length,70);
  const maxed=createCharacter({bagExtraRows:20,inventory:bag(260)});
  assert.equal(Save.write(maxed,3),true);
  assert.equal(createCharacter(Save.load(3)).inventory.length,260);
 }finally{if(old===undefined)delete globalThis.localStorage;else globalThis.localStorage=old;}
});
test('merchants, starter rewards and ground loot honor bought slots and reject further overflow',()=>{
 const h=createCharacter({inventory:bag(60),gold:1_000_000,bagExtraRows:1});
 const vendor=NPCS.find(n=>n.region===h.region&&merchantSellsPotions(n));
 assert.equal(buyRefinementScroll(h,vendor,'armorRefinementScroll',101).ok,true);
 assert.equal(h.inventory.length,62);
 assert.equal(claimStarterGift(h,0,ok).ok,true);
 assert.equal(h.inventory.length,67);
 const dropped=createGroundDrops(h,{id:'one',key:'forest:one',x:h.x,y:h.y},[gear(),gear(),gear(),gear()],Date.now());
 assert.equal(dropped.ok,true);
 for(const id of dropped.ids.slice(0,3))assert.equal(pickupGroundDrop(h,id,{allowPartial:true}).ok,true);
 assert.equal(h.inventory.length,70);
 assert.equal(pickupGroundDrop(h,dropped.ids[3]).reason,'full');
});
test('real catacomb packs and floor bosses use one evenly split 8% scroll roll, outside stays at 2%',()=>{
 const roll=(m,chance,type)=>rollRefinementScrollDrop(m,42,(_,__,salt)=>salt.endsWith('kind')?type:chance);
 const ordinary={key:'forest:mob',kind:{}};
 assert.equal(roll(ordinary,.02,0).length,0);
 assert.equal(roll(ordinary,.01999,0)[0].id,'weaponRefinementScroll');
 for(const {id} of CATACOMBS){
  const world=createCatacombContent(id,5);
  for(const kind of [world.bosses[0],world.camps[0].spawns[0]]){
   const monster={key:kind.id,kind};
   assert.equal(roll(monster,.08,0).length,0);
   assert.equal(roll(monster,.07999,.499)[0].id,'weaponRefinementScroll');
   assert.equal(roll(monster,.07999,.5)[0].id,'armorRefinementScroll');
  }
 }
});
