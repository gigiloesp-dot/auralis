import {archerGroundProjection,wrapPhase} from './archerFootPlant.js';
import {APPROVED_ARCHER_CELL,APPROVED_ARCHER_STEP} from './approvedArcherRun.js';
import {sideAnchors,verticalAnchors} from './archerGaitAtlasData.js';

export const ARCHER_GAIT_CELL=APPROVED_ARCHER_CELL;
export const ARCHER_SIDE_GAIT='actor-archer-side-smooth';
export const ARCHER_VERTICAL_GAIT='actor-archer-vertical-gaits';
export const ARCHER_GAIT_SHEETS=Object.freeze({
 [ARCHER_SIDE_GAIT]:'assets/actors/heroes/base/archer-side-smooth.webp',
 [ARCHER_VERTICAL_GAIT]:'assets/actors/heroes/base/archer-vertical-gaits.webp'
});
const names=['neck','chest','hips','rightHand','leftHand','rightFoot','leftFoot'];
const lateral=d=>d==='e'||d==='w';
export const archerGaitTexture=d=>lateral(d)?ARCHER_SIDE_GAIT:d==='n'||d==='s'?ARCHER_VERTICAL_GAIT:null;
export const archerGaitPace=magnitude=>magnitude>.5?'run':'walk';
export function advanceArcherGait(phase,direction,pace,distance,angle){
 const delta=archerGroundProjection(angle,Math.max(0,distance));
 return wrapPhase(phase+(lateral(direction)?Math.abs(delta.x)/(2*APPROVED_ARCHER_STEP):Math.abs(delta.y)/(pace==='run'?52:48)));
}
export function archerGaitPose(direction,pace,phase,entryScale){
 const key=archerGaitTexture(direction);
 if(!key)return null;
 const cycle=wrapPhase(phase),flipX=direction==='w',sign=flipX?-1:1;
 const step=Math.floor(cycle*2);
 let frame,points,originX=0,toe;
 if(lateral(direction)){
  frame=Math.floor(cycle*64);
  points=sideAnchors[frame];
  // The atlas bakes the portrait stabilization and the sampled foot pin.
  // Correct by the residual only, below one screen pixel, between samples.
  const stride=cycle*2-step;
  originX=sign*APPROVED_ARCHER_STEP*(frame/32-step-stride);
  toe={x:sign*APPROVED_ARCHER_STEP*(.5-stride)/entryScale,y:0,planted:true};
 }else{
  frame=(pace==='run'?16:0)+(direction==='s'?8:0)+Math.floor(cycle*8);
  points=verticalAnchors[frame];
  const i=points[11]>points[13]?10:12;
  toe={x:points[i],y:0,planted:true};
 }
 const anchors=Object.fromEntries(names.map((name,i)=>[name,{x:points[2*i]*sign+originX/entryScale,y:points[2*i+1]}]));
 return {key,frame,flipX,originX,baseline:224/256,pixelScale:.82,sourceBank:step?'run-b':'run-a',anchors,toes:[toe]};
}
