import {REFINEMENT_SCROLL_ITEMS,refinementRank} from '../equipment/refinement.js';
import {isVipMerchant,VIP_MERCHANTS} from '../npc/settlementVipMerchants.js';
import {npcShopCategory} from '../npc/shopCategories.js';
import {RETURN_SCROLL_PRICE,returnScrollId} from '../equipment/returnScrollItems.js';
import {WIND_POTION_ID,WIND_POTION_PRICE} from '../equipment/windPotionItem.js';
import {TOWNS} from '../world/towns.js';
import {equipmentRarity,itemDefinition,itemCount,ITEM_DEFS,normalizeEquipmentItem,addItem} from '../equipment/items.js';
import {EQUIPMENT_SLOTS} from '../equipment/armor.js';
import {allowedGearRarities, LEGENDARY_ITEM_MIN_LEVEL} from '../equipment/rarity.js';
import {BAG_MAX_CAPACITY} from '../equipment/bagExpansion.js';
import {STACK_LIMIT} from '../equipment/stacking.js';
import {GAME_CONFIG} from '../config/gameConfig.js';
export const POTION_PRICE=10;
export const POTION_LIMIT=99;
export const CONSUMABLE_ORDER_LIMIT=BAG_MAX_CAPACITY*STACK_LIMIT;
const validQuantity=quantity=>Number.isSafeInteger(quantity)&&quantity>0&&quantity<=CONSUMABLE_ORDER_LIMIT;
export const merchantSellsPotions=npc=>npcShopCategory(npc)==='consumables';
const funds=hero=>Number.isSafeInteger(hero.gold)&&hero.gold>=0?hero.gold:0;
export function buyPotion(hero,resource,npc,amount=1){
 if(!hero||!validQuantity(amount)||npc!==undefined&&!merchantSellsPotions(npc)||!['hp','mp'].includes(resource))return {ok:false,reason:'invalid'};
 const quantity=Number.isSafeInteger(hero.potions?.[resource])?Math.max(0,hero.potions[resource]):0;
 if(quantity+amount>POTION_LIMIT)return {ok:false,reason:'limit'};
 const price=POTION_PRICE*amount;
 if(funds(hero)<price)return {ok:false,reason:'funds'};
 hero.gold=funds(hero)-price;hero.potions??={hp:0,mp:0};hero.potions[resource]=quantity+amount;
 return {ok:true};
}
export function merchantReturnScroll(npc){
 const town=Object.hasOwn(TOWNS,npc?.townId)?TOWNS[npc.townId]:null;
 if(!town||npc.region!==town.region||!merchantSellsPotions(npc))return null;
 return {id:returnScrollId(town.id),rarity:'common',price:RETURN_SCROLL_PRICE};
}
function buyConsumableStack(hero,offer,amount){
 if(!validQuantity(amount))return {ok:false,reason:'invalid'};
 const price=offer.price*amount;
 if(!Number.isSafeInteger(price)||funds(hero)<price)return {ok:false,reason:'funds'};
 // addItem handles one stack-sized batch; simulate every batch on one clone
 // before changing either the hero inventory or gold.
 const preview={bagExtraRows:hero.bagExtraRows,inventory:(hero.inventory||[]).map(item=>({...item}))};
 for(let pending=amount;pending>0;pending-=STACK_LIMIT){
  if(!addItem(preview,{id:offer.id,rarity:offer.rarity,quantity:Math.min(pending,STACK_LIMIT)}))return {ok:false,reason:'full'};
 }
 hero.inventory=preview.inventory;hero.gold=funds(hero)-price;
 return {ok:true,id:offer.id,quantity:amount,price};
}
export function buyReturnScroll(hero,npc,amount=1){
 const offer=merchantReturnScroll(npc);
 if(!offer||!hero||hero.region!==npc.region)return {ok:false,reason:'invalid'};
 const {quantity,...result}=buyConsumableStack(hero,offer,amount);
 return result;
}
const WIND_POTION_OFFER=Object.freeze({id:WIND_POTION_ID,rarity:'common',price:WIND_POTION_PRICE});
export const merchantWindPotion=npc=>merchantSellsPotions(npc)?WIND_POTION_OFFER:null;
export function buyWindPotion(hero,npc,amount=1){
 const offer=merchantWindPotion(npc);
 if(!offer||!hero||hero.region!==npc.region||!(hero.hp>0))return {ok:false,reason:'invalid'};
 return buyConsumableStack(hero,offer,amount);
}
const refinementScrollOffers=Object.freeze(Object.entries(REFINEMENT_SCROLL_ITEMS).map(([id,def])=>
 Object.freeze({id,price:def.price,rarity:'common',quantity:1})
));
const NO_REFINEMENT_STOCK=Object.freeze([]);
export function merchantRefinementScrolls(npc){
 return merchantSellsPotions(npc)?refinementScrollOffers:NO_REFINEMENT_STOCK;
}
export function buyRefinementScroll(hero,npc,id,amount=1){
 if(!hero||hero.region!==npc?.region||!(hero.hp>0))return {ok:false,reason:'invalid'};
 const offer=merchantRefinementScrolls(npc).find(o=>o.id===id);
 return offer?buyConsumableStack(hero,offer,amount):{ok:false,reason:'invalid'};
}
const vipOffers=Object.freeze([
 ['weaponRefinementWard',80000,600000],
 ['armorRefinementWard',50000,300000],
 ['refinementLuckyStone',300000,2500000]
].flatMap(([id,unit,pack])=>[[1,unit],[10,pack]].map(([quantity,price])=>Object.freeze({id,quantity,price,rarity:'common',offerId:id+':'+quantity}))));
const EMPTY_VIP_STOCK=Object.freeze([]);
export function vipShopStock(npc){
 return isVipMerchant(npc)&&VIP_MERCHANTS.some(shop=>shop.id===npc.id&&shop.region===npc.region&&shop.townId===npc.townId)?vipOffers:EMPTY_VIP_STOCK;
}
export function buyVipItem(hero,npc,offerId){
 if(!hero||hero.region!==npc?.region||!(hero.hp>0))return {ok:false,reason:'invalid'};
 const offer=vipShopStock(npc).find(o=>o.offerId===offerId);
 if(!offer)return {ok:false,reason:'invalid'};
 if(funds(hero)<offer.price)return {ok:false,reason:'funds'};
 // A failed ten-pack must not partially top off another stack.
 const preview={bagExtraRows:hero.bagExtraRows,inventory:(hero.inventory||[]).map(item=>({...item}))};
 if(!addItem(preview,{id:offer.id,rarity:offer.rarity,quantity:offer.quantity}))return {ok:false,reason:'full'};
 hero.inventory=preview.inventory;hero.gold=funds(hero)-offer.price;
 return {ok:true,id:offer.id,quantity:offer.quantity,price:offer.price};
}
export function materialPrice(item){
 const definition=itemDefinition(item);if(!definition||definition.slot)return 0;
 if(Number.isSafeInteger(definition.saleValue)&&definition.saleValue>=0)return definition.saleValue;
 return {common:1,uncommon:2,rare:4,epic:8,legendary:16}[item.rarity||'common']||1;
}
export function sellMaterial(hero,index,quantity=1){
 if(!Number.isInteger(index)||!Number.isInteger(quantity)||quantity<1)return {ok:false,reason:'invalid'};
 const item=hero.inventory?.[index],price=materialPrice(item);
 if(!price||quantity>itemCount(item)||!Number.isSafeInteger(funds(hero)+price*quantity))return {ok:false,reason:'invalid'};
 const remaining=itemCount(item)-quantity;
 if(remaining)item.quantity=remaining;else hero.inventory.splice(index,1);
 hero.gold=funds(hero)+price*quantity;return {ok:true,gold:price*quantity};
}

// Purple now occupies the old top regular shop tier; keep its established
// 4× price rather than quietly raising price/resale to old epic 9×.
const rarityValue={common:1,uncommon:2,epic:4,legendary:25};
export function equipmentPrice(item){
 const definition=itemDefinition(item);if(!definition?.slot)return 0;
 return Math.round((25+definition.level*definition.level*12+(definition.attack||0)*8+(definition.defense||0)*10)*(rarityValue[equipmentRarity(item)]||1));
}
function buildGearTier(hero,category,{minLevel,maxLevel,legendary}){
 const cap=Math.min(GAME_CONFIG.maxLevel,maxLevel||GAME_CONFIG.maxLevel,Math.max(minLevel||1,(hero.level||1)+3));
 const stock=[],levelRequired=minLevel||1;
 const offer=(id,rarity)=>({...normalizeEquipmentItem({id,rarity}),offerId:id+':'+rarity,price:equipmentPrice({id,rarity}),minLevel:levelRequired});
 for(const slot of EQUIPMENT_SLOTS){
  if(category!==(slot==='weapon'?'weapon':'armor'))continue;
  const options=Object.entries(ITEM_DEFS).filter(([,d])=>d.slot===slot&&d.level<=cap&&(!d.allowedClasses||d.allowedClasses.includes(hero.classId))).sort((a,b)=>b[1].level-a[1].level);
  if(options.length)for(const rarity of allowedGearRarities(options[0][1]).filter(r=>r!=='legendary'))stock.push(offer(options[0][0],rarity));
 }
 if(category==='weapon'&&legendary&&(hero.level||1)>=levelRequired){
  const option=Object.entries(ITEM_DEFS).filter(([,d])=>d.slot==='weapon'&&d.level>=LEGENDARY_ITEM_MIN_LEVEL&&d.level<=Math.min(GAME_CONFIG.maxLevel,maxLevel||GAME_CONFIG.maxLevel)&&d.allowedClasses?.includes(hero.classId)).sort((a,b)=>b[1].level-a[1].level)[0];
  if(option)stock.push(offer(option[0],'legendary'));
 }
 return stock;
}
export function merchantStock(hero,npc){
 const category=npcShopCategory(npc);
 if(category!=='weapon'&&category!=='armor')return [];
 const tiers=[{minLevel:npc.minLevel,maxLevel:npc.maxLevel,legendary:(npc.roles||[npc.role]).includes('specialMerchant')},...(npc.additionalGearTiers||[])];
 const offers=new Map();
 for(const tier of tiers)for(const offer of buildGearTier(hero,category,tier)){
  const existing=offers.get(offer.offerId);
  if(!existing||offer.minLevel<existing.minLevel)offers.set(offer.offerId,offer);
 }
 return [...offers.values()];
}
export function buyEquipment(hero,npc,offerId){
 const offer=merchantStock(hero,npc).find(item=>item.offerId===offerId);
 if(!offer)return {ok:false,reason:'invalid'};
 if((hero.level||1)<offer.minLevel)return {ok:false,reason:'level'};
 if(funds(hero)<offer.price)return {ok:false,reason:'funds'};
 const preview={bagExtraRows:hero.bagExtraRows,inventory:(hero.inventory||[]).map(item=>({...item}))};
 if(!addItem(preview,{id:offer.id,rarity:offer.rarity,...(offer.affix?{affix:offer.affix}:{})}))return {ok:false,reason:'full'};
 hero.inventory=preview.inventory;hero.gold=funds(hero)-offer.price;return {ok:true,price:offer.price};
}
export function sellItem(hero,index,quantity=1,{expectedItem,confirmedRank}={}){
 const item=hero.inventory?.[index],definition=itemDefinition(item);
 if(expectedItem!==undefined&&item!==expectedItem)return {ok:false,reason:'stale'};
 if(!definition)return {ok:false,reason:'invalid'};
 if(!definition.slot)return sellMaterial(hero,index,quantity);
 const rank=refinementRank(item);
 if(rank>0&&(expectedItem!==item||confirmedRank===undefined))return {ok:false,reason:'confirmation'};
 if(confirmedRank!==undefined&&confirmedRank!==rank)return {ok:false,reason:'stale'};
 if(!Number.isInteger(index)||quantity!==1)return {ok:false,reason:'invalid'};
 const gold=Math.max(1,Math.floor(equipmentPrice(item)*.25));
 if(!Number.isSafeInteger(funds(hero)+gold))return {ok:false,reason:'invalid'};
 hero.inventory.splice(index,1);hero.gold=funds(hero)+gold;return {ok:true,gold};
}
// UI trades are committed to browser storage before success is announced.
// Pure pricing/buy/sell operations remain reusable without a persistence backend.
export function commitTrade(hero,operation,persist){
 const before={gold:hero.gold,potions:hero.potions?{...hero.potions}:undefined,inventory:hero.inventory?.map(item=>({...item}))};
 let result;
 try{result=operation();if(!result?.ok)return result||{ok:false,reason:'invalid'};if(persist()!==false)return result;}catch{}
 hero.gold=before.gold;if(before.potions===undefined)delete hero.potions;else hero.potions=before.potions;
 if(before.inventory===undefined)delete hero.inventory;else hero.inventory=before.inventory;
 return {ok:false,reason:'storage'};
}
