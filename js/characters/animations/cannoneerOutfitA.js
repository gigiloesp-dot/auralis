export const CANNONEER_OUTFIT_KEY='actor-cannoneer-forge-outfit-a';
export const CANNONEER_OUTFIT_URL='assets/equipment/cannoneer-starter/painted/dwarf-dressed.webp';
export const CANNONEER_OUTFIT_ATLAS='assets/equipment/cannoneer-starter/painted/atlas.json';
const SHOT_SAMPLES=[0,2,4,7,8,10,12,15];
const PIECES=Object.freeze({chest:['chest_0','leatherVest'],pants:['pants_0','leatherPants'],boots:['boots_0','leatherBoots'],gloves:['gloves_0','leatherGloves']});
export const CANNONEER_OUTFIT_SLOTS=new Set(Object.keys(PIECES));
export function cannoneerOutfitAPose(equipment,direction,state,progress,impact){
 if(equipment?.weapon?.id!=='weapon_cannoneer_0'||!['idle','attack','hurt','death'].includes(state)||
  !Object.entries(PIECES).every(([slot,ids])=>ids.includes(equipment?.[slot]?.id)))return null;
 const p=Math.max(0,Math.min(1,Number.isFinite(progress)?progress:0)),at=Math.max(.01,Math.min(.99,impact??.64));
 const split=.45,phase=p<at?split*p/at:split+(1-split)*(p-at)/(1-at);
 const index=Math.round(phase*15);let frame=0;
 for(let i=1;i<SHOT_SAMPLES.length;i++)if(Math.abs(SHOT_SAMPLES[i]-index)<Math.abs(SHOT_SAMPLES[frame]-index))frame=i;
 return {key:CANNONEER_OUTFIT_KEY,frame:state==='attack'?direction+'-'+frame:direction,baseline:246/262,pixelScale:192/80,pixelScaleY:262/109};
}
