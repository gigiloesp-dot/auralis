import test from 'node:test';
import assert from 'node:assert/strict';
import {NPCS} from '../js/npc/npcData.js';
import {npcDisplayName,isTeleportService,TELEPORT_SERVICE_NAMES} from '../js/npc/npcNames.js';
import {npcShopCategory} from '../js/npc/shopCategories.js';
import {SETTLEMENT_GEAR_SHOPS} from '../js/npc/settlementShops.js';
import {TOWNS} from '../js/world/towns.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {worldWalkable,regionRoads,distanceToSegment} from '../js/world/chunkGeometry.js';
import {npcPatrolLocked} from '../js/world/settlementNpcPatrols.js';
import {returnScrollId} from '../js/equipment/returnScrollItems.js';
import {itemDefinition} from '../js/equipment/items.js';
import {buyPotion,buyEquipment,buyReturnScroll,merchantStock,merchantSellsPotions,merchantReturnScroll} from '../js/systems/trading.js';

const labels={
 consumables:{ru:'Расходники',en:'Consumables',es:'Consumibles'},
 weapon:{ru:'Магазин оружия',en:'Weapon Shop',es:'Tienda de armas'},
 armor:{ru:'Магазин доспехов',en:'Armor Shop',es:'Tienda de armaduras'},
};

test('eight towns have one of each localized shop with non-overlapping products; teleport never trades',()=>{
 for(const town of Object.values(TOWNS)){
  const residents=NPCS.filter(n=>n.townId===town.id),shops=residents.filter(npcShopCategory),hero={classId:'archer',level:56,gold:10000,region:town.region};
  assert.deepEqual(shops.map(npcShopCategory).sort(),['armor','consumables','weapon'],town.id);
  for(const shop of shops){
   const category=npcShopCategory(shop),consumables=category==='consumables';
   for(const language of ['ru','en','es'])assert.equal(npcDisplayName(shop,language),labels[category][language],shop.id);
   assert.equal(merchantSellsPotions(shop),consumables);
   assert.deepEqual(merchantReturnScroll(shop),consumables?{id:returnScrollId(town.id),rarity:'common',price:70}:null,shop.id);
   const stock=merchantStock(hero,shop);
   if(consumables){assert.deepEqual(stock,[]);continue;}
   assert.ok(stock.length>0,shop.id);
   assert.ok(stock.every(item=>(itemDefinition(item).slot==='weapon')===(category==='weapon')),shop.id);
   assert.deepEqual(buyReturnScroll(hero,shop),{ok:false,reason:'invalid'});
   assert.deepEqual(buyPotion(hero,'hp',shop),{ok:false,reason:'invalid'});
  }
  for(const teleporter of residents.filter(isTeleportService)){
   for(const language of ['ru','en','es'])assert.equal(npcDisplayName(teleporter,language),TELEPORT_SERVICE_NAMES[language]);
   const stale={...teleporter,roles:[...teleporter.roles,'merchant'],shopCategories:['consumables']};
   assert.equal(npcShopCategory(teleporter),null);
   assert.equal(npcShopCategory(stale),null);
   assert.deepEqual(merchantStock(hero,stale),[]);
   assert.equal(merchantReturnScroll(stale),null);
   assert.equal(merchantSellsPotions(stale),false);
  }
 }
});

test('Oakwatch legacy consumables and equipment privileges stay at the right vendor without low-level gold',()=>{
 const npc=id=>NPCS.find(n=>n.id===id),hero={classId:'archer',level:25,gold:10000000,region:'forest',inventory:[]};
 const ron=npc('ronan'),smith=npc('oakwatch-weaponsmith'),armor=npc('forest-armorsmith');
 const previousTier={...ron,shopCategories:['weapon']};
 const previousWeapons=merchantStock(hero,previousTier);
 assert.deepEqual(merchantStock(hero,smith),previousWeapons);
 assert.deepEqual(merchantStock(hero,ron),[]);
 assert.deepEqual(merchantStock(hero,armor).filter(i=>i.rarity==='legendary'),[]);
 assert.ok(previousWeapons.every(i=>i.rarity!=='legendary'),'level-25 merchant must not carry gold after the level 30 gate');
 const bow=previousWeapons.find(i=>i.rarity==='common');
 assert.equal(bow.minLevel,18);
 assert.ok(bow);
 assert.deepEqual(buyEquipment(hero,ron,bow.offerId),{ok:false,reason:'invalid'});
 assert.deepEqual(buyEquipment(hero,armor,bow.offerId),{ok:false,reason:'invalid'});
 assert.deepEqual(buyEquipment(hero,smith,bow.offerId),{ok:true,price:bow.price});
 assert.equal(merchantStock({...hero,level:17},smith).some(i=>i.rarity==='legendary'),false);
});

test('seven necessary shops reuse painted appearances and stand in safe reachable plots, never on a road',()=>{
 assert.equal(SETTLEMENT_GEAR_SHOPS.length,7);
 for(const shop of SETTLEMENT_GEAR_SHOPS){
  const c=getRegionContent(shop.region);
  assert.ok(NPCS.some(n=>n.id===shop.appearanceId),shop.id);
  assert.equal(npcPatrolLocked(shop),true);
  assert.ok(worldWalkable(c,shop.x,shop.y,24),shop.id);
  assert.ok(regionRoads(c).every(r=>distanceToSegment(shop,r.from,r.to)>r.width/2),shop.id);
  for(const [dx,dy] of [[48,0],[-48,0],[0,48],[0,-48]])assert.ok(worldWalkable(c,shop.x+dx,shop.y+dy,18),shop.id);
 }
});
