import {normalizeRefinement, REFINEMENT_SCROLL_ITEMS, refinementCategory, refinementRank, refinementStatMultiplier} from './refinement.js';
import {VIP_REFINEMENT_ITEMS} from './vipRefinementItems.js';
import {RETURN_SCROLL_ITEMS} from './returnScrollItems.js';
import {WIND_POTION_ID,WIND_POTION_ITEM} from './windPotionItem.js';
import {MONSTER_MATERIALS} from './monsterMaterials.js';
import {ENDGAME_MATERIALS} from './endgameMaterials.js';
import {QUEST_MATERIALS} from './questMaterials.js';
import {GALA_KEY_ITEMS} from './galaKeys.js';
import {GALA_JEWELRY_ITEMS} from './galaJewelry.js';
import {CRAFTING_MATERIALS} from './craftingMaterials.js';
import {localizedItemName} from '../i18n/entityNames.js';
import {ARMOR_TIERS,GENERATED_ITEMS} from './catalog.js';
import {insertStack,compactStacks,itemCount} from './stacking.js';
import {canEquip,EQUIPMENT_SLOTS} from './armor.js';
import {affixFor, gearPowerMultiplier, isJewelry, legendaryAffixStats, normalizedRarity, normalizeItemRarity, regularJewelryAffixStats} from './rarity.js';
import {inventoryCapacity} from './bagExpansion.js';
export {INVENTORY_CAPACITY} from './bagExpansion.js';
export const ITEM_DEFS=Object.freeze({...GENERATED_ITEMS,
 paladinStarterShield:{name:'Щит послушницы',names:{en:'Novice shield',es:'Escudo de novicia'},slot:'shield',defense:2,level:1,allowedClasses:['paladin']},
 rustySword:{name:'Ржавый меч',slot:'weapon',attack:7,level:1,allowedClasses:['warrior','paladin']},
 ironSword:{name:'Железный меч',slot:'weapon',attack:12,level:4,allowedClasses:['warrior','paladin']},
 leatherVest:{name:'Кожаный жилет',slot:'chest',defense:3,level:1},
 leatherBoots:{name:'Кожаные сапоги',slot:'boots',defense:2,level:1},
 leatherGloves:{name:'Кожаные перчатки',slot:'gloves',defense:1,level:1},
 leatherPants:{name:'Кожаные штаны',slot:'pants',defense:2,level:1},
 copperRing:{name:'Медное кольцо',slot:'ring',attack:1,level:1},
 wolfFang:{name:'Клык волка',slot:null,level:1},
 wolfPelt:{name:'Волчья шкура',slot:null,level:1},
 ...ENDGAME_MATERIALS,
 ...QUEST_MATERIALS,
 ...CRAFTING_MATERIALS,
 ...GALA_KEY_ITEMS,
 ...MONSTER_MATERIALS,
 ...RETURN_SCROLL_ITEMS,
 [WIND_POTION_ID]:WIND_POTION_ITEM,
 ...REFINEMENT_SCROLL_ITEMS,
 ...VIP_REFINEMENT_ITEMS
});
// Dungeon exclusives can be owned, equipped and saved, but never enter the
// catalogue enumerated by merchants and crafting.
const dungeonArmorSlots=new Set(['chest','pants','gloves','boots']);
const dungeonArmorClasses=new Set(['warrior','archer','mage','paladin','assassin','cannoneer']);
const dungeonArmorDefinitions=new Map();
export function itemDefinition(item){
 const base=Object.hasOwn(ITEM_DEFS,item?.id)?ITEM_DEFS[item.id]:Object.hasOwn(GALA_JEWELRY_ITEMS,item?.id)?GALA_JEWELRY_ITEMS[item.id]:null;
 const role=item?.dungeonClass;
 if(!base||!dungeonArmorSlots.has(base.slot)||!dungeonArmorClasses.has(role)||base.allowedClasses)return base;
 const key=item.id+':'+role;
 if(!dungeonArmorDefinitions.has(key))dungeonArmorDefinitions.set(key,Object.freeze({...base,dungeonClass:role,allowedClasses:Object.freeze([role])}));
 return dungeonArmorDefinitions.get(key);
}
export const isRetiredHeadgear=item=>itemDefinition(item)?.slot==='helmet';
// Keep old ownership only in save metadata; legacy helmets no longer appear
// as inventory items or equipment, even when there is backpack space.
export function retireEquippedHeadgear(equipment,inventory,reserve){
 const gear=equipment&&typeof equipment==='object'&&!Array.isArray(equipment)?{...equipment}:{};
 const oldBag=Array.isArray(inventory)?inventory:[];
 const retired=Array.isArray(reserve)?reserve.filter(isRetiredHeadgear):[];
 retired.push(...oldBag.filter(isRetiredHeadgear));
 if(isRetiredHeadgear(gear.helmet))retired.push(gear.helmet);
 delete gear.helmet;
 for(const slot of Object.keys(gear))if(itemDefinition(gear[slot])?.slot)gear[slot]=normalizeEquipmentItem(gear[slot]);
 return {equipment:gear,inventory:oldBag.filter(item=>!isRetiredHeadgear(item)).map(item=>itemDefinition(item)?.slot?normalizeEquipmentItem(item):item),...(retired.length?{retiredHeadgear:retired}:{})};
}
export function itemName(item,language='ru'){
 const def=itemDefinition(item),base=localizedItemName(item,def,language);
 const rank=refinementCategory(def)?refinementRank(item):0;
 return rank?'+'+rank+' '+base:base;
}
export const equipmentRarity=item=>normalizedRarity(item?.rarity,itemDefinition(item));
export const normalizeEquipmentItem=(item,options)=>normalizeRefinement(normalizeItemRarity(item,itemDefinition(item),options),itemDefinition(item));
export function addItem(hero,item){if(!hero||!Array.isArray(hero.inventory)||!itemDefinition(item)||isRetiredHeadgear(item))return false;return insertStack(hero.inventory,normalizeEquipmentItem(item),itemDefinition(item),inventoryCapacity(hero)).remainder===0;}
export function normalizeInventory(items,hero){return compactStacks((items||[]).map(item=>itemDefinition(item)?.slot?normalizeEquipmentItem(item):item),itemDefinition,inventoryCapacity(hero));}
export {itemCount};
// Ring II is an equipped position, not a second catalog/drop category.
export const equipmentItemSlot=slot=>slot==='ring2'?'ring':slot;
export const preferredEquipmentSlot=(hero,slot)=>slot==='ring'&&hero.equipment?.ring&&!hero.equipment?.ring2?'ring2':slot;
export function equipItem(hero,index,requestedSlot){
 if(!Number.isInteger(index)||index<0||index>=hero.inventory.length)return {ok:false,reason:'invalid'};
 const item=hero.inventory[index],def=itemDefinition(item);
 if(!def?.slot||!EQUIPMENT_SLOTS.includes(def.slot))return {ok:false,reason:'notEquipment'};
 if((hero.level||1)<def.level)return {ok:false,reason:'level'};
 if(!canEquip(def,hero))return {ok:false,reason:'class'};
 const slot=requestedSlot??preferredEquipmentSlot(hero,def.slot);
 if(equipmentItemSlot(slot)!==def.slot)return {ok:false,reason:'slot'};
 const previous=hero.equipment[slot];
 hero.inventory.splice(index,1);if(previous)hero.inventory.push(previous);
 const normalized=normalizeEquipmentItem(item);
 hero.equipment[slot]=item.rarity===normalized.rarity&&item.affix===normalized.affix&&Object.hasOwn(item,'refinement')===Object.hasOwn(normalized,'refinement')&&item.refinement===normalized.refinement?item:normalized;return {ok:true,slot};
}
export function unequipItem(hero,slot){
 if(!EQUIPMENT_SLOTS.includes(equipmentItemSlot(slot))||!hero.equipment[slot])return false;
 if(hero.inventory.length>=inventoryCapacity(hero))return false;
 hero.inventory.push(hero.equipment[slot]);delete hero.equipment[slot];return true;
}
const DEFENSE_PROFILE=Object.freeze({paladin:1.12,warrior:1.07,assassin:1.02,archer:.98,mage:.93,cannoneer:.88});
const ATTACK_PROFILE=Object.freeze({mage:1.12,cannoneer:1.12,archer:1.06,assassin:1.01,warrior:.96,paladin:.91});
// Extra health belongs to the item tier, not the hero level. Preserve
// starter pieces and ramp toward a roughly 3–4k pool in endgame armor.
const ARMOR_HP_AT_TOP=Object.freeze({chest:740,pants:600,gloves:430,boots:430,shield:160});
const ARMOR_HP_TOP_LEVEL=ARMOR_TIERS.at(-1);
function armorHp(def,defense){
 const cap=ARMOR_HP_AT_TOP[def.slot]||0;
 const tierProgress=Math.min(1,Math.max(0,((def.level||1)-1)/(ARMOR_HP_TOP_LEVEL-1)));
 return Math.max(2,2+defense*.38)+Math.round(cap*tierProgress*tierProgress);
}
const ZERO_STATS=Object.freeze({attack:0,defense:0,maxHpBonus:0,attackSpeedBonus:0,criticalChance:0,criticalDamageBonus:0,lifeSteal:0});
const rounded=n=>Math.round(n*10000)/10000;
export const jewelryBonusStats=(item,def=itemDefinition(item))=>def?.galaJewelryStats||regularJewelryAffixStats(item?.affix,def);
export function equipmentItemStats(item,heroOrClass){
 const def=itemDefinition(item),base={...ZERO_STATS};
 if(!def?.slot||def.slot==='helmet')return base;
 if(isJewelry(def.slot)){
  const bonus=jewelryBonusStats(item,def);
  return {...base,...bonus,attack:(def.attack||0)+(bonus?.attack||0)};
 }
 const weapon=def.slot==='weapon',requested=typeof heroOrClass==='string'?heroOrClass:heroOrClass?.classId;
 const classId=def.allowedClasses?.length&&!def.allowedClasses.includes(requested)?def.allowedClasses[0]:requested;
 const rarity=equipmentRarity(item),power=gearPowerMultiplier(rarity,def),protection=DEFENSE_PROFILE[classId]??1;
 const defense=weapon?Math.max(1,(def.level||1)*.07):def.defense||0;
 const hp=weapon?Math.max(1,(def.level||1)*.22):armorHp(def,defense);
 const speed=rarity!=='common'?(weapon ? .01 : .005):0;
 const crit=rarity==='epic'||rarity==='legendary'?(weapon?1:.5):0;
 const bonus=legendaryAffixStats(affixFor(item,def),def)||{},enhancement=refinementStatMultiplier(item,def);
 return {...base,attack:rounded((def.attack||0)*(weapon?(ATTACK_PROFILE[classId]??1):1)*power*enhancement+(bonus.attack||0)),
  defense:rounded(defense*protection*power*3*enhancement+(bonus.defense||0)),maxHpBonus:rounded(hp*power*enhancement),attackSpeedBonus:rounded(speed+(bonus.attackSpeedBonus||0)),criticalChance:crit,
  criticalDamageBonus:bonus.criticalDamageBonus||0,lifeSteal:bonus.lifeSteal||0};
}
// The old weapon bonus is the floor. Jewelry and other fixed stats never roll.
export const WEAPON_ATTACK_SPREAD=.30;
export function weaponAttackRange(item,heroOrClass){
 if(itemDefinition(item)?.slot!=='weapon')return {min:0,max:0};
 const min=equipmentItemStats(item,heroOrClass).attack;
 return {min,max:rounded(min*(1+WEAPON_ATTACK_SPREAD))};
}
export function equipmentStats(hero){
 const total={...ZERO_STATS};
 for(const [slot,item] of Object.entries(hero?.equipment||{})){
  if(slot==='helmet')continue;
  const stats=equipmentItemStats(item,hero);
  for(const key of Object.keys(total))total[key]+=stats[key];
 }
 for(const key of Object.keys(total))total[key]=rounded(total[key]);
 return total;
}
