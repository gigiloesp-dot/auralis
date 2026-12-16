import {archerRefreshSockets} from './archerRefreshData.js';
import {archerSkillPose} from './archerSkillPoses.js';
import {advanceAssassinGait} from './assassinElfGait.js';

export const ARCHER_REFRESH_KEY='actor-archer-registered';
export const ARCHER_REFRESH_DIR='assets/actors/heroes/base/archer-new/';
export const ARCHER_REFRESH_DIRECTIONS=Object.freeze(['e','se','s','sw','w','nw','n','ne']);
const SAMPLES=20,BASE=8,COMBAT=BASE+SAMPLES*16,COMBO=COMBAT+16*8,SKILL=COMBO+32*8;
const fields=['neck','chest','hips','rightHand','leftHand','rightFoot','leftFoot'];
const bytes=Uint8Array.from(atob(archerRefreshSockets),c=>c.charCodeAt(0));
const sockets=new DataView(bytes.buffer);
const frameIndex=(x,frames)=>Math.min(frames-1,Math.max(0,Math.floor((Number(x)||0)*frames)));

export const advanceArcherRefreshGait=advanceAssassinGait;
export function archerRefreshPose(direction,state,pose={},phase=0){
 const d=ARCHER_REFRESH_DIRECTIONS.indexOf(direction);
 if(d<0)return null;
 let f=d,bank='idle',gesture=null;
 if(state==='run'){
  const fast=(pose.joystickMagnitude??0)>.5, j=frameIndex(phase,SAMPLES);
  f=BASE+(d*2+Number(fast))*SAMPLES+j;
  bank=j<SAMPLES/2?'run-a':'run-b';
 }else if(state==='attack'){
  const shot=pose.basic?.archerShot;
  f=shot&&[0,1].includes(shot.variant)?COMBO+d*32+shot.variant*16+frameIndex((shot.frame??0)/16,16):COMBAT+d*16+frameIndex(pose.basic?.progress??pose.progress,16);
  bank='attack';
 }else if(state==='special'){
  const match=/^archer_(\d+)$/.exec(pose.skillId||'');
  const index=match?Number(match[1]):-1;
  const old=archerSkillPose(direction,pose.skillId,pose.progress);
  if(old&&index<15){f=SKILL+(d*15+index)*6+old.frame%6;gesture=old.gesture;bank='attack';}
 }
 const x=(k,i)=>sockets.getInt16(f*28+k*4+i*2,true)/4;
 return {key:ARCHER_REFRESH_KEY,frame:String(f),bank,gesture,
  baseline:120/128,pixelScale:2,
  anchors:Object.fromEntries(fields.map((n,k)=>[n,{x:x(k,0),y:x(k,1)}]))};
}
