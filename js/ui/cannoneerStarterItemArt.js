import {cannoneerTier,cannoneerTierIcon} from '../characters/CannoneerTierProfile.js';
const gear=Object.freeze({
 chest:['chest_0','forge-vest'],
 pants:['pants_0','soot-trousers'],
 boots:['boots_0','tan-boots'],
 gloves:['gloves_0','wrist-wraps'],
 weapon:['weapon_cannoneer_0','faceted-cannon'],
});
const url=key=>new URL('../../assets/equipment/cannoneer-starter/icons/'+key+'.svg',import.meta.url).href;
// Cloth IDs are shared across classes. The class-specific weapon can be
// recognized on merchant/catalog screens without a player class context.
export function fittedCannoneerItemArt(item,definition,classId){
 const slot=definition?.slot;
 const tier=slot==='weapon'||classId==='cannoneer'?cannoneerTier(item,slot):0;
 if(tier)return {theme:'cannoneer',key:slot+'-tier-'+tier,shape:cannoneerTierIcon(tier,slot)};
 const entry=Object.hasOwn(gear,slot)?gear[slot]:null;
 if(!entry||item?.id!==entry[0]||(slot!=='weapon'&&classId!=='cannoneer'))return null;
 const key=entry[1];
 return {theme:'cannoneer',key,shape:'<image href="'+url(key)+'" x="2" y="2" width="44" height="44"/>'};
}
