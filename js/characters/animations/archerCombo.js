import {archerComboAnchors} from './archerComboAtlasData.js';

export const ARCHER_COMBO_KEY='actor-archer-three-shot';
export const ARCHER_COMBO_URL='assets/actors/heroes/base/archer-three-shot.webp';
export const ARCHER_COMBO_CELL=Object.freeze({frameWidth:132,frameHeight:156});
const RELEASE_FRAME=10, LAST_FRAME=15, STRIDE=16;
const banks={e:0,w:0,n:1,s:2,ne:3,nw:3,se:4,sw:4};
const names=['neck','chest','hips','rightHand','leftHand','rightFoot','leftFoot'];
const clamp=n=>Math.max(0,Math.min(1,n));
const ease=n=>n*n*(3-2*n);

// Align the approved motion's contact keyframe to the existing damage marker.
// Pose artwork cannot schedule another arrow or move the world-space hero.
export function archerComboMotion(shape,progress,impact){
 if(shape!=='backstep'&&shape!=='folded-knee')return null;
 const pre=progress<impact;
 const position=pre?RELEASE_FRAME*progress/impact:
  RELEASE_FRAME+(LAST_FRAME-RELEASE_FRAME)*(progress-impact)/(1-impact);
 const start=impact*(shape==='backstep'?.22:.21);
 return {
  variant:shape==='backstep'?0:1,
  frame:Math.max(0,Math.min(LAST_FRAME,Math.floor(position+1e-8))),
  draw:pre?.78*ease(clamp((progress-start)/(impact-start))):0,
  hasArrow:progress>=start&&pre,
 };
}

export function archerComboPose(direction,shot){
 if(!Object.hasOwn(banks,direction)||!shot)return null;
 const frame=banks[direction]*2*STRIDE+shot.variant*STRIDE+shot.frame;
 const points=archerComboAnchors[frame],flipX=direction.endsWith('w');
 if(!points)return null;
 const anchors=Object.fromEntries(names.map((name,i)=>{
  const j=flipX&&i>=5?(i===5?6:5):i;
  return [name,{x:points[2*j]*(flipX?-1:1),y:points[2*j+1]}];
 }));
 return {key:ARCHER_COMBO_KEY,frame,anchors,flipX,baseline:186/208,pixelScale:4/3,sourceBank:'attack'};
}
