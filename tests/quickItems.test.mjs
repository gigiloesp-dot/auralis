import test from 'node:test';
import assert from 'node:assert/strict';
import {createCharacter} from '../js/characters/Character.js';

import {itemDefinition} from '../js/equipment/items.js';
import {itemIcon} from '../js/ui/itemIcons.js';
import {WIND_POTION_ICON,WIND_POTION_PRICE} from '../js/equipment/windPotionItem.js';
import {WIND_POTION_ID,WIND_POTION_MS,windPotionRemaining,windRunFactor,normalizeQuickItemSlots,quickItemCount,commitWindPotion,commitQuickRecovery,commitQuickItemAssignment} from '../js/systems/quickItems.js';
import {merchantWindPotion,buyWindPotion,commitTrade} from '../js/systems/trading.js';
import {NPCS} from '../js/npc/npcData.js';
import {npcShopCategory} from '../js/npc/shopCategories.js';
import {Save} from '../js/systems/save.js';
import {temporaryEffects} from '../js/ui/temporaryEffects.js';
const now=1_798_000_000_000;
const scrollId='returnScroll-riverhaven';
const wind={id:WIND_POTION_ID,quantity:3,rarity:'common'};
const sample=()=>createCharacter({classId:'warrior',inventory:[{id:scrollId,quantity:2},wind],potions:{hp:3,mp:1},gold:2500});
const ok=()=>true,bad=()=>false;

test('assigning either of two stable quick IDs spends nothing; sorting/replacing inventories preserves bindings',()=>{
 const h=sample(),prior=h.inventory.slice();
 assert.deepEqual(normalizeQuickItemSlots(h),[null,null]);
 assert.equal(commitQuickItemAssignment(h,0,scrollId,ok).ok,true);
 assert.equal(commitQuickItemAssignment(h,1,WIND_POTION_ID,ok).ok,true);
 assert.deepEqual(h.inventory,prior);
 h.inventory.reverse();
 assert.deepEqual(normalizeQuickItemSlots(h),[scrollId,WIND_POTION_ID]);
 assert.equal(quickItemCount(h,scrollId),2);
 assert.equal(commitQuickItemAssignment(h,1,'potion:mp',bad).reason,'save');
 assert.deepEqual(h.quickItemSlots,[scrollId,WIND_POTION_ID]);
 assert.equal(commitQuickItemAssignment(h,2,'potion:mp',ok).reason,'invalid');
 assert.equal(commitQuickItemAssignment(h,1,'rustySword',ok).reason,'invalid');
 assert.equal(commitQuickItemAssignment(h,1,'returnScroll-not-a-real-town',ok).reason,'invalid');
 assert.equal(commitQuickItemAssignment(h,1,null,ok).ok,true);
 assert.deepEqual(h.quickItemSlots,[scrollId,null]);
});

test('one Wind Potion lasts exactly 60s and boosts only the run threshold on all six classes',()=>{
 for(const classId of ['archer','assassin','warrior','paladin','mage','cannoneer']){
  const h={...sample(),classId};
  assert.equal(commitWindPotion(h,ok,now).ok,true);
  assert.equal(quickItemCount(h,WIND_POTION_ID),2);
  assert.equal(windPotionRemaining(h,now),WIND_POTION_MS);
  for(const n of [0,.08,.28,.5])assert.equal(windRunFactor(h,n,now),1);
  for(const n of [.501,.72,1])assert.equal(windRunFactor(h,n,now),1.4);
  assert.equal(windRunFactor(h,1,now+WIND_POTION_MS-1),1.4);
  assert.equal(windRunFactor(h,1,now+WIND_POTION_MS),1);
  assert.equal(commitWindPotion(h,ok,now+1).reason,'active');
  assert.equal(quickItemCount(h,WIND_POTION_ID),2);
  assert.equal(commitWindPotion(h,ok,now+WIND_POTION_MS).ok,true);
  h.hp=0;
  assert.equal(windRunFactor(h,1,now+WIND_POTION_MS),1);
  assert.equal(commitWindPotion(h,ok,now+WIND_POTION_MS).reason,'dead');
 }
});

test('purchase, use and quick recovery participate in the existing save transactions and HP/MP share a cooldown',()=>{
 const h=sample(),shop=NPCS.find(n=>n.region===h.region&&npcShopCategory(n)==='consumables'),other=NPCS.find(n=>n.region===h.region&&npcShopCategory(n)==='weapon');
 assert.equal(merchantWindPotion(shop).price,WIND_POTION_PRICE);
 assert.equal(merchantWindPotion(other),null);
 assert.equal(buyWindPotion(h,other).reason,'invalid');
 assert.equal(commitTrade(h,()=>buyWindPotion(h,shop,2),bad).reason,'storage');
 assert.equal(h.gold,2500);assert.equal(quickItemCount(h,WIND_POTION_ID),3);
 assert.equal(buyWindPotion(h,shop,2).ok,true);
 assert.equal(h.gold,2000);assert.equal(quickItemCount(h,WIND_POTION_ID),5);
 const before=h.inventory;
 assert.equal(commitWindPotion(h,bad,now).reason,'save');
 assert.equal(h.inventory,before);assert.equal(h.windPotionUntil,0);
 h.hp=1;h.mp=1;
 const state={};
 assert.equal(commitQuickRecovery(h,'hp',50,state,bad).reason,'save');
 assert.equal(h.hp,1);assert.equal(h.potions.hp,3);assert.equal(state.readyAt,undefined);
 assert.equal(commitQuickRecovery(h,'hp',50,state,ok).ok,true);
 assert.equal(h.potions.hp,2);
 assert.equal(commitQuickRecovery(h,'mp',100,state,ok).reason,'cooldown');
 assert.equal(h.potions.mp,1);
 assert.equal(commitQuickRecovery(h,'mp',3050,state,ok).ok,true);
 assert.equal(h.potions.mp,0);
});

test('save reload restores only legitimate, nonexpired buff/slot state and HUD uses wall remaining time',()=>{
 const ts=Date.now(),h=sample();
 assert.equal(commitQuickItemAssignment(h,0,scrollId,ok).ok,true);
 assert.equal(commitWindPotion(h,ok,ts-10_000).ok,true);
 const reloaded=createCharacter(Save.normalize(JSON.parse(JSON.stringify(h))));
 assert.equal(reloaded.windPotionUntil,h.windPotionUntil);
 assert.deepEqual(reloaded.quickItemSlots,[scrollId,null]);
 const view=temporaryEffects(reloaded,{},0,'ru',ts).find(e=>e.id===WIND_POTION_ID);
 assert.equal(view.remaining,50_000);assert.equal(view.time,'50');
 assert.equal(createCharacter({...h,windPotionUntil:ts+120_000,quickItemSlots:['rustySword','returnScroll-fake',scrollId]}).windPotionUntil,0);
 assert.deepEqual(createCharacter({}).quickItemSlots,[null,null]);
 h.hp=0;assert.equal(Save.normalize(h).windPotionUntil,0);
 assert.ok(itemIcon(wind,itemDefinition(wind)).includes(WIND_POTION_ICON));
});
