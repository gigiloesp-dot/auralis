import {ACTOR_DIRECTIONS} from '../assets/actorArt.js';
import {project,projectAngle} from '../world/projection.js';

const TURN=Math.PI/4;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
const smooth=t=>t*t*(3-2*t);
const direction=angle=>ACTOR_DIRECTIONS[(Math.round(angle/TURN)+8)%8];
const STRIDE=13;
export const NPC_GAIT_FRAMES=16;

// A foot in stance moves backward at the speed at which the body moves forward.
// The other foot swings back in front, with zero lift at contact and toe-off.
export function npcStep(phase){
 const t=((phase%1)+1)%1;
 if(t<.5)return {reach:STRIDE*(.25-t),lift:0,planted:true};
 const swing=(t-.5)*2;
 return {reach:STRIDE*(smooth(swing)-.5)*.5,lift:Math.sin(Math.PI*swing)**2*2.7,planted:false};
}

export function npcGaitPose(gait,hero,pose,dt,screen=project(pose.x,pose.y)){
 const prev=gait.screen;
 gait.screen=screen;
 const dx=hero.x-pose.x,dy=hero.y-pose.y;
 const stride=prev?Math.hypot(screen.x-prev.x,screen.y-prev.y):0;
 const travelling=!!(pose.vx||pose.vy),moving=travelling&&stride>.005&&stride<8;
 const walkAngle=moving?Math.atan2(screen.y-prev.y,screen.x-prev.x):travelling?projectAngle(Math.atan2(pose.vy,pose.vx)):null;
 const idleAngle=Math.hypot(dx,dy)<210?projectAngle(Math.atan2(dy,dx)):Math.PI/2;
 if(gait.angle===undefined)gait.angle=walkAngle??idleAngle;
 if(moving){
  gait.distance=(gait.distance+stride)%STRIDE;
  gait.pause=0;
  gait.lastWalking=true;
 }else if(!travelling){
  gait.pause+=dt;
  if(gait.pause>.22){gait.distance=0;gait.lastWalking=false;}
 }
 const target=walkAngle??(gait.lastWalking?gait.angle:idleAngle);
 if(gait.lastWalking||travelling)gait.angle+=clamp(wrap(target-gait.angle),-dt*11,dt*11);
 else gait.angle=target;
 gait.angle=wrap(gait.angle);
 const phase=gait.distance/STRIDE;
 return {moving,dir:direction(gait.angle),angle:gait.angle,phase,frame:Math.round(phase*NPC_GAIT_FRAMES)%NPC_GAIT_FRAMES};
}

export function createNpcGait(){return {distance:0,pause:0,lastWalking:false};}

// Read-only boot rig calibration per original source painting. Robes only
// flex from the shin down; booted sprites carry movement from higher up.
const npcRig={
 elia:[18,.46],sella:[29,.49],ronan:[50,.50],bram:[49,.50],torvin:[40,.50],
 ysra:[20,.48],aster:[23,.50],nyx:[24,.50],tera:[24,.50],gunnar:[49,.49]
};

export function npcWalkRig(id){return npcRig[id];}

// Alpha silhouette establishes the heel line in each hand-painted direction.
// Determine the split around the ankles, ignoring transparent RGB/stray pixels.
export function inspectNpcFeet(data,width,height,rig){
 let foot=0;
 for(let y=height-1;y>height*.7;y--){
  let count=0;
  for(let x=0;x<width;x++)if(data[(y*width+x)*4+3]>100)count++;
  if(count>=4){foot=y;break;}
 }
 if(!foot)return null;
 const knee=foot-rig[0];let min=width,max=0;
 for(let y=foot-11;y<=foot-3;y++)for(let x=0;x<width;x++)if(data[(y*width+x)*4+3]>120){min=Math.min(min,x);max=Math.max(max,x);}
 if(max<=min)return null;
 const ideal=min+(max-min)*rig[1],band=Math.max(4,Math.min(15,Math.round((max-min)*.22)));
 // The source is not layered. Locate the real alpha notch between painted
 // shoe tips so a straight geometric split doesn't splice a heel in two.
 let score=Infinity,split=Math.round(ideal);
 for(let x=Math.max(min+4,split-band);x<=Math.min(max-4,ideal+band);x++){
  let cost=Math.abs(x-ideal)*.38;
  for(let y=foot-11;y<=foot;y++)for(let dx=-1;dx<=0;dx++){
   const k=(y*width+x+dx)*4;
   if(data[k+3]>100)cost+=(.65+(data[k]+data[k+1]+data[k+2])/550)*(1+(y-foot+11)*.03);
  }
  if(cost<score){score=cost;split=x;}
 }
 return {foot,knee,split};
}

// The upper body remains pixel-identical. Warp the two lower-leg zones
// laterally/vertically around the authored knee/hem. The support leg stays
// on the ground plane; only its counterpart lifts, not the sprite or shadow.
export function drawNpcWalk(ctx,source,feet,width,height,phase,angle,scale){
 const {foot,knee,split}=feet;
 const left=npcStep(phase),right=npcStep(phase+.5);
 const ux=Math.cos(angle)/scale,uy=Math.sin(angle)/scale;
 const w=width,h=height;
 ctx.clearRect(0,0,w,h);
 ctx.drawImage(source,0,0,w,knee,0,0,w,knee);
 const rows=2;
 // For receding/approaching steps, paint the nearer shank over the farther.
 const legs=(left.reach-right.reach)*uy>0?[[right,1],[left,-1]]:[[left,-1],[right,1]];
 for(const [leg,side] of legs){
  const reach=leg.reach, x=ux*reach,y=uy*reach-leg.lift/scale;
  const leftSide=side<0,x0=leftSide?0:Math.floor(split),x1=leftSide?Math.floor(split):w;
  for(let at=knee;at<h;at+=rows){
   const f=smooth(clamp((at-knee)/(foot-knee),0,1));
   const b=Math.min(rows,h-at);
   const fNext=smooth(clamp((at+b-knee)/(foot-knee),0,1));
   const rise=b+y*(fNext-f);
   ctx.drawImage(source,x0,at,x1-x0,b,x0+x*f,at+y*f,x1-x0,Math.max(1,rise+.28));
  }
 }
}
