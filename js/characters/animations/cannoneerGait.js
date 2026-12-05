import {cannoneerGaitFrames} from './cannoneerGaitFrames.js';
import {advanceAssassinGait} from './assassinElfGait.js';
export const CANNONEER_GAIT_KEY='actor-cannoneer-gait';
export const CANNONEER_GAIT_DIR='assets/actors/heroes/base/cannoneer-gait/';
export const CANNONEER_DIRECTIONS=Object.freeze(['e','se','s','sw','w','nw','n','ne']);
const FIELDS=['head','neck','hips','rightShoulder','leftShoulder','rightElbow','leftElbow','rightHand','leftHand','rightHip','leftHip','rightKnee','leftKnee','rightFoot','leftFoot','rightAnkle','leftAnkle'];
const data=new DataView(Uint8Array.from(atob(cannoneerGaitFrames),c=>c.charCodeAt(0)).buffer);
const N=40;
const wrap=t=>((t%1)+1)%1;
export const cannoneerGaitPace=n=>n>.5?'run':'walk';
export const advanceCannoneerGait=advanceAssassinGait;
export function cannoneerGaitPose(direction,pace,phase,scale){
 const d=CANNONEER_DIRECTIONS.indexOf(direction);
 if(d<0)return null;
 const n=pace?Math.floor(wrap(phase)*N):0,frame=pace?8+(d*2+Number(pace==='run'))*N+n:d;
 const anchors=Object.fromEntries(FIELDS.map((k,i)=>{
  const at=(frame*FIELDS.length+i)*4;
  return [k,{x:data.getInt16(at,true)*scale/4,y:data.getInt16(at+2,true)*scale/4}];
 }));
 anchors.chest={x:(anchors.neck.x+anchors.hips.x)/2,y:(anchors.neck.y+anchors.hips.y)/2};
 return {key:CANNONEER_GAIT_KEY,frame:String(frame),bank:pace?n<N/2?'run-a':'run-b':'idle',baseline:246/262,nativeBaseline:246/256,anchors};
}
export const CANNONEER_PREVIOUS_ATTACK_KEY='actor-cannoneer-previous-casts';
export const CANNONEER_PREVIOUS_ATTACK_DIR='assets/actors/heroes/base/cannoneer-previous-casts';
