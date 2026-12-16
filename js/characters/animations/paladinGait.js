import {paladinGaitFrames} from './paladinGaitFrames.js';
import {advanceAssassinGait} from './assassinElfGait.js';
export const PALADIN_GAIT_KEY='actor-paladin-gait';
export const PALADIN_GAIT_DIR='assets/actors/heroes/base/paladin-gait/';
export const PALADIN_DIRECTIONS=Object.freeze(['e','se','s','sw','w','nw','n','ne']);
const FIELDS=['head','neck','hips','rightShoulder','leftShoulder','rightElbow','leftElbow','rightHand','leftHand','rightHip','leftHip','rightKnee','leftKnee','rightFoot','leftFoot','rightAnkle','leftAnkle'];
const frames=new DataView(Uint8Array.from(atob(paladinGaitFrames),c=>c.charCodeAt(0)).buffer);
const N=40,AUTO=12,G0=8+8*3*AUTO;
const clamp=t=>Math.max(0,Math.min(1,t));
const ease=t=>{t=clamp(t);return t*t*(3-2*t);};
const yaw=Math.PI/4;
const wrap=t=>((t%1)+1)%1;
export const paladinGaitPace=n=>n>.5?'run':'walk';
export const advancePaladinGait=advanceAssassinGait;

export function paladinGaitPose(direction,state,phase,pace,pose,scale){
 const d=PALADIN_DIRECTIONS.indexOf(direction);
 if(d<0)return null;
 let art=d,bank='idle',bladeAngle,shieldAngle;
 if(state==='run'&&pace){
  const n=Math.floor(wrap(phase)*N);
  art=G0+(d*2+Number(pace==='run'))*N+n;
  bank=n<N/2?'run-a':'run-b';
 }else if(state==='attack'){
  const i=((Math.trunc(pose?.index??0)%3)+3)%3;
  const impact=Math.max(.15,Math.min(.9,pose.impactAt??.63)),p=clamp(pose.progress??0);
  const t=p<=impact?p/impact*.64:.64+(p-impact)/(1-impact)*.36;
  art=8+(d*3+i)*AUTO+Math.round(t*(AUTO-1));bank='attack';
  // The expanded arcs keep the original contact and recovery timings.
  const wind=ease(t/.32),cut=ease((t-.32)/.32),rest=1-ease((t-.68)/.31);
  const aim=d*yaw,side=Math.cos(aim)<0?-1:1;
  const [low,high]=[1.02,-1.60];
  if(i<2){
   const start=i===0?low:high,end=i===0?high:low;
   bladeAngle=aim+side*(start*wind+(end-start)*cut)*rest;
  }else{
   bladeAngle=aim+side*.47;
   shieldAngle=side*(-.56*wind+1.02*cut)*rest;
  }
 }
 const anchors=Object.fromEntries(FIELDS.map((key,i)=>{
  const at=(art*FIELDS.length+i)*4;
  return [key,{x:frames.getInt16(at,true)*scale/4,y:frames.getInt16(at+2,true)*scale/4}];
 }));
 anchors.chest={x:(anchors.neck.x+anchors.hips.x)/2,y:(anchors.neck.y+anchors.hips.y)/2};
 return {key:PALADIN_GAIT_KEY,frame:String(art),bank,direction,baseline:246/262,nativeBaseline:246/256,anchors,bladeAngle,shieldAngle};
}
