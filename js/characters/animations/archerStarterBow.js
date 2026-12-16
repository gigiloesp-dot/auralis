import {archerStarterBowData as orientations} from './archerStarterBowData.js';

export const STARTER_BOW_ID='weapon_archer_0';
export const STARTER_BOW_KEY='actor-archer-starter-bow-a';
export const STARTER_BOW_URL='assets/actors/heroes/base/archer-starter-bow-a.webp';
export const STARTER_BOW_CELL=Object.freeze({frameWidth:128,frameHeight:128});
export const ARCHER_BOW_LIMB_LENGTH=1.22;
const rows=['e','se','s','sw','w','nw','n','ne'];
const rearRight=new Set(['w','nw','sw']),rearLeft=new Set(['e','ne','se']);
const clamp=(n,lo=0,hi=1)=>Math.min(hi,Math.max(lo,n));
const ease=t=>t*t*(3-2*t);
const mix=(a,b,t)=>a+(b-a)*t;
const phaseOf=phase=>Number.isFinite(phase)?((phase%1)+1)%1:0;

// Use the original wooden arc, turned into the same carrying pose in every
// direction. The two extra atlas cells leave the painted fist in front of
// the handle. Foreshorten towards/away from the camera rather than standing
// the whole bow up across her face.
const carryProfiles={
 e:[1,.87,-.085],se:[1,.72,-.06],s:[1,.50,0],sw:[-1,.72,.06],
 w:[-1,.87,.085],nw:[-1,.72,.06],n:[-1,.50,0],ne:[1,.72,-.06]
};
const carryFrame=(direction,grip,scale,phase,moving,racing)=>{
 const [side,depth,lean]=carryProfiles[direction],view=side>0?'e':'w';
 // Lengthen on the limb axis, around the exact original right-hand grip.
 const scaleX=scale*depth*ARCHER_BOW_LIMB_LENGTH,scaleY=scale*.82;
 const [x0,y0,x1,y1]=orientations[view].tips[0];
 const tips=[[x0*scaleX,y0*scaleY],[x1*scaleX,y1*scaleY]];
 const motion=moving?Math.sin(phase*Math.PI*2)*(racing?.045:.028):0;
 return {
  frame:side>0?88:89, hand:'rightHand', grip, scale, scaleX, scaleY,
  rotation:lean+motion, tips, nock:[(tips[0][0]+tips[1][0])*.5,(tips[0][1]+tips[1][1])*.5],
  rear:rearRight.has(direction), showString:true, stringWidth:.68, hasArrow:false, carry:true
 };
};

export function starterBowPose({direction,state,gait,anchors,scale,basic,gesture,registered=false}){
 const row=rows.indexOf(direction);
 if(row<0)return null;
 const data=orientations[direction],phase=phaseOf(gait?.phase),racing=state==='run'&&gait?.pace==='run';
 const walking=state==='run'&&gait?.pace==='walk',shooting=state==='attack'||!!gesture;
 if(registered&&!shooting&&(state==='idle'||racing||walking)){
  return carryFrame(direction,anchors.rightHand,scale,phase,racing||walking,racing);
 }
 const hand=(registered?!shooting:racing)?'rightHand':'leftHand';
 let grip=anchors[hand],gallery=8;
 if(racing||walking){
  const samples=data[racing?'run':'walk'];
  // Painted body and grip use exactly the same discretized phase.
  const [x,y]=samples[Math.min(samples.length-1,Math.floor(phase*samples.length))];
  if(!registered)grip={x:x*scale+(gait.originX||0),y:y*scale};
  if(racing){
   const t=phase*data.lifts.length,i=Math.floor(t);
   gallery=Math.round(7*mix(data.lifts[i],data.lifts[(i+1)%data.lifts.length],t-i));
  }else gallery=registered?Math.round(7*(data.lifts[Math.floor(phase*data.lifts.length)]??0)):9;
 }else if(shooting)gallery=10;
 else if(state==='idle'){
  const [x,y]=data.idle[0];if(!registered)grip={x:x*scale,y:y*scale};
 }
 const draw=gesture?gesture.pull:shooting&&basic&&basic.progress<basic.impact?
  basic.archerShot?clamp(basic.archerShot.draw/.78):ease(clamp((basic.progress-.21)/(basic.impact-.21))):0;
 const hasArrow=shooting&&basic&&(basic.archerShot?basic.archerShot.hasArrow:basic.progress>.20&&basic.progress<basic.impact);
 const [u0,v0,u1,v1]=data.tips[gallery];
 const sideways=Math.abs(u1-u0)>Math.abs(v1-v0);
 const scaleX=scale*(sideways?ARCHER_BOW_LIMB_LENGTH:1);
 const scaleY=scale*(sideways?1:ARCHER_BOW_LIMB_LENGTH);
 const x0=u0*scaleX,y0=v0*scaleY,x1=u1*scaleX,y1=v1*scaleY;
 const mid=[(x0+x1)/2,(y0+y1)/2],rotation=gesture?.angle||0,c=Math.cos(rotation),s=Math.sin(rotation);
 const drawingHand=hand==='rightHand'?anchors.leftHand:anchors.rightHand;
 const dx=drawingHand.x-grip.x,dy=drawingHand.y-grip.y;
 return {
  frame:row*11+gallery,hand,grip,scale,scaleX,scaleY,rotation,tips:[[x0,y0],[x1,y1]],
  nock:[mix(mid[0],dx*c+dy*s,draw),mix(mid[1],dy*c-dx*s,draw)],
  showString:!((racing||(registered&&walking))&&(direction==='n'||direction==='s')),
  rear:!shooting&&(registered||racing?rearRight:rearLeft).has(direction),
  hasArrow:!!hasArrow,
 };
}
