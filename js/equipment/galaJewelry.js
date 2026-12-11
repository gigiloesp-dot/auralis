import {ARMOR_TIERS,GENERATED_ITEMS} from './catalog.js';
import {GALA_KEY_TIERS} from './galaKeys.js';
import {ordinaryJewelryType,SPECIAL_AFFIX_CHANCE} from './rarity.js';

export const GALA_JEWELRY_SLOTS=Object.freeze(['ring','amulet']);
export const GALA_JEWELRY_EFFECTS=Object.freeze({
 plain:Object.freeze({}),
 attacking:Object.freeze({attack:30}),
 guarding:Object.freeze({defense:60}),
 swift:Object.freeze({attackSpeedBonus:.03}),
 draining:Object.freeze({lifeSteal:.02}),
 sundering:Object.freeze({criticalDamageBonus:.15})
});
const levels=new Set(GALA_KEY_TIERS.map(t=>t.level));
const namesBySlot={ring:['Кольцо','Ring','Anillo'],amulet:['Ожерелье','Necklace','Collar']};
const namesByEffect={
 plain:['','',''],attacking:['удара','Striking','de ataque'],
 guarding:['защиты','Guarding','de defensa'],swift:['скорости','Swift','de velocidad'],
 draining:['поглощения','Draining','de absorción'],sundering:['сокрушения','Sundering','de fractura']
};
const ordinaryByLevel=Object.freeze({
 40:{attacking:{attack:30},guarding:{defense:60},swift:{attackSpeedBonus:.03}},
 46:{attacking:{attack:35},guarding:{defense:70},swift:{attackSpeedBonus:.03}},
 54:{attacking:{attack:40},guarding:{defense:80},swift:{attackSpeedBonus:.05}}
});

export function galaJewelryId(level,slot,effect){
 if(!levels.has(level)||!GALA_JEWELRY_SLOTS.includes(slot)||!Object.hasOwn(GALA_JEWELRY_EFFECTS,effect))return null;
 return 'galaJewelry_'+level+'_'+slot+'_'+effect;
}
export const GALA_JEWELRY_ITEMS=Object.freeze(Object.fromEntries(GALA_KEY_TIERS.flatMap(({level})=>{
 // The catalogue is ordered, so a midpoint uses the lower baseline tier.
 const baselineTier=ARMOR_TIERS.reduce((best,value,index)=>Math.abs(value-level)<Math.abs(ARMOR_TIERS[best]-level)?index:best,0);
 return GALA_JEWELRY_SLOTS.flatMap(slot=>Object.keys(GALA_JEWELRY_EFFECTS).map(effect=>{
  const [ru,en,es]=namesBySlot[slot],[suffixRu,prefixEn,suffixEs]=namesByEffect[effect];
  const names=Object.freeze({ru:[ru,'Галы',suffixRu].filter(Boolean).join(' '),en:[prefixEn,'Gala',en].filter(Boolean).join(' '),es:[es,'de Gala',suffixEs].filter(Boolean).join(' ')});
  const baselineId=slot+'_'+baselineTier;
  const galaJewelryStats=Object.freeze(ordinaryByLevel[level]?.[effect]||GALA_JEWELRY_EFFECTS[effect]);
  return [galaJewelryId(level,slot,effect),Object.freeze({name:names.ru,names,slot,level,baselineId,attack:GENERATED_ITEMS[baselineId].attack*2,galaJewelryEffect:effect,galaJewelryStats})];
 }));
})));

const ordinaryEffects=Object.freeze({attack:'attacking',defense:'guarding',speed:'swift',plain:'plain'});
export function rollGalaJewelryEffect(value){
 const ordinary=1-SPECIAL_AFFIX_CHANCE;
 return value<ordinary?ordinaryEffects[ordinaryJewelryType(value/ordinary)]:value<.85?'draining':'sundering';
}
