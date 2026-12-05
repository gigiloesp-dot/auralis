import {archerStarterBowData as orientations} from './archerStarterBowData.js';

export const STARTER_BOW_ID='weapon_archer_0';
export const STARTER_BOW_KEY='actor-archer-starter-bow-a';
export const STARTER_BOW_URL='assets/actors/heroes/base/archer-starter-bow-a.webp';
export const STARTER_BOW_CELL=Object.freeze({frameWidth:128,frameHeight:128});
const rows=['e','se','s','sw','w','nw','n','ne'];
const rearRight=new Set(['w','nw','sw']),rearLeft=new Set(['e','ne','se']);
const clamp=(n,lo=0,hi=1)=>Math.min(hi,Math.max(lo,n));
const ease=t=>t*t*(3-2*t);
const mix=(a,b,t)=>a+(b-a)*t;
const phaseOf=phase=>Number.isFinite(phase)?((phase%1)+1)%1:0;

export function starterBowPose({direction,state,gait,anchors,scale,basic,gesture,registered=false}){
 const row=rows.indexOf(direction);
 if(row<0)return null;
 const data=orientations[direction],phase=phaseOf(gait?.phase),racing=state==='run'&&gait?.pace==='run';
 const walking=state==='run'&&gait?.pace==='walk',shooting=state==='attack'||!!gesture;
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
 const [x0,y0,x1,y1]=data.tips[gallery].map(v=>v*scale);
 const mid=[(x0+x1)/2,(y0+y1)/2],rotation=gesture?.angle||0,c=Math.cos(rotation),s=Math.sin(rotation);
 const drawingHand=hand==='rightHand'?anchors.leftHand:anchors.rightHand;
 const dx=drawingHand.x-grip.x,dy=drawingHand.y-grip.y;
 return {
  frame:row*11+gallery,hand,grip,scale,rotation,tips:[[x0,y0],[x1,y1]],
  nock:[mix(mid[0],dx*c+dy*s,draw),mix(mid[1],dy*c-dx*s,draw)],
  showString:!((racing||(registered&&walking))&&(direction==='n'||direction==='s')),
  rear:!shooting&&(registered||racing?rearRight:rearLeft).has(direction),
  hasArrow:!!hasArrow,
 };
}
