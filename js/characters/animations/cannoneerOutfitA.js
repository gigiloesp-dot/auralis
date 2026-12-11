import {cannoneerShotSample} from './cannoneerGait.js';
export const CANNONEER_OUTFIT_KEY='actor-cannoneer-forge-outfit-a';
export const CANNONEER_OUTFIT_URL='assets/equipment/cannoneer-starter/painted/dwarf-dressed.webp';
export const CANNONEER_OUTFIT_ATLAS='assets/equipment/cannoneer-starter/painted/atlas.json';
const PIECES=Object.freeze({chest:['chest_0','leatherVest'],pants:['pants_0','leatherPants'],boots:['boots_0','leatherBoots'],gloves:['gloves_0','leatherGloves']});
export const CANNONEER_OUTFIT_SLOTS=new Set(Object.keys(PIECES));
export function cannoneerOutfitAPose(equipment,direction,state,progress,impact){
 if(equipment?.weapon?.id!=='weapon_cannoneer_0'||!['idle','attack','hurt','death'].includes(state)||
  !Object.entries(PIECES).every(([slot,ids])=>ids.includes(equipment?.[slot]?.id)))return null;
 return {key:CANNONEER_OUTFIT_KEY,frame:state==='attack'?direction+'-hinge-'+cannoneerShotSample(progress,impact):direction,baseline:246/262,pixelScale:192/80,pixelScaleY:262/109};
}
