import {sideWalkAnchors} from './archerSideWalkData.js';
import {highKneeAnchors} from './archerHighKneeData.js';
import {archerGroundProjection,wrapPhase} from './archerFootPlant.js';
import {APPROVED_ARCHER_CELL,APPROVED_ARCHER_STEP} from './approvedArcherRun.js';
import {diagonalAnchors} from './archerDiagonalAtlasData.js';
import {verticalAnchors} from './archerGaitAtlasData.js';

export const ARCHER_GAIT_CELL=APPROVED_ARCHER_CELL;
export const ARCHER_SIDE_GAIT='actor-archer-side-smooth';
export const ARCHER_SIDE_WALK_STEP=26;
export const ARCHER_SIDE_RUN='actor-archer-side-lean';
export const ARCHER_VERTICAL_GAIT='actor-archer-vertical-gaits';
export const ARCHER_DIAGONAL_GAIT='actor-archer-diagonal-gaits';
export const ARCHER_GAIT_SHEETS=Object.freeze({
 [ARCHER_SIDE_GAIT]:'assets/actors/heroes/base/archer-side-walk-natural.webp',
 [ARCHER_SIDE_RUN]:'assets/actors/heroes/base/archer-side-high-knee.webp',
 [ARCHER_VERTICAL_GAIT]:'assets/actors/heroes/base/archer-vertical-gaits.webp',
 [ARCHER_DIAGONAL_GAIT]:'assets/actors/heroes/base/archer-diagonal-gaits.webp'
});
const names=['neck','chest','hips','rightHand','leftHand','rightFoot','leftFoot'];
const lateral=d=>d==='e'||d==='w';
const diagonal=d=>d==='ne'||d==='nw'||d==='se'||d==='sw';
export const archerGaitTexture=(d,pace)=>lateral(d)?pace==='run'?ARCHER_SIDE_RUN:ARCHER_SIDE_GAIT:d==='n'||d==='s'?ARCHER_VERTICAL_GAIT:diagonal(d)?ARCHER_DIAGONAL_GAIT:null;
export const archerGaitPace=magnitude=>magnitude>.5?'run':'walk';
export function advanceArcherGait(phase,direction,pace,distance,angle){
 const delta=archerGroundProjection(angle,Math.max(0,distance));
 if(diagonal(direction))return wrapPhase(phase+Math.hypot(delta.x,delta.y)/(pace==='run'?68:64));
 return wrapPhase(phase+(lateral(direction)?Math.abs(delta.x)/(2*(pace==='run'?APPROVED_ARCHER_STEP:ARCHER_SIDE_WALK_STEP)):Math.abs(delta.y)/(pace==='run'?52:48)));
}
export function archerGaitPose(direction,pace,phase,entryScale){
 const key=archerGaitTexture(direction,pace);
 if(!key)return null;
 const cycle=wrapPhase(phase),flipX=direction==='w'||direction==='nw'||direction==='sw',sign=flipX?-1:1;
 const step=Math.floor(cycle*2);
 let frame,points,originX=0,toe;
 if(lateral(direction)){
  frame=Math.floor(cycle*64);
  points=(key===ARCHER_SIDE_RUN?highKneeAnchors:sideWalkAnchors)[frame];
  // The atlas bakes the portrait stabilization and the sampled foot pin.
  // Correct by the residual only, below one screen pixel, between samples.
  const stride=cycle*2-step;
  const fast=key===ARCHER_SIDE_RUN,length=fast?APPROVED_ARCHER_STEP:ARCHER_SIDE_WALK_STEP;
  originX=sign*length*(frame/32-step-stride);
  // The exact approved painted reach poses include a small flight phase.
  // Align the planted portions behind the centered torso.
  const bias=(fast?22:4)*.82;
  toe={x:sign*(length*(.5-stride)/entryScale-bias),y:0,planted:!fast||frame%32<24};
 }else if(diagonal(direction)){
  // Front and rear three-quarter banks are distinct paintings; their left-facing
  // views use the exact mirrors shown in the approved comparison.
  frame=(pace==='run'?16:0)+(direction[0]==='s'?8:0)+Math.floor(cycle*8);
  points=diagonalAnchors[frame];
  const i=points[11]>points[13]?10:12;
  toe={x:points[i]*sign,y:0,planted:true};
 }else{
  frame=(pace==='run'?16:0)+(direction==='s'?8:0)+Math.floor(cycle*8);
  points=verticalAnchors[frame];
  const i=points[11]>points[13]?10:12;
  toe={x:points[i],y:0,planted:true};
 }
 const anchors=Object.fromEntries(names.map((name,i)=>{
  // Mirror the art and exchange the anatomical sockets, so the carried bow
  // stays on the left hand rather than changing hands when turning.
  const j=flipX&&diagonal(direction)&&i>=3?(i%2===1?i+1:i-1):i;
  const y=points[2*j+1];
  return [name,{x:points[2*j]*sign+originX/entryScale,y}];
 }));
 return {key,frame,flipX,originX,baseline:224/256,pixelScale:.82,sourceBank:step?'run-b':'run-a',anchors,toes:[toe]};
}
