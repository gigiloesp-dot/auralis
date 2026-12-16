import {crouchAnchors} from './archerCrouchData.js';

export const ARCHER_CROUCH_KEY='actor-archer-crouch-shot';
export const ARCHER_CROUCH_URL='assets/actors/heroes/base/archer-crouch-shot.webp';
export const ARCHER_CROUCH_CELL=Object.freeze({frameWidth:192,frameHeight:256});
const names=['neck','chest','hips','rightHand','leftHand','rightFoot','leftFoot'];
const banks={e:0,w:0,n:1,s:2,ne:3,nw:3,se:4,sw:4};
export function archerCrouchPose(direction,crouch){
 const bank=banks[direction];
 if(!Number.isInteger(bank)||!crouch)return null;
 const frame=bank*4+crouch.frame,points=crouchAnchors[frame],flipX=direction.endsWith('w');
 const anchors=Object.fromEntries(names.map((name,i)=>{
  // Preserve the actual bow-hand role when using the mirrored side/diagonal pose.
  const j=flipX&&i>=5?(i===5?6:5):i;
  return [name,{x:points[2*j]*(flipX?-1:1),y:points[2*j+1]}];
 }));
 return {key:ARCHER_CROUCH_KEY,frame,anchors,flipX,baseline:224/256,pixelScale:.82,sourceBank:'attack'};
}
