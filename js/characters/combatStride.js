import {ARCHER_SIDE_PACE_FACTOR,heroScreenPaceFactor} from '../input/heroJoystickScale.js';

const TAU=Math.PI*2,OCTANT=Math.PI/4;
const DIRECTIONS=Object.freeze(['e','se','s','sw','w','nw','n','ne']);
const HEIGHT=Object.freeze({cannoneer:62,warrior:80,archer:80,assassin:80,mage:82,paladin:82});
const wrap=n=>((n%1)+1)%1;
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const ys=points=>points.map(a=>a?.y).filter(Number.isFinite);

// Body-space seam only; never use this to crop the weapon/shield root.
// The upper frame owns both arms. Reserve the lower edge of the hand/elbow
// silhouette before requesting a split, even if it dips below the pelvis.
export function combatStrideSeam(classId,anchors={},direction='s'){
 const height=HEIGHT[classId]??80;
 const hips=ys([anchors.hips,anchors.leftHip,anchors.rightHip]);
 if(!hips.length)return null;
 const hip=Math.max(...hips),knees=ys([anchors.leftKnee,anchors.rightKnee]);
 const ankles=ys([anchors.leftAnkle,anchors.rightAnkle]);
 const feet=ys([anchors.leftFoot,anchors.rightFoot]);
 const maxBelowHips=hip+height*.31;
 let ceiling=Math.min(knees.length?Math.min(...knees)+height*.073:maxBelowHips,maxBelowHips);
 if(ankles.length)ceiling=Math.min(ceiling,Math.min(...ankles)-height*.10);
 if(feet.length)ceiling=Math.min(ceiling,Math.min(...feet)-height*.14);
 const handMargin=height*(direction==='e'||direction==='w' ? .060 : .050);
 const reserve=[
  hip+height*(classId==='cannoneer' ? .060 : .046),
  ...ys([anchors.leftHand,anchors.rightHand]).map(y=>y+handMargin),
  ...ys([anchors.leftElbow,anchors.rightElbow]).map(y=>y+height*.047),
  ...[anchors.protectedBottom].filter(Number.isFinite),
 ];
 const seam=Math.max(...reserve);
 return seam<=ceiling?seam:null;
}

// Phaser's trim offset is handled by setCrop. Coordinates supplied to it
// are in the untrimmed source, which is not the frame's cutHeight.
export function combatStrideCropY(sprite,seamY){
 const h=sprite?.frame?.realHeight,scale=sprite?.scaleY;
 if(!Number.isFinite(seamY)||!Number.isFinite(h)||!Number.isFinite(scale)||scale<=0)return null;
 const y=(sprite.originY??.5)*h+(seamY-(sprite.y??0))/scale;
 return Number.isFinite(y)?clamp(y,0,h):null;
}

// Screen angles in radians; distance is actual joystick displacement in
// world units, after collisions, with no second dt or animation-speed factor.
export function advanceCombatStride(previous,{classId='archer',distance=0,travelAngle,aimAngle,joystickMagnitude=0}={}){
 const travel=Number.isFinite(travelAngle)?travelAngle:previous?.travelAngle??0;
 const aim=Number.isFinite(aimAngle)?aimAngle:travel;
 const delta=Math.atan2(Math.sin(travel-aim),Math.cos(travel-aim));
 const pace=joystickMagnitude>.5?'run':'walk';
 const rear=Math.abs(delta)>=3*OCTANT;
 const mode=rear?'backpedal':Math.abs(delta)>OCTANT?'strafe':'forward';
 const angle=rear?travel+(delta>0?-Math.PI:Math.PI):travel;
 const direction=DIRECTIONS[((Math.round(angle/OCTANT)%8)+8)%8];
 const active=Number.isFinite(distance)&&distance>.001;
 const prior=Number.isFinite(previous?.phase)?previous.phase:0;
 const step=pace==='run'?72:52;
 const factor=classId==='warrior'?1:ARCHER_SIDE_PACE_FACTOR/heroScreenPaceFactor(classId,Math.cos(travel),Math.sin(travel));
 const phase=wrap(prior+(active?distance*factor/step*(rear?-1:1):0));
 return {phase,pace,direction,angle:((angle%TAU)+TAU)%TAU,travelAngle:travel,mode,active};
}
