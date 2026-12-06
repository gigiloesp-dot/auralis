import test from 'node:test';
import assert from 'node:assert/strict';
import {NPCS,getRegionNpcs} from '../js/npc/npcData.js';
import {npcDisplayName} from '../js/npc/npcNames.js';
import {NPC_ART} from '../js/assets/npcArt.js';
import {CAPITAL_LOCATIONS} from '../js/world/capitalLocations.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {worldWalkable} from '../js/world/chunkGeometry.js';
import {npcLineClear,settlementNpcPatrols} from '../js/world/settlementNpcPatrols.js';
import {npcShopCategory} from '../js/npc/shopCategories.js';
import {isVipMerchant,VIP_MERCHANTS} from '../js/npc/settlementVipMerchants.js';
import {merchantSellsPotions,merchantReturnScroll,merchantStock,buyEquipment,buyPotion,vipShopStock,buyVipItem,commitTrade} from '../js/systems/trading.js';
import {questsForNpc} from '../js/quests/quests.js';
import {itemDefinition,itemCount,INVENTORY_CAPACITY} from '../js/equipment/items.js';
import {itemIcon} from '../js/ui/itemIcons.js';
import {createCharacter} from '../js/characters/Character.js';
test('exactly one fixed VIP merchant in each accessible capital and nowhere else',()=>{
 assert.equal(VIP_MERCHANTS.length,4);
 assert.equal(NPCS.filter(isVipMerchant).length,4);
 for(const [region,capital] of Object.entries(CAPITAL_LOCATIONS)){
  const content=getRegionContent(region),npcs=getRegionNpcs(region).filter(isVipMerchant);
  assert.equal(npcs.length,1);
  const [npc]=npcs; assert.equal(npc.townId,capital.townId);
  assert.deepEqual(content.npcs.filter(isVipMerchant),npcs);
  assert.ok(NPC_ART[npc.appearanceId]);
  assert.ok(Math.hypot(npc.x-capital.center.x,npc.y-capital.center.y)<360);
  assert.ok(npcLineClear(capital.center,npc,p=>worldWalkable(content,p.x,p.y,12)));
  assert.equal(settlementNpcPatrols(content).get(npc.id).kind,'stand');
  assert.deepEqual(['ru','en','es'].map(l=>npcDisplayName(npc,l)),['VIP-магазин','VIP Shop','Tienda VIP']);
 }
});
test('VIP shop does not transact as an ordinary merchant or offer quests',()=>{
 for(const npc of VIP_MERCHANTS){
  const hero=createCharacter({classId:'warrior',level:56,region:npc.region,gold:10000});
  const prior=structuredClone(hero);
  assert.equal(npcShopCategory(npc),null);
  assert.equal(merchantSellsPotions(npc),false);
  assert.equal(merchantReturnScroll(npc),null);
  assert.deepEqual(merchantStock(hero,npc),[]);
  assert.equal(buyEquipment(hero,npc,'rustySword:common').ok,false);
  assert.equal(buyPotion(hero,'hp',npc).ok,false);
  assert.deepEqual(questsForNpc(hero,npc.id),[]);
  assert.deepEqual(hero,prior);
 }
});

const expected=[
 ['weaponRefinementWard',1,80000],['weaponRefinementWard',10,600000],
 ['armorRefinementWard',1,50000],['armorRefinementWard',10,300000],
 ['refinementLuckyStone',1,300000],['refinementLuckyStone',10,2500000]
];
test('all cities sell exact unit and bundle prices, with an original icon per supply',()=>{
 for(const npc of VIP_MERCHANTS){
  const hero=createCharacter({classId:'warrior',level:56,region:npc.region,gold:10000000,inventory:[]});
  const stock=vipShopStock(npc);
  assert.deepEqual(stock.map(o=>[o.id,o.quantity,o.price]),expected);
  for(const offer of stock){
   const def=itemDefinition(offer);assert.ok(def?.vipRefinementSupply&&!def.slot);
   assert.ok(itemIcon(offer,def).includes(def.iconURL));
   const previous=hero.gold;
   assert.deepEqual(buyVipItem(hero,npc,offer.offerId),{ok:true,id:offer.id,quantity:offer.quantity,price:offer.price});
   assert.equal(hero.gold,previous-offer.price);
  }
  assert.deepEqual(hero.inventory.map(o=>[o.id,itemCount(o)]),expected.filter(e=>e[1]===1).map(e=>[e[0],11]));
 }
});
test('packs are all-or-nothing on a full bag, insufficient gold, invalid shop and failed save',()=>{
 const npc=VIP_MERCHANTS[0],other=NPCS.find(n=>n.region===npc.region&&!isVipMerchant(n));
 const hero=createCharacter({classId:'warrior',level:56,region:npc.region,gold:3000000,inventory:[]});
 hero.inventory=Array.from({length:INVENTORY_CAPACITY-1},()=>({id:'wolfFang',rarity:'common',quantity:100}));
 hero.inventory.push({id:'weaponRefinementWard',rarity:'common',quantity:96});
 let before=structuredClone(hero);
 assert.equal(buyVipItem(hero,npc,'weaponRefinementWard:10').reason,'full');
 assert.deepEqual(hero,before);
 assert.equal(buyVipItem(hero,other,'weaponRefinementWard:1').reason,'invalid');
 assert.equal(buyVipItem(hero,npc,'weaponRefinementWard:11').reason,'invalid');
 assert.equal(buyVipItem(hero,VIP_MERCHANTS[1],'weaponRefinementWard:1').reason,'invalid');
 assert.deepEqual(hero,before);
 hero.inventory=[];before=structuredClone(hero);
 assert.equal(commitTrade(hero,()=>buyVipItem(hero,npc,'weaponRefinementWard:10'),()=>false).reason,'storage');
 assert.deepEqual(hero,before);
 hero.gold=49999;before=structuredClone(hero);
 assert.equal(buyVipItem(hero,npc,'armorRefinementWard:1').reason,'funds');
 assert.deepEqual(hero,before);
});
