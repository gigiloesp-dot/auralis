import {swordsmanData} from './swordsmanFrames.js';
export const SWORDSMAN_TEXTURE='actor-swordsman-registered';
export const SWORDSMAN_DIR='assets/actors/heroes/base/swordsman/';
export const SWORDSMAN_DIRECTIONS=['e','se','s','sw','w','nw','n','ne'];
const samples=40;
const baselines=[248,247,247,247,248,247,246,247];
const fields=['head','neck','hips','rightShoulder','leftShoulder','rightElbow','leftElbow','rightHand','leftHand','rightHip','leftHip','rightKnee','leftKnee','rightFoot','leftFoot','rightAnkle','leftAnkle'];
const bytes=Uint8Array.from(atob(swordsmanData),c=>c.charCodeAt(0));
const sockets=new DataView(bytes.buffer);
const wrap=p=>((p%1)+1)%1;
export const swordsmanPace=magnitude=>magnitude>.5?'run':'walk';
export function advanceSwordsman(phase,pace,distance){
 // Same two contact distances as the approved animation.
 return wrap(phase+Math.max(0,distance)/(pace==='run'?72:52));
}
export function swordsmanPose(direction,bank,pace,phase,scale){
 const d=SWORDSMAN_DIRECTIONS.indexOf(direction);
 if(d<0)return null;
 const n=Math.floor(wrap(phase)*samples);
 const frame=pace?16+(2*d+Number(pace==='run'))*samples+n:bank==='attack'?8+d:d;
 const a=Object.fromEntries(fields.map((key,i)=>{
  const at=(frame*fields.length+i)*4;
  return [key,{x:sockets.getInt16(at,true)*scale/4,y:sockets.getInt16(at+2,true)*scale/4}];
 }));
 a.chest={x:(a.neck.x+a.hips.x)/2,y:(a.neck.y+a.hips.y)/2};
 return {key:SWORDSMAN_TEXTURE,frame:String(frame),baseline:baselines[d]/262,nativeBaseline:baselines[d]/256,
  bank:pace?(n<samples/2?'run-a':'run-b'):bank,anchors:a};
}
