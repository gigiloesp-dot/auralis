import {paladinSkillFrames} from './paladinSkillFrames.js';

const assetPath='assets/actors/heroes/base/paladin-skills/';
export const PALADIN_SKILL_ATLASES=Array.from({length:5},(_,i)=>Object.freeze({
 key:'actor-paladin-skill-'+i,
 textureURL:assetPath+'skills-'+i+'.webp',
 atlasURL:assetPath+'skills-'+i+'.json',
}));
export const PALADIN_SKILL_DIRECTIONS=Object.freeze(['e','se','s','sw','w','nw','n','ne']);
export const PALADIN_SKILL_SAMPLES=10;
const fields=['head','neck','hips','rightShoulder','leftShoulder','rightElbow','leftElbow','rightHand','leftHand','rightHip','leftHip','rightKnee','leftKnee','rightFoot','leftFoot','rightAnkle','leftAnkle'];
const frames=new DataView(Uint8Array.from(atob(paladinSkillFrames),c=>c.charCodeAt(0)).buffer);
const stride=fields.length*4+4;

export function paladinSkillPose(direction,skillId,progress,scale){
 const match=/^paladin_(0|[1-9]|1[0-4])$/.exec(skillId),d=PALADIN_SKILL_DIRECTIONS.indexOf(direction);
 if(!match||d<0)return null;
 const i=+match[1],t=Number.isFinite(progress)?Math.min(1,Math.max(0,progress)):0;
 const f=(i*8+d)*PALADIN_SKILL_SAMPLES+Math.round(t*(PALADIN_SKILL_SAMPLES-1)),off=f*stride;
 const anchors=Object.fromEntries(fields.map((key,j)=>[
  key,{x:frames.getInt16(off+j*4,true)*scale/4,y:frames.getInt16(off+j*4+2,true)*scale/4}
 ]));
 anchors.chest={x:(anchors.neck.x+anchors.hips.x)/2,y:(anchors.neck.y+anchors.hips.y)/2};
 return {key:PALADIN_SKILL_ATLASES[Math.floor(i/3)].key,frame:String(f),baseline:246/262,bank:'attack',
  anchors,direction,bladeAngle:frames.getInt16(off+fields.length*4,true)/8192,
  shieldAngle:frames.getInt16(off+fields.length*4+2,true)/8192};
}
