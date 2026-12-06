const MATERIAL_RARITIES=new Set(['common','uncommon','rare','epic','legendary']);
export const LEGENDARY_ITEM_MIN_LEVEL=30;
export const LEGENDARY_AFFIXES=Object.freeze({
 critical10:Object.freeze({criticalDamageBonus:.10}),
 critical20:Object.freeze({criticalDamageBonus:.20}),
 vampirism1:Object.freeze({lifeSteal:.015}),
 vampirism2:Object.freeze({lifeSteal:.03}),
});
const AFFIX_KEYS=Object.keys(LEGENDARY_AFFIXES);
export const isJewelry=slot=>slot==='ring'||slot==='amulet';
const WEAPON=Object.freeze(['common','uncommon','epic','legendary']);
const ARMOR=Object.freeze(['common','epic','legendary']);
export function allowedGearRarities(def){
 if(!def?.slot||def.slot==='helmet')return [];
 if(isJewelry(def.slot))return ['epic'];
 const options=def.slot==='weapon'?WEAPON:ARMOR;
 return def.level>=LEGENDARY_ITEM_MIN_LEVEL?options:[...options.slice(0,-1)];
}
export function normalizedRarity(rarity,def){
 const source=MATERIAL_RARITIES.has(rarity)?rarity:'common';
 if(!def?.slot||def.slot==='helmet')return source;
 if(isJewelry(def.slot))return 'epic';
 if(source==='legendary'&&def.level<LEGENDARY_ITEM_MIN_LEVEL)return 'epic';
 if(source==='rare'||(source==='uncommon'&&def.slot!=='weapon'))return 'epic';
 return source;
}
const index=n=>Math.min(AFFIX_KEYS.length-1,Math.max(0,Math.floor((Number(n)||0)*AFFIX_KEYS.length)));
function legacyAffix(id){
 // Old owned items and fixed merchant listings have no recorded roll; use a
 // stable choice so opening UI, refreshing or saving cannot reroll the item.
 let hash=2166136261;
 for(const c of String(id||''))hash=Math.imul(hash^c.charCodeAt(0),16777619);
 return AFFIX_KEYS[(hash>>>0)%AFFIX_KEYS.length];
}
export function affixFor(item,def){
 if(normalizedRarity(item?.rarity,def)!=='legendary'||!def?.slot||def.slot==='helmet')return null;
 return Object.hasOwn(LEGENDARY_AFFIXES,item?.affix)?item.affix:legacyAffix(item?.id);
}
export function normalizeItemRarity(item,def,{rng}={}){
 const rarity=normalizedRarity(item?.rarity,def),result={...item,rarity};
 if(def?.slot&&def.slot!=='helmet'&&rarity==='legendary'){
  result.affix=Object.hasOwn(LEGENDARY_AFFIXES,item?.affix)?item.affix:(rng?AFFIX_KEYS[index(rng())]:legacyAffix(item?.id));
 }else delete result.affix;
 return result;
}
export const RARITY_MODIFIERS=Object.freeze({common:1,uncommon:1.10,rare:1.21,epic:1.21,legendary:1.331});
export function gearPowerMultiplier(rarity,def){
 if(isJewelry(def?.slot))return 1;
 return def?.slot==='weapon'?(RARITY_MODIFIERS[rarity]??1):rarity==='legendary'?1.21:rarity==='epic'?1.10:1;
}
export function itemPower(basePower,rarity){return Math.round(basePower*(RARITY_MODIFIERS[rarity]??1));}
