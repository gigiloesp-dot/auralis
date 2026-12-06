export const CANNONEER_TIER_KEY='equipment-cannoneer-tier-parts';
const ART='assets/equipment/cannoneer-tiers/parts.webp';
export const CANNONEER_TIER_CELL=88;
export const CANNONEER_TIER_COLUMNS=Object.freeze({weapon:0,chest:1,pants:2,gloves:3,boots:4});
export function cannoneerTier(item,slot){
 if(!Object.hasOwn(CANNONEER_TIER_COLUMNS,slot))return 0;
 const prefix=slot==='weapon'?'weapon_cannoneer_':slot+'_';
 if(typeof item?.id!=='string'||!item.id.startsWith(prefix))return 0;
 const tail=item.id.slice(prefix.length);
 return /^(?:[1-9]|10|11)$/.test(tail)?Number(tail):0;
}
export function queueCannoneerTierArt(scene){
 if(!scene.textures.exists(CANNONEER_TIER_KEY))scene.load.image(CANNONEER_TIER_KEY,ART);
}
export function cannoneerTierIcon(tier,slot){
 const c=CANNONEER_TIER_CELL,x=c*CANNONEER_TIER_COLUMNS[slot],y=c*(tier-1);
 return `<svg x="2" y="2" width="44" height="44" viewBox="${x} ${y} ${c} ${c}" overflow="hidden"><image href="${ART}" width="${c*5}" height="${c*11}"/></svg>`;
}
