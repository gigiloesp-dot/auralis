import {ARMOR_TIERS,GENERATED_ITEMS} from './catalog.js';
import {GALA_KEY_TIERS} from './galaKeys.js';

export const GALA_JEWELRY_SLOTS=Object.freeze(['ring','amulet']);
export const GALA_JEWELRY_EFFECTS=Object.freeze({
 draining:Object.freeze({lifeSteal:.02}),
 sundering:Object.freeze({criticalDamageBonus:.15})
});
const levels=new Set(GALA_KEY_TIERS.map(t=>t.level));
const namesBySlot={ring:['Кольцо','Ring','Anillo'],amulet:['Ожерелье','Necklace','Collar']};
const namesByEffect={draining:['поглощения','Draining','de absorción'],sundering:['сокрушения','Sundering','de fractura']};

export function galaJewelryId(level,slot,effect){
 if(!levels.has(level)||!GALA_JEWELRY_SLOTS.includes(slot)||!Object.hasOwn(GALA_JEWELRY_EFFECTS,effect))return null;
 return 'galaJewelry_'+level+'_'+slot+'_'+effect;
}
export const GALA_JEWELRY_ITEMS=Object.freeze(Object.fromEntries(GALA_KEY_TIERS.flatMap(({level})=>{
 // The catalogue is ordered, so a midpoint uses the lower baseline tier.
 const baselineTier=ARMOR_TIERS.reduce((best,value,index)=>Math.abs(value-level)<Math.abs(ARMOR_TIERS[best]-level)?index:best,0);
 return GALA_JEWELRY_SLOTS.flatMap(slot=>Object.keys(GALA_JEWELRY_EFFECTS).map(effect=>{
  const [ru,en,es]=namesBySlot[slot],[suffixRu,prefixEn,suffixEs]=namesByEffect[effect];
  const names=Object.freeze({ru:ru+' Галы '+suffixRu,en:prefixEn+' Gala '+en,es:es+' de Gala '+suffixEs});
  const baselineId=slot+'_'+baselineTier;
  return [galaJewelryId(level,slot,effect),Object.freeze({name:names.ru,names,slot,level,baselineId,attack:GENERATED_ITEMS[baselineId].attack*2,galaJewelryEffect:effect})];
 }));
})));
