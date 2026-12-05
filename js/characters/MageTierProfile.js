export const MAGE_TIER_KEY='equipment-mage-tier-parts';
export const MAGE_TIER_URL='assets/equipment/mage-tiers/parts.webp';
export const MAGE_TIER_CELL=112;
export const MAGE_TIER_COLUMNS=Object.freeze({weapon:0,chest:1,pants:2,gloves:3,boots:4});
const AMBERS=[
 0xb7eaff,0xffbb60,0xd4f178,0xbce7ff,0xffbc67,0x83e8ff,0xd9a5ff,0xcfa7ff,0xffb858,0x72f4d9,0xffba70,
];
export function mageTier(item,slot){
 if(!Object.hasOwn(MAGE_TIER_COLUMNS,slot))return 0;
 const prefix=slot==='weapon'?'weapon_mage_':slot+'_';
 if(typeof item?.id!=='string'||!item.id.startsWith(prefix))return 0;
 const n=item.id.slice(prefix.length);
 return /^(?:[1-9]|10|11)$/.test(n)?Number(n):0;
}
export function queueMageTierArt(scene){
 if(!scene.textures.exists(MAGE_TIER_KEY))scene.load.spritesheet(MAGE_TIER_KEY,MAGE_TIER_URL,{frameWidth:MAGE_TIER_CELL,frameHeight:MAGE_TIER_CELL});
}
const registeredHems=new WeakSet();
export function registerMageRobeHems(texture){
 if(registeredHems.has(texture))return;
 for(let tier=3;tier<=11;tier++)for(let side=0;side<2;side++){
  // The actual lower flaps of the approved chest icon, not separate gear.
  // Both share the exact same immutable sheet as the bag thumbnail.
  const c=MAGE_TIER_CELL;
  texture.add(mageRobeHemFrame(tier,side),0,c+(side===0?19:56),(tier-1)*c+62,37,48);
 }
 registeredHems.add(texture);
}
export const mageRobeHemFrame=(tier,side)=>'mage-hem-'+tier+'-'+side;
export const MAGE_HEM_LENGTH=Object.freeze([0,0,15,22,22,20,23,24,25,24,26]);
export function mageTierIcon(tier,slot){
 const c=MAGE_TIER_CELL,x=c*MAGE_TIER_COLUMNS[slot],y=c*(tier-1);
 const item='<svg x="2" y="2" width="44" height="44" viewBox="'+x+' '+y+' '+c+' '+c+'" overflow="hidden"><image href="'+MAGE_TIER_URL+'" width="'+(c*5)+'" height="'+(c*11)+'"/></svg>';
 return slot==='weapon'?'<g transform="rotate(-32 24 24)">'+item+'</g>':item;
}
export function mageTierStaffPose(tier,rotation,length){
 return {frame:5*(tier-1),originX:44/MAGE_TIER_CELL,originY:56/MAGE_TIER_CELL,
  scale:length/(95-44),rotation,muzzle:{x:length,y:0},glow:AMBERS[tier-1]};
}
// Seen only if the legacy Canvas renderer cannot run a two-input material.
export const MAGE_FALLBACK_TONES=Object.freeze([
 0xd59e83,0x984544,0xd5a18e,0x9ca3c7,0xa7a473,0x7b5776,0xb492b8,0x673f59,0xc09158,0x4ba897,0x9f5060,
]);
