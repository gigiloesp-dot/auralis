import {mageComboFrames} from './mageComboFrames.js';
import {MAGE_DIRECTIONS} from './mageGait.js';
export const MAGE_COMBO_KEY='actor-mage-combo';
export const MAGE_COMBO_DIR='assets/actors/heroes/base/mage-combo/';
export const MAGE_CAST_FIELDS=['head','neck','hips','rightShoulder','leftShoulder','rightElbow','leftElbow','rightHand','leftHand','rightHip','leftHip','rightKnee','leftKnee','rightFoot','leftFoot','rightAnkle','leftAnkle'];
export const castView=bytes=>new DataView(Uint8Array.from(atob(bytes),c=>c.charCodeAt(0)).buffer);
const frames=castView(mageComboFrames);
const clamp=t=>Math.max(0,Math.min(1,t));
export function readMageCastFrame(data,frame,scale){
 const base=frame*(MAGE_CAST_FIELDS.length*4+2);
 const anchors=Object.fromEntries(MAGE_CAST_FIELDS.map((key,i)=>{
  const at=base+i*4;return [key,{x:data.getInt16(at,true)*scale/4,y:data.getInt16(at+2,true)*scale/4}];
 }));
 anchors.chest={x:(anchors.neck.x+anchors.hips.x)/2,y:(anchors.neck.y+anchors.hips.y)/2};
 return {anchors,staffAngle:data.getInt16(base+MAGE_CAST_FIELDS.length*4,true)/8192};
}
export function mageComboPose(direction,pose,scale){
 const d=MAGE_DIRECTIONS.indexOf(direction);
 if(d<0)return null;
 const n=((Math.trunc(pose?.index??0)%3)+3)%3;
 const hit=Math.max(.15,Math.min(.9,pose.impactAt??.63)),p=clamp(pose.progress??0);
 const step=p<=hit?Math.round(p/hit*7):7+Math.round((p-hit)/(1-hit)*4);
 const frame=(d*3+n)*12+step;
 return {key:MAGE_COMBO_KEY,frame:String(frame),baseline:246/262,bank:'attack',...readMageCastFrame(frames,frame,scale),move:n,freeHand:n===2};
}
