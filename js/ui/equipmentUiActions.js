import {equipItem,unequipItem,itemDefinition,equipmentStats} from '../equipment/items.js';
import {derivedAttributes} from '../systems/attributes.js';

// UI transactions reuse the catalogue's class/level/slot validation. Preserve
// original objects/array identity on failure; no item is copied into both places.
export function commitEquipmentAction(hero,action,persist=()=>true){
 const inventory=hero.inventory,equipment=hero.equipment;
 const previousItems=[...inventory],previousEquipment={...equipment};
 let result;
 try{
  result=action();
  if(result===false)result={ok:false,reason:'full'};
  if(!result?.ok){inventory.splice(0,inventory.length,...previousItems);for(const key of Object.keys(equipment))delete equipment[key];Object.assign(equipment,previousEquipment);return result||{ok:false,reason:'invalid'};}
  if(persist()===false)throw Error('save');
  return result;
 }catch{
  inventory.splice(0,inventory.length,...previousItems);for(const key of Object.keys(equipment))delete equipment[key];Object.assign(equipment,previousEquipment);hero.inventory=inventory;hero.equipment=equipment;
  return {ok:false,reason:'save'};
 }
}
export const equipFromBag=(hero,index,persist)=>commitEquipmentAction(hero,()=>equipItem(hero,index),persist);
export const unequipFromSlot=(hero,slot,persist)=>commitEquipmentAction(hero,()=>unequipItem(hero,slot)?{ok:true,slot}:{ok:false,reason:hero.equipment?.[slot]?'full':'missing'},persist);
export function equipmentCandidateReason(hero,item,slot){const def=itemDefinition(item);if(!def||def.slot!==slot)return 'slot';if(hero.level<def.level)return 'level';if(def.allowedClasses&&!def.allowedClasses.includes(hero.classId))return 'class';return null;}
export function equipmentSummary(hero){const base=derivedAttributes(hero),gear=equipmentStats(hero);return {...base,physicalAttack:base.physicalAttack+gear.attack,magicAttack:base.magicAttack+gear.attack,defense:base.defense+gear.defense};}
