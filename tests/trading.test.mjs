import test from 'node:test';
import assert from 'node:assert/strict';
import {buyPotion,sellMaterial,materialPrice,sellItem} from '../js/systems/trading.js';
test('buy potion spends actual gold and increments only chosen potion',()=>{
 const h={gold:20,potions:{hp:0,mp:3}};assert.equal(buyPotion(h,'hp').ok,true);assert.deepEqual(h,{gold:10,potions:{hp:1,mp:3}});
 assert.equal(buyPotion(h,'mp').ok,true);assert.equal(h.gold,0);assert.equal(buyPotion(h,'hp').reason,'funds');assert.equal(h.potions.hp,1);
});
test('merchant rejects invalid currency, invalid resource and capped potion stack',()=>{
 const h={gold:100,potions:{hp:99,mp:0}};assert.equal(buyPotion(h,'hp').reason,'limit');assert.equal(h.gold,100);assert.equal(buyPotion(h,'xp').reason,'invalid');h.gold=Infinity;assert.equal(buyPotion(h,'mp').ok,false);
});
test('selling actual material quantities earns rarity value and removes depleted stack',()=>{
 const h={gold:0,inventory:[{id:'wolfFang',rarity:'rare',quantity:3},{id:'ironSword'}]};assert.equal(materialPrice(h.inventory[0]),4);
 assert.deepEqual(sellMaterial(h,0,2),{ok:true,gold:8});assert.equal(h.gold,8);assert.equal(h.inventory[0].quantity,1);assert.equal(sellMaterial(h,0,1).ok,true);assert.equal(h.inventory.length,1);assert.equal(h.gold,12);
 assert.equal(sellMaterial(h,0,1).ok,false);assert.equal(h.gold,12);
});
test('invalid sale never mutates inventory or gold',()=>{
 const h={gold:3,inventory:[{id:'wolfPelt',quantity:2}]},before=JSON.stringify(h);
 for(const [index,quantity] of [[0,3],[0,-1],[0,.5],[-1,1],[9,1]])assert.equal(sellMaterial(h,index,quantity).ok,false);assert.equal(JSON.stringify(h),before);
});

test('normal equipment merchants sell up to purple but never gold, and purchases are transactional',async()=>{
 const {merchantStock,buyEquipment}=await import('../js/systems/trading.js');
 const h={classId:'warrior',level:15,gold:999999,inventory:[]},npc={role:'merchant',shopCategories:['weapon'],minLevel:1,maxLevel:18};
 const stock=merchantStock(h,npc);assert.ok(stock.length>0);assert.ok(stock.every(item=>['common','uncommon','epic'].includes(item.rarity)));
 const offer=stock[0],before=h.gold;assert.equal(buyEquipment(h,npc,offer.offerId).ok,true);assert.equal(h.gold,before-offer.price);assert.deepEqual(h.inventory[0],{id:offer.id,rarity:offer.rarity,quantity:1});
 h.inventory=Array.from({length:60},()=>({id:'rustySword'}));const snapshot=JSON.stringify(h);assert.equal(buyEquipment(h,npc,offer.offerId).reason,'full');assert.equal(JSON.stringify(h),snapshot);
 assert.equal(buyEquipment(h,npc,'forged:legendary').reason,'invalid');assert.equal(JSON.stringify(h),snapshot);
});
test('special merchant has explicit high-cost legendary stock and equipment sale removes only owned item',async()=>{
 const {merchantStock,buyEquipment,sellItem,equipmentPrice}=await import('../js/systems/trading.js');
 const hero={classId:'mage',level:42,gold:9999999,inventory:[]},npc={role:'specialMerchant',shopCategories:['weapon'],minLevel:35,maxLevel:42};
 const offer=merchantStock(hero,npc).find(item=>item.rarity==='legendary');assert.ok(offer);assert.equal(buyEquipment(hero,npc,offer.offerId).ok,true);const price=equipmentPrice(hero.inventory[0]);const oldGold=hero.gold;assert.equal(sellItem(hero,0,1).ok,true);assert.equal(hero.inventory.length,0);assert.equal(hero.gold,oldGold+Math.floor(price*.25));assert.equal(sellItem(hero,0,1).ok,false);
});
test('failed trade persistence rolls back gold, potions and inventory before any success message',async()=>{
 const {commitTrade,buyEquipment}=await import('../js/systems/trading.js');
 const h={gold:2000,classId:'warrior',level:1,potions:{hp:3,mp:3},inventory:[{id:'wolfFang',rarity:'common',quantity:4}]},snapshot=JSON.stringify(h);
 assert.equal(commitTrade(h,()=>buyPotion(h,'hp'),()=>false).reason,'storage');assert.equal(JSON.stringify(h),snapshot);
 assert.equal(commitTrade(h,()=>sellMaterial(h,0,4),()=>{throw Error('quota');}).reason,'storage');assert.equal(JSON.stringify(h),snapshot);
 assert.equal(commitTrade(h,()=>buyEquipment(h,{role:'merchant',shopCategories:['weapon'],minLevel:1,maxLevel:1},'weapon_warrior_0:common'),()=>false).reason,'storage');assert.equal(JSON.stringify(h),snapshot);
 assert.equal(commitTrade(h,()=>buyPotion(h,'mp'),()=>true).ok,true);assert.equal(h.potions.mp,4);assert.equal(h.gold,1990);
});

test('quest plants with explicit zero sale value stay owned and cannot be sold for fallback gold',async()=>{
 const {QUEST_MATERIALS}=await import('../js/equipment/questMaterials.js');
 for(const id of Object.keys(QUEST_MATERIALS)){
  const hero={gold:7,inventory:[{id,quantity:3,rarity:'common'}]},before=structuredClone(hero);
  assert.equal(materialPrice(hero.inventory[0]),0);
  assert.equal(sellMaterial(hero,0,1).ok,false);
  assert.deepEqual(hero,before);
 }
 assert.equal(materialPrice({id:'wolfFang',rarity:'common'}),1);
});

test('AUR-071: live merchants across all four maps retain the normal rarity cap and special stock',async()=>{
 const {merchantStock}=await import('../js/systems/trading.js');
 const {getRegionContent}=await import('../js/world/regionContent.js');
 let normal=0,special=0;
 for(const region of ['forest','north','ancient','desert']){
  for(const npc of getRegionContent(region).npcs){
   const roles=npc.roles||[npc.role];
   for(const level of [1,15,42,56])for(const classId of ['warrior','archer','mage','paladin','assassin','cannoneer']){
    const stock=merchantStock({level,classId},npc);
    if(stock.some(i=>i.rarity==='legendary')){special++;assert.equal(npc.shopCategories?.[0],'weapon');}
    if(roles.includes('merchant')&&!roles.includes('specialMerchant')&&!npc.additionalGearTiers?.some(t=>t.legendary)&&stock.length){normal++;assert.ok(stock.every(i=>['common','uncommon','epic'].includes(i.rarity)),npc.id);}
   }
  }
 }
 assert.ok(normal>0&&special>0);
});

test('AUR-072: quoted, charged and resale prices agree at representative levels on all four maps',async()=>{
 const {merchantStock,buyEquipment,sellItem,equipmentPrice}=await import('../js/systems/trading.js');
 const {getRegionContent}=await import('../js/world/regionContent.js');
 const cases=[['forest',[1,13,25]],['north',[22,30,38]],['ancient',[35,39,42]],['desert',[42,49,56]]];
 const classes=['warrior','archer','mage','paladin','assassin','cannoneer'];
 const transactions={};
 for(const [region,levels]of cases){
  transactions[region]=0;
  const npcs=getRegionContent(region).npcs;
  for(const npc of npcs)for(const level of levels)for(const classId of classes){
   for(const offer of merchantStock({level,classId},npc)){
    assert.equal(offer.price,equipmentPrice(offer));
    assert.ok(Number.isSafeInteger(offer.price)&&offer.price>0);
    if(level<offer.minLevel)continue;
    const player={level,classId,gold:offer.price,inventory:[]};
    assert.deepEqual(buyEquipment(player,npc,offer.offerId),{ok:true,price:offer.price});
    assert.equal(player.gold,0);
    assert.deepEqual(player.inventory.map(i=>[i.id,i.rarity]),[[offer.id,offer.rarity]]);
    const payout=Math.floor(offer.price/4);
    assert.deepEqual(sellItem(player,0),{ok:true,gold:payout});
    assert.equal(player.gold,payout);
    assert.deepEqual(player.inventory,[]);
    transactions[region]++;
   }
  }
 }
 assert.equal(Object.keys(transactions).length,4);
 for(const [region,count] of Object.entries(transactions))assert.ok(count>100,region+' should exercise real stock');
});

test('AUR-150: Dalia sells potions, never equipment (even with special rarity privileges)',async()=>{
 const {merchantStock,buyEquipment,merchantSellsPotions}=await import('../js/systems/trading.js');
 const {NPCS}=await import('../js/npc/npcData.js');
 const npc=NPCS.find(n=>n.id==='desert-apothecary');
 assert.deepEqual(npc.shopCategories,['consumables']);
 assert.equal(merchantSellsPotions(npc),true);
 assert.equal(merchantSellsPotions(NPCS.find(n=>n.id==='desert-weaponsmith')),false);
 for(const classId of ['warrior','archer','mage','paladin','assassin','cannoneer']){
  const hero={classId,level:56,gold:100000000,inventory:[]};
  const special={...npc,roles:['specialMerchant']};
  const weapon=merchantStock(hero,{...special,shopCategories:['weapon']}).find(i=>i.rarity==='legendary');
  assert.ok(weapon,classId);
  for(const shop of [npc,special]){
   assert.deepEqual(merchantStock(hero,shop),[]);
   assert.deepEqual(buyEquipment(hero,shop,weapon.offerId),{ok:false,reason:'invalid'});
   assert.equal(hero.gold,100000000);
   assert.deepEqual(hero.inventory,[]);
  }
 }
});

test('refined sales require the exact validated item and rank; stale requests cannot sell replacements',()=>{
 const first={id:'ironSword',refinement:7},same={...first};
 const h={gold:120,inventory:[first]};
 assert.equal(sellItem(h,0).reason,'confirmation');
 assert.equal(sellItem(h,0,1,{expectedItem:same,confirmedRank:7}).reason,'stale');
 assert.equal(sellItem(h,0,1,{expectedItem:first,confirmedRank:6}).reason,'stale');
 assert.deepEqual(h,{gold:120,inventory:[first]});
 assert.equal(sellItem(h,0,1,{expectedItem:first,confirmedRank:7}).ok,true);
 assert.deepEqual(h.inventory,[]);
});
