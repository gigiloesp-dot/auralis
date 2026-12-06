import {cannoneerHingedFrames} from './cannoneerHingedFrames.js';
import {cannoneerGaitFrames} from './cannoneerGaitFrames.js';
import {advanceAssassinGait} from './assassinElfGait.js';
export const CANNONEER_GAIT_KEY='actor-cannoneer-gait';
export const CANNONEER_GAIT_DIR='assets/actors/heroes/base/cannoneer-gait/';
export const CANNONEER_DIRECTIONS=Object.freeze(['e','se','s','sw','w','nw','n','ne']);
const FIELDS=['head','neck','hips','rightShoulder','leftShoulder','rightElbow','leftElbow','rightHand','leftHand','rightHip','leftHip','rightKnee','leftKnee','rightFoot','leftFoot','rightAnkle','leftAnkle','muzzle'];
export const CANNONEER_BARE_FRAMES=12,CANNONEER_ARMED_FRAMES=20,CANNONEER_SHOT_FRAMES=16;
const ARMED_IDLE=8+16*CANNONEER_BARE_FRAMES;
const SHOT_IDLE=ARMED_IDLE+8+16*CANNONEER_ARMED_FRAMES;
export const CANNONEER_HINGED_SHOT_START=SHOT_IDLE+8*CANNONEER_SHOT_FRAMES;
const view=data=>new DataView(Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer);
const gaitData=view(cannoneerGaitFrames),hingeData=view(cannoneerHingedFrames);
const wrap=t=>((t%1)+1)%1;
const clamp=t=>Math.max(0,Math.min(1,t));
export const cannoneerGaitPace=n=>n>.5?'run':'walk';
export const advanceCannoneerGait=advanceAssassinGait;
const cached=new Map();
function art(frame,bank,scale){
 const id=frame+':'+scale,previous=cached.get(id);
 if(previous)return previous;
 const anchors=Object.fromEntries(FIELDS.map((k,i)=>{
  const hinged=frame>=CANNONEER_HINGED_SHOT_START,data=hinged?hingeData:gaitData;
  const at=((hinged?frame-CANNONEER_HINGED_SHOT_START:frame)*FIELDS.length+i)*4;
  return [k,{x:data.getInt16(at,true)*scale/4,y:data.getInt16(at+2,true)*scale/4}];
 }));
 anchors.chest={x:(anchors.neck.x+anchors.hips.x)/2,y:(anchors.neck.y+anchors.hips.y)/2};
 const draw={key:CANNONEER_GAIT_KEY,frame:String(frame),bank,baseline:246/262,nativeBaseline:246/256,anchors,muzzle:anchors.muzzle,pixelScale:2};
 cached.set(id,draw);return draw;
}
export function cannoneerGaitPose(direction,pace,phase,scale,armed=false){
 const d=CANNONEER_DIRECTIONS.indexOf(direction);
 if(d<0)return null;
 const n=armed?CANNONEER_ARMED_FRAMES:CANNONEER_BARE_FRAMES,step=Math.floor(wrap(phase)*n);
 const start=armed?ARMED_IDLE:0;
 const frame=start+(pace?8+(d*2+Number(pace==='run'))*n+step:d);
 return art(frame,pace?step<n/2?'run-a':'run-b':'idle',scale);
}
export function cannoneerShotSample(progress,impact){
 const p=clamp(Number.isFinite(progress)?progress:0),at=Math.max(.01,Math.min(.99,impact??.64));
 // Preparation and impact stay at the tucked pose. The existing torso
 // recoil starts on the next visual frame, without moving the feet.
 return p<=at?Math.round(p/at*7):Math.min(15,8+Math.floor((p-at)/(1-at)*8));
}
export function cannoneerShotPose(direction,progress,impact,scale){
 const d=CANNONEER_DIRECTIONS.indexOf(direction);
 if(d<0)return null;
 return art(CANNONEER_HINGED_SHOT_START+d*CANNONEER_SHOT_FRAMES+cannoneerShotSample(progress,impact),'attack',scale);
}

export function cannoneerGaitWardrobePage(drawn,pace,scale,armed){
 const index=Number(drawn.frame);
 const start=drawn.bank==='attack'?CANNONEER_HINGED_SHOT_START:pace?(armed?ARMED_IDLE:0)+8:index;
 const length=drawn.bank==='attack'?CANNONEER_SHOT_FRAMES:pace?(armed?CANNONEER_ARMED_FRAMES:CANNONEER_BARE_FRAMES):1;
 const local=(index-start)%length;
 const first=index-local%4;
 return Array.from({length:Math.min(4,length-local+local%4)},(_,i)=>art(first+i,drawn.bank,scale));
}
