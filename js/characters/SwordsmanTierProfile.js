export const SWORDSMAN_TIER_KEY='equipment-swordsman-tier-parts';
export const SWORDSMAN_TIER_URL='assets/equipment/swordsman-tiers/parts.webp';
export const SWORDSMAN_TIER_CELL=112;
export function swordsmanTier(item,slot){
 const prefix=slot==='weapon'?'weapon_warrior_':slot+'_';
 if(typeof item?.id!=='string'||!item.id.startsWith(prefix))return 0;
 const tail=item.id.slice(prefix.length);
 return /^(?:[1-9]|10|11)$/.test(tail)?Number(tail):0;
}
export function swordsmanTierArtIcon(tier,column){
 const cell=SWORDSMAN_TIER_CELL,x=column*cell,y=(tier-1)*cell;
 return '<svg x="3" y="3" width="42" height="42" viewBox="'+x+' '+y+' '+cell+' '+cell+'" preserveAspectRatio="xMidYMid meet" overflow="hidden"><image href="'+SWORDSMAN_TIER_URL+'" width="'+(11*cell)+'" height="'+(11*cell)+'"/></svg>';
}
export function swordsmanTierArtFrame(tier,column){return (tier-1)*11+column;}
