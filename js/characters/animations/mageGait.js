import {mageGaitFrames} from './mageGaitFrames.js';
import {advanceAssassinGait} from './assassinElfGait.js';
export const MAGE_GAIT_KEY='actor-mage-gait';
export const MAGE_GAIT_DIR='assets/actors/heroes/base/mage-gait/';
export const MAGE_PREVIOUS_CASTS=Object.freeze({
 key:'actor-mage-previous-casts',textureURL:'assets/actors/heroes/base/mage-previous-casts.webp',
 atlasURL:'assets/actors/heroes/base/mage-previous-casts.json', scale:82/216, baseline:226/256,
});
export const MAGE_DIRECTIONS=Object.freeze(['e','se','s','sw','w','nw','n','ne']);
const FIELDS=['head','neck','hips','rightShoulder','leftShoulder','rightElbow','leftElbow','rightHand','leftHand','rightHip','leftHip','rightKnee','leftKnee','rightFoot','leftFoot','rightAnkle','leftAnkle'];
const data=new DataView(Uint8Array.from(atob(mageGaitFrames),c=>c.charCodeAt(0)).buffer);
const N=40;
const wrap=t=>((t%1)+1)%1;
export const mageGaitPace=n=>n>.5?'run':'walk';
export const advanceMageGait=advanceAssassinGait;
export function mageGaitPose(direction,pace,phase,scale){
 const d=MAGE_DIRECTIONS.indexOf(direction);
 if(d<0)return null;
 const n=pace?Math.floor(wrap(phase)*N):0,frame=pace?8+(d*2+Number(pace==='run'))*N+n:d;
 const anchors=Object.fromEntries(FIELDS.map((k,i)=>{
  const at=(frame*FIELDS.length+i)*4;
  return [k,{x:data.getInt16(at,true)*scale/4,y:data.getInt16(at+2,true)*scale/4}];
 }));
 anchors.chest={x:(anchors.neck.x+anchors.hips.x)/2,y:(anchors.neck.y+anchors.hips.y)/2};
 return {key:MAGE_GAIT_KEY,frame:String(frame),bank:pace?n<N/2?'run-a':'run-b':'idle',baseline:246/262,nativeBaseline:246/256,anchors};
}
