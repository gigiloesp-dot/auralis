import {cannoneerSkillFrames} from './cannoneerSkillFrames.js';
export const CANNONEER_SKILL_KEY='actor-cannoneer-skills';
export const CANNONEER_SKILL_DIR='assets/actors/heroes/base/cannoneer-skills/';
const DIRECTIONS=['e','se','s','sw','w','nw','n','ne'];
const FIELDS=['head','neck','hips','rightShoulder','leftShoulder','rightElbow','leftElbow','rightHand','leftHand','rightHip','leftHip','rightKnee','leftKnee','rightFoot','leftFoot','rightAnkle','leftAnkle','muzzle'];
export const CANNONEER_SKILL_BEATS=Object.freeze([.80,.45,.45,.45,.783,.45,.45,.45,.45,.45,.45,.45,.45,.45,.73]);
const data=new DataView(Uint8Array.from(atob(cannoneerSkillFrames),c=>c.charCodeAt(0)).buffer);
export function cannoneerSkillPose(direction,id,progress,scale){
 const match=/^cannoneer_(0|[1-9]|1[0-4])$/.exec(id),dir=DIRECTIONS.indexOf(direction);
 if(!match||dir<0)return null;
 const index=Number(match[1]),p=Number.isFinite(progress)?Math.min(1,Math.max(0,progress)):0;
 const stage=index===1?((p>=.27&&p<.38)||(p>=.46&&p<.66)?1:0):Number(p>=CANNONEER_SKILL_BEATS[index]&&p<.94);
 const frame=(index*8+dir)*2+stage;
 const anchors=Object.fromEntries(FIELDS.map((k,i)=>{
  const at=(frame*FIELDS.length+i)*4;
  return [k,{x:data.getInt16(at,true)*scale/4,y:data.getInt16(at+2,true)*scale/4}];
 }));
 anchors.chest={x:(anchors.neck.x+anchors.hips.x)/2,y:(anchors.neck.y+anchors.hips.y)/2};
 return {key:CANNONEER_SKILL_KEY,frame:String(frame),baseline:246/262,pixelScale:192/64,pixelScaleY:262/88,index,progress:p,bank:'attack',anchors,muzzle:anchors.muzzle};
}
