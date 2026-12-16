import {SWORDSMAN_DIRECTIONS} from './swordsmanGait.js';
import {swordsmanSkillFrames} from './swordsmanSkillFrames.js';

export const SWORDSMAN_SKILL_TEXTURE='actor-swordsman-skills';
export const SWORDSMAN_SKILL_DIR='assets/actors/heroes/base/swordsman-skills/';
export const SWORDSMAN_SKILL_SAMPLES=10;
const SKILLS=15;
const floors=[248,247,247,247,248,247,246,247];
const fields=['head','neck','hips','rightShoulder','leftShoulder','rightElbow','leftElbow','rightHand','leftHand','rightHip','leftHip','rightKnee','leftKnee','rightFoot','leftFoot','rightAnkle','leftAnkle'];
const bytes=Uint8Array.from(atob(swordsmanSkillFrames),c=>c.charCodeAt(0));
const frames=new DataView(bytes.buffer);
const stride=fields.length*4+2;
const whirlwindOrder=[0,1,2,3,4,5,6,7,0,0];

export function swordsmanSkillPose(direction,skillId,progress,scale){
 const match=/^warrior_(0|[1-9]|1[0-4])$/.exec(skillId),d=SWORDSMAN_DIRECTIONS.indexOf(direction);
 if(!match||d<0)return null;
 const i=+match[1],t=Number.isFinite(progress)?Math.min(1,Math.max(0,progress)):0;
 const n=Math.round(t*(SWORDSMAN_SKILL_SAMPLES-1)),f=(d*SKILLS+i)*SWORDSMAN_SKILL_SAMPLES+n;
 const facing=i===2?(d+whirlwindOrder[n])%8:d;
 const a=Object.fromEntries(fields.map((key,j)=>{
  const at=f*stride+j*4;
  return [key,{x:frames.getInt16(at,true)*scale/4,y:frames.getInt16(at+2,true)*scale/4}];
 }));
 a.chest={x:(a.neck.x+a.hips.x)/2,y:(a.neck.y+a.hips.y)/2};
 return {key:SWORDSMAN_SKILL_TEXTURE,frame:String(f),baseline:floors[facing]/262,bank:'attack',
  anchors:a,direction:SWORDSMAN_DIRECTIONS[facing],bladeAngle:frames.getInt16(f*stride+fields.length*4,true)/8192};
}
