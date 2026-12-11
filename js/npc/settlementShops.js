import {TOWNS} from '../world/towns.js';

const tier=(minLevel,maxLevel,legendary=false)=>Object.freeze({minLevel,maxLevel,legendary});
export const LEGACY_STOCK_TIERS=Object.freeze({
 starterMira:tier(1,5),starterTera:tier(1,8),riverSella:tier(8,18),
 oakRonan:tier(18,25,true),northFreya:tier(22,29),highpassTorvin:tier(29,38,true),
 ancientAster:tier(35,39),sanctumOrion:tier(39,42,true),
});
const t=LEGACY_STOCK_TIERS;
const shop=(id,townId,x,y,category,appearanceId,primary,...additional)=>{
 const {region}=TOWNS[townId],{minLevel,maxLevel,legendary}=primary;
 // These posts avoid roads, world obstacles, teleport receivers and resident
 // patrols, and keep the original NPCs/quest associations where they were.
 return Object.freeze({id,townId,region,x,y,appearanceId,level:minLevel,minLevel,maxLevel,
  fixedSettlementShop:true,role:legendary?'specialMerchant':'merchant',
  roles:Object.freeze([legendary?'specialMerchant':'merchant']),shopCategories:Object.freeze([category]),
  additionalGearTiers:Object.freeze(additional),
 });
};
export const SETTLEMENT_GEAR_SHOPS=Object.freeze([
 shop('forest-village-armorsmith','forestVillage',1046,1084,'armor','borin',t.starterTera,t.starterMira),
 shop('riverhaven-armorsmith','riverhaven',5234,5104,'armor','tovis',t.riverSella),
 shop('oakwatch-weaponsmith','oakwatch',9724,9444,'weapon','bram',t.oakRonan),
 shop('frostford-weaponsmith','frostford',1532,1752,'weapon','ida',t.northFreya),
 shop('frostford-armorsmith','frostford',1460,1848,'armor','gunnar',t.northFreya),
 shop('dawncamp-weaponsmith','dawncamp',1560,1848,'weapon','aster',t.ancientAster),
 shop('dawncamp-armorsmith','dawncamp',1552,1712,'armor','sera',t.ancientAster),
]);
