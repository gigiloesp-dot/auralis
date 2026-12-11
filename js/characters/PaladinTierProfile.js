export const PALADIN_TIER_KEY='equipment-paladin-tier-parts';
export const PALADIN_TIER_URL='assets/equipment/paladin-tiers/parts.webp';
export const PALADIN_TIER_CELL=112;
export const PALADIN_TIER_COLUMNS=Object.freeze({weapon:0,shield:1,chest:2,pants:3,gloves:4,boots:5});
export const PALADIN_TIER_TONES=Object.freeze([0xb59a65,0x8293a8,0x789894,0x9e6762,0xa3a571,0x7b8faf,0xa38fac,0xc38963,0xc9a464,0x6da29f,0xb59555]);
export const PALADIN_PLATE_LENGTH=Object.freeze([0,0,13,12,12,14,16,15,14,17,17]);
const WIDTHS=[.66,.95,.79,.69,.79,.78,.76,.80,.79,.83,.94];

export function paladinTier(item,slot){
 if(!Object.hasOwn(PALADIN_TIER_COLUMNS,slot))return 0;
 const prefix=slot==='weapon'?'weapon_paladin_':slot+'_';
 if(typeof item?.id!=='string'||!item.id.startsWith(prefix))return 0;
 const n=item.id.slice(prefix.length);
 return /^(?:[1-9]|10|11)$/.test(n)?Number(n):0;
}
export function queuePaladinTierArt(scene){
 if(!scene.textures.exists(PALADIN_TIER_KEY))
  scene.load.spritesheet(PALADIN_TIER_KEY,PALADIN_TIER_URL,{frameWidth:PALADIN_TIER_CELL,frameHeight:PALADIN_TIER_CELL});
}
export const paladinTierFrame=(tier,slot)=>6*(tier-1)+PALADIN_TIER_COLUMNS[slot];
export function paladinTierIcon(tier,slot){
 const c=PALADIN_TIER_CELL,x=c*PALADIN_TIER_COLUMNS[slot],y=c*(tier-1);
 const item='<svg x="2" y="2" width="44" height="44" viewBox="'+x+' '+y+' '+c+' '+c+'" overflow="hidden"><image href="'+PALADIN_TIER_URL+'" width="'+(c*6)+'" height="'+(c*11)+'"/></svg>';
 // The short sword is packed grip-left for the runtime, tilted here for legibility.
 return slot==='weapon'?'<g transform="rotate(-35 24 24)">'+item+'</g>':item;
}
export function paladinWeaponPose(part,tier,length,edge=1){
 const c=PALADIN_TIER_CELL;
 if(part==='sword')return {frame:paladinTierFrame(tier,'weapon'),origin:[24/c,.5],size:[length*c/77,length*c/77]};
 return {frame:paladinTierFrame(tier,'shield'),origin:[.5,.58],size:[length*edge*WIDTHS[tier-1]/.75,length]};
}
const registered=new WeakSet();
export const paladinPlateFrame=(tier,side)=>'paladin-plate-'+tier+'-'+side;
export function registerPaladinPlates(texture){
 if(registered.has(texture))return;
 const c=PALADIN_TIER_CELL;
 for(let tier=3;tier<=11;tier++)for(let side=0;side<2;side++)
  texture.add(paladinPlateFrame(tier,side),0,2*c+(side===0?21:53),(tier-1)*c+67,38,43);
 registered.add(texture);
}
