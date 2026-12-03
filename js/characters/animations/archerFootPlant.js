// The walkable ground controls the run, not the height of the painted pixels.
export const ARCHER_STRIDE_STEPS=12,ARCHER_STRIDE_DISTANCE=104,GROUND_CONTACT=.56;
const smooth=x=>x*x*(3-2*x);
export const wrapPhase=x=>((x%1)+1)%1;
export const archerStrideStep=phase=>Math.floor(wrapPhase(phase)*ARCHER_STRIDE_STEPS);
export const advanceArcherStride=(phase,distance)=>wrapPhase(phase+Math.max(0,distance)/ARCHER_STRIDE_DISTANCE);

export function archerFootAt(phase,index){
 const cycle=wrapPhase(phase+(index?.5:0));
 const travel=ARCHER_STRIDE_DISTANCE*GROUND_CONTACT;
 if(cycle<GROUND_CONTACT)
  return {along:travel/2-ARCHER_STRIDE_DISTANCE*cycle,lift:0,planted:true};
 const swing=(cycle-GROUND_CONTACT)/(1-GROUND_CONTACT);
 return {along:travel*(smooth(swing)-.5),lift:6.7*Math.sin(Math.PI*swing)**1.35,planted:false};
}
// A screen-facing direction moves one world unit by a different screen
// distance horizontally and vertically in Auralis's isometric projection.
export function archerGroundProjection(angle,distance){
 const x=Math.cos(angle),y=Math.sin(angle),m=distance/Math.hypot(x,2*y);
 return {x:x*m,y:y*m};
}
export function archerContactPixels(phase,index,angle,scale){
 const foot=archerFootAt(phase,index),ground=archerGroundProjection(angle,foot.along);
 const lateral=(index?-1:1)*5.1;
 return {...foot,x:ground.x/scale-Math.sin(angle)*lateral,
  y:(ground.y-foot.lift)/scale+Math.cos(angle)*lateral*.63};
}
