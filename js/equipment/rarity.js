const MATERIAL_RARITIES=new Set(['common','uncommon','rare','epic','legendary']);
export const LEGENDARY_ITEM_MIN_LEVEL=30;
export const LEGENDARY_AFFIXES=Object.freeze({
 critical10:Object.freeze({criticalDamageBonus:.10}),
 critical20:Object.freeze({criticalDamageBonus:.20}),
 vampirism1:Object.freeze({lifeSteal:.015}),
 vampirism2:Object.freeze({lifeSteal:.03}),
});
const AFFIX_KEYS=Object.keys(LEGENDARY_AFFIXES);
export const SPECIAL_AFFIX_CHANCE=.30;
const SPEED_AFFIXES=Object.freeze({speed3:Object.freeze({attackSpeedBonus:.03}),speed5:Object.freeze({attackSpeedBonus:.05})});
const ordinary=(stat,min,max)=>Object.freeze(Object.fromEntries(Array.from({length:max-min+1},(_,i)=>
 [stat+(min+i),Object.freeze({[stat]:min+i})])));
const WEAPON_ATTACK_AFFIXES=ordinary('attack',30,40),ARMOR_DEFENSE_AFFIXES=ordinary('defense',60,80);
const tables=def=>def?.slot==='weapon'?[WEAPON_ATTACK_AFFIXES,SPEED_AFFIXES]:[ARMOR_DEFENSE_AFFIXES];
export function legendaryAffixStats(id,def){
 if(Object.hasOwn(LEGENDARY_AFFIXES,id))return LEGENDARY_AFFIXES[id];
 for(const table of tables(def))if(Object.hasOwn(table,id))return table[id];
 return null;
}
const drawIndex=(size,unit)=>Math.min(size-1,Math.max(0,Math.floor(unit*size)));
const pick=(table,unit)=>{const keys=Object.keys(table);return keys[drawIndex(keys.length,unit)];};
export function rollLegendaryAffix(def,raw){
 const unit=Math.min(1,Math.max(0,Number(raw)||0));
 if(unit<SPECIAL_AFFIX_CHANCE)return AFFIX_KEYS[drawIndex(AFFIX_KEYS.length,unit/SPECIAL_AFFIX_CHANCE)];
 const scaled=(unit-SPECIAL_AFFIX_CHANCE)/(1-SPECIAL_AFFIX_CHANCE);
 if(def?.slot!=='weapon')return pick(ARMOR_DEFENSE_AFFIXES,scaled);
 // Of ordinary weapon bonuses, half are attack and half are attack speed.
 return scaled<.5?pick(WEAPON_ATTACK_AFFIXES,scaled*2):pick(SPEED_AFFIXES,(scaled-.5)*2);
}
export const isJewelry=slot=>slot==='ring'||slot==='amulet';
const JEWELRY_ORDINARY=Object.freeze(['attack','defense','speed','plain']);
// The ordinary 70% pool has four equally likely results, including no extra
// stat. Its 'plain' result is not an affix stored on the normal item.
export const ordinaryJewelryType=unit=>JEWELRY_ORDINARY[drawIndex(JEWELRY_ORDINARY.length,unit)];
export function rollJewelryAffix(raw){
 const unit=Math.min(1,Math.max(0,Number(raw)||0));
 if(unit<SPECIAL_AFFIX_CHANCE)return AFFIX_KEYS[drawIndex(AFFIX_KEYS.length,unit/SPECIAL_AFFIX_CHANCE)];
 const ordinary=(unit-SPECIAL_AFFIX_CHANCE)/(1-SPECIAL_AFFIX_CHANCE);
 switch(ordinaryJewelryType(ordinary)){
  case 'attack':return 'jewelAttack';
  case 'defense':return 'jewelDefense';
  case 'speed':return ordinary<.625?'speed3':'speed5';
  default:return null;
 }
}
export function regularJewelryAffixStats(id,def){
 if(!isJewelry(def?.slot)||def.galaJewelryEffect)return null;
 if(Object.hasOwn(LEGENDARY_AFFIXES,id))return LEGENDARY_AFFIXES[id];
 if(Object.hasOwn(SPEED_AFFIXES,id))return SPEED_AFFIXES[id];
 if(id==='jewelAttack')return {attack:Math.round(2+(def.level||1)*.25)};
 if(id==='jewelDefense')return {defense:Math.round(3+(def.level||1)*.55)};
 return null;
}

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
function legacyAffix(id){
 // Old owned items and fixed merchant listings have no recorded roll; use a
 // stable choice so opening UI, refreshing or saving cannot reroll the item.
 let hash=2166136261;
 for(const c of String(id||''))hash=Math.imul(hash^c.charCodeAt(0),16777619);
 return AFFIX_KEYS[(hash>>>0)%AFFIX_KEYS.length];
}
export function affixFor(item,def){
 if(normalizedRarity(item?.rarity,def)!=='legendary'||!def?.slot||def.slot==='helmet')return null;
 return legendaryAffixStats(item?.affix,def)?item.affix:legacyAffix(item?.id);
}
export function normalizeItemRarity(item,def,{rng}={}){
 const rarity=normalizedRarity(item?.rarity,def),result={...item,rarity};
 if(isJewelry(def?.slot)&&!def.galaJewelryEffect){
  if(!regularJewelryAffixStats(item?.affix,def)){
   const affix=rng&&rollJewelryAffix(rng());
   if(affix)result.affix=affix;else delete result.affix;
  }
 }else if(def?.slot&&def.slot!=='helmet'&&rarity==='legendary'){
  result.affix=legendaryAffixStats(item?.affix,def)?item.affix:(rng?rollLegendaryAffix(def,rng()):legacyAffix(item?.id));
 }else delete result.affix;
 return result;
}
export const RARITY_MODIFIERS=Object.freeze({common:1,uncommon:1.10,rare:1.21,epic:1.21,legendary:1.331});
export function gearPowerMultiplier(rarity,def){
 if(isJewelry(def?.slot))return 1;
 return def?.slot==='weapon'?(RARITY_MODIFIERS[rarity]??1):rarity==='legendary'?1.21:rarity==='epic'?1.10:1;
}
export function itemPower(basePower,rarity){return Math.round(basePower*(RARITY_MODIFIERS[rarity]??1));}
