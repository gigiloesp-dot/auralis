import {archerGroundProjection,wrapPhase} from './archerFootPlant.js';
export const APPROVED_ARCHER_RUN_KEY='actor-archer-approved-side-run';
export const APPROVED_ARCHER_RUN_URL='assets/actors/heroes/base/archer-side-run.webp';
export const APPROVED_ARCHER_CELL=Object.freeze({frameWidth:192,frameHeight:256});
export const APPROVED_ARCHER_STEP=36;
const nativeScale=.5*.82;
const rows=[
 // Foot baseline and stance-pad location captured directly from the approved
 // drawings. Remaining pairs are neck, chest, hips, near/far hands and feet.
 [477,293, 230,123,232,174,205,256, 200,264,292,226, 293,477,109,472],
 [478,220, 227,121,229,174,197,253, 250,243,269,225, 220,478,144,447],
 [478,204, 229,121,228,174,198,251, 216,259,268,211, 204,478,158,453],
 [475,120, 221,121,220,173,184,250, 262,212,253,218, 120,475,222,433],
 [476,295, 229,122,230,174,204,255, 279,224,269,231, 110,469,295,476],
 [480,220, 228,122,230,174,200,253, 258,239,271,224, 144,447,220,480],
 [480,206, 230,122,230,175,199,251, 217,260,271,214, 154,453,206,480],
 [476,125, 222,121,219,173,187,250, 238,241,269,201, 224,432,125,476]
];
const names=['neck','chest','hips','rightHand','leftHand','rightFoot','leftFoot'];
export const approvedArcherDirection=direction=>direction==='e'||direction==='w';
export function advanceApprovedArcherRun(phase,distance,angle){
 const along=Math.abs(archerGroundProjection(angle,Math.max(0,distance)).x);
 return wrapPhase(phase+along/(2*APPROVED_ARCHER_STEP));
}
export function approvedArcherRunPose(direction,phase,entryScale){
 if(!approvedArcherDirection(direction))return null;
 const cycle=wrapPhase(phase)*2,step=Math.floor(cycle),progress=cycle-step,sign=direction==='e'?1:-1;
 const wanted=APPROVED_ARCHER_STEP*(.5-progress);
 // Select the nearest painted stance position, not eight equally timed
 // stills with different ground registration. Then compensate only the
 // small known residual so the support foot stays fixed on horizontal ground.
 let index=step*4,error=Infinity;
 for(let i=step*4;i<step*4+4;i++){
  const diff=Math.abs((rows[i][1]-192)*nativeScale*entryScale-wanted);
  if(diff<error){index=i;error=diff;}
 }
 const [base,support,...points]=rows[index],originX=sign*(wanted-(support-192)*nativeScale*entryScale);
 const anchors=Object.fromEntries(names.map((name,i)=>[name,{
  x:sign*(points[i*2]-192)*nativeScale+originX/entryScale,y:(points[i*2+1]-base)*nativeScale
 }]));
 return {key:APPROVED_ARCHER_RUN_KEY,frame:index,flipX:sign<0,originX,
  baseline:base/512,pixelScale:.82,sourceBank:step?'run-b':'run-a',anchors,
  toes:[{x:sign*wanted/entryScale,y:0,planted:true}]};
}
