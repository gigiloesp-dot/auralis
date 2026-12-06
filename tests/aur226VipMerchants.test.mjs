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
import {merchantSellsPotions,merchantReturnScroll,merchantStock,buyEquipment,buyPotion} from '../js/systems/trading.js';
import {questsForNpc} from '../js/quests/quests.js';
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
test('VIP placeholder cannot transact or offer quests',()=>{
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
