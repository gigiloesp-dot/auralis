import {ACTOR_DIRECTIONS} from '../../assets/actorArt.js';
import {drawArcherLegs,readyArcherLimbs} from './archerLegLayer.js';

// Original atlas pixels: crown, shoulders, waist, two hands, two knees,
// two toes. Limbs are tracked across contacts, not simply left-by-screen.
const traces={
 e:[[[117,82],[106,113],[98,150],[85,133],[135,126],[115,164],[75,172],[149,205],[42,190]],
    [[123,78],[110,105],[100,143],[92,105],[129,124],[129,153],[67,183],[107,179],[53,200]]],
 se:[[[114,84],[104,114],[96,147],[85,136],[133,126],[112,173],[87,174],[135,208],[70,184]],
     [[119,78],[109,110],[96,143],[70,134],[141,112],[110,175],[87,158],[136,201],[66,176]]],
 s:[[[98,84],[98,115],[100,145],[64,140],[132,143],[92,177],[109,169],[101,213],[106,178]],
    [[101,78],[102,111],[101,142],[62,123],[134,108],[109,166],[92,165],[97,208],[89,170]]],
 sw:[[[72,83],[83,115],[95,147],[51,147],[114,134],[80,176],[118,160],[55,204],[129,175]],
     [[73,76],[85,106],[96,141],[49,129],[121,116],[82,172],[108,153],[58,201],[113,163]]],
 w:[[[70,83],[79,112],[87,146],[52,136],[79,155],[67,172],[114,174],[31,208],[149,179]],
    [[66,80],[80,112],[91,144],[83,106],[62,132],[60,165],[115,164],[45,197],[148,187]]],
 nw:[[[75,85],[82,115],[97,150],[56,141],[123,138],[108,164],[76,170],[135,199],[69,188]],
     [[77,77],[86,107],[100,145],[65,130],[114,114],[108,158],[84,156],[131,199],[83,169]]],
 n:[[[96,80],[94,114],[97,150],[56,149],[130,133],[101,172],[85,169],[95,215],[89,183]],
    [[98,75],[99,110],[98,147],[53,121],[132,129],[101,171],[83,160],[98,211],[90,178]]],
 ne:[[[109,81],[103,113],[92,146],[64,128],[127,142],[72,168],[106,161],[46,198],[123,179]],
     [[109,77],[104,109],[92,143],[65,110],[126,124],[71,169],[111,154],[51,196],[109,168]]]
};
import {ARCHER_STRIDE_STEPS,archerContactPixels,archerGroundProjection} from './archerFootPlant.js';
export {ARCHER_STRIDE_STEPS,ARCHER_STRIDE_DISTANCE,archerStrideStep,advanceArcherStride} from './archerFootPlant.js';
const srcWidth=192,srcHeight=256,width=128,height=192,artHeight=288,floor=222;
const baseline=floor/artHeight;
const lerp=(a,b,t)=>a+(b-a)*t;
const regY=(y,sole)=>y-sole+floor;
const contactPoint=data=>{
 for(let y=srcHeight-2;y>=100;y--){
  let n=0;for(let x=14;x<srcWidth-14;x++)if(data[(y*srcWidth+x)*4+3]>170)n++;
  if(n>=3)return y;
 }
 return 222;
};
function sourceFrame(src,frame,ctx){
 ctx.clearRect(0,0,srcWidth,srcHeight);
 ctx.drawImage(src,frame.cutX,frame.cutY,frame.cutWidth,frame.cutHeight,0,0,srcWidth,srcHeight);
 return ctx.getImageData(0,0,srcWidth,srcHeight).data;
}
function arrangeTrace(trace,angle,swapLead){
 const copy=trace.map(p=>[...p]),forward=p=>p[0]*Math.cos(angle)+p[1]*Math.sin(angle);
 const swap=(i,j)=>{[copy[i],copy[j]]=[copy[j],copy[i]];};
 const front=forward(copy[7])>=forward(copy[8]);
 if(front===swapLead){swap(7,8);swap(5,6);}
 // Hand on the stance side swings the other way.
 const handFront=forward(copy[3])>=forward(copy[4]);
 if(handFront!==swapLead)swap(3,4);
 return copy;
}
// Two rigid leg segments meet in the stride plane before projection. A
// support boot stays on its existing contact point while the knee folds.
function strideKnee(along,lift,hipHeight){
 const thigh=21.5,shank=20.5,dx=along-2.6,dy=lift+3.3-hipHeight,actual=Math.hypot(dx,dy);
 const d=Math.min(thigh+shank-.08,Math.max(1.08,actual));
 const ax=dx/Math.max(.001,actual),ay=dy/Math.max(.001,actual);
 const middle=(thigh*thigh-shank*shank+d*d)/(2*d),bend=Math.sqrt(Math.max(0,thigh*thigh-middle*middle));
 return {along:ax*middle-ay*bend,height:hipHeight+ay*middle+ax*bend};
}
function composePose(step,angle,scale,a,b,fa,fb){
 const phase=step/ARCHER_STRIDE_STEPS,swing=Math.cos(phase*Math.PI*2);
 const load=(1-Math.cos(4*Math.PI*(phase-.11)))*.5;
 const toes=[archerContactPixels(phase,0,angle,scale),archerContactPixels(phase,1,angle,scale)];
 const torso=[0,1,2].map(i=>[lerp(a[i][0],b[i][0],.5),lerp(regY(a[i][1],fa),regY(b[i][1],fb),.5)]);
 const ux=Math.cos(angle),uy=Math.sin(angle),lean=2.7+1.3*load,hipHeight=29.3-1.6*load,bodyDrop=load*2.2;
 for(const [i,p] of torso.entries()){p[0]+=lean*ux*(1-i*.4);p[1]+=bodyDrop+lean*uy*(1-i*.4)*.50;}
 const hips=torso[2];
 const feet=toes.map(q=>[srcWidth/2+q.x,floor+q.y]);
 const knees=toes.map(toe=>{
  const g=archerGroundProjection(angle,toe.along),k=strideKnee(toe.along,toe.lift,hipHeight),kp=archerGroundProjection(angle,k.along);
  const sideX=toe.x-g.x/scale,sideY=toe.y-(g.y-toe.lift)/scale;
  return [srcWidth/2+sideX+kp.x/scale+(hips[0]-srcWidth/2)*.44,
   floor+sideY+(kp.y-k.height)/scale+(hips[1]-floor+hipHeight/scale)*.44];
 });
 const hands=[0,1].map(i=>{
  const off=(i?1:-1)*swing,near=(i?1:-1)*5;
  return [lerp(a[3+i][0],b[3+i][0],.5)+ux*off*17-uy*near+ux*lean*.4,
   lerp(regY(a[3+i][1],fa),regY(b[3+i][1],fb),.5)+uy*off*9-off*4+bodyDrop];
 });
 return {points:[...torso,...hands,...knees,...feet],toes};
}
const pixel=(x,y)=>{
 const ix=Math.round(x),iy=Math.round(y);return ix<0||iy<0||ix>=srcWidth||iy>=srcHeight?0:(iy*srcWidth+ix)*4;
};
function makePose(ctx,row,step,task,angle,scale){
 const upper=task.upper,geom=upper.context.createImageData(width,height),out=geom.data;
 const {a,footA,footB,traceA,traceB}=task;
 const {points,toes}=composePose(step,angle,scale,traceA,traceB,footA,footB);
 // One painted upper-body bank prevents a texture pop midway through a step.
 const source=a,trace=traceA,sourceSole=footA;
 const controls=points.slice(0,5).map(([x,y],i)=>{
  const [u,v]=trace[i];
  return {x,y,dx:u-x,dy:regY(v,sourceSole)-y,r:i<3?780:i>=7?160:190,force:i>=7?2.5:1};
 });
 const minY=Math.max(26,Math.floor((Math.min(...points.map(p=>p[1]))-29)*height/artHeight));
 const maxY=Math.min(height,Math.ceil((Math.max(...points.slice(0,5).map(p=>p[1]))+23)*height/artHeight));
 for(let iy=minY;iy<maxY;iy++)for(let ix=5;ix<width-5;ix++){
  const x=(ix+.5)*srcWidth/width,y=(iy+.5)*artHeight/height;
  let sx=0,sy=0,w=0;
  for(const p of controls){
   const dx=x-p.x,dy=y-p.y,k=p.force/(.5+(dx*dx+dy*dy)/p.r)**3;
   sx+=p.dx*k;sy+=p.dy*k;w+=k;
  }
  w=Math.max(w,.00001);
  const px=x+sx/w,py=y+sy/w+sourceSole-floor;
  const hands=trace.slice(3,5);
  // Keep the painter's whole torso and shorts. The old legs are never
  // squeezed together: separately skinned thighs and calves draw below.
  const waist=trace[2][1]+8,hand=hands.some(([hx,hy])=>Math.hypot(px-hx,py-hy)<12&&Math.abs(px-trace[2][0])>13);
  if(py>waist+(hand?9:0))continue;
  const index=pixel(px,py);
  const alpha=source[index+3];if(alpha<52)continue;
  const i=(iy*width+ix)*4;
  out[i]=source[index];out[i+1]=source[index+1];out[i+2]=source[index+2];
  out[i+3]=(alpha-45)*255/210;
 }
 upper.context.putImageData(geom,0,0);
 ctx.save();ctx.translate(step*width,row*height);ctx.beginPath();ctx.rect(0,0,width,height);ctx.clip();
 ctx.save();ctx.scale(width/srcWidth,height/artHeight);
 drawArcherLegs(ctx,task.limbs,points,angle,toes);
 ctx.restore();ctx.drawImage(upper.canvas,0,0);ctx.restore();
 const p=i=>({x:points[i][0]-srcWidth/2,y:points[i][1]-floor});
 return {sourceBank:'run-a',toes,anchors:{rightHand:p(3),leftHand:p(4),rightFoot:p(7),leftFoot:p(8)}};
}
let serial=0;
const next=cb=>typeof requestIdleCallback==='function'?requestIdleCallback(cb,{timeout:80}):setTimeout(cb,16);
const stop=handle=>typeof cancelIdleCallback==='function'?cancelIdleCallback(handle):clearTimeout(handle);
export class ArcherStrideAtlas{
 constructor(textures,original,scale){
  this.textures=textures;this.original=original;this.scale=scale;this.key='archer-stride-runtime-'+(++serial);
  this.ready=new Set();this.destroyed=false;this.poses={};this.row=0;
  if(typeof document==='undefined'||!textures?.createCanvas||!original?.getSourceImage)return;
  this.canvas=document.createElement('canvas');this.canvas.width=srcWidth;this.canvas.height=srcHeight;
  this.read=this.canvas.getContext('2d',{willReadFrequently:true});if(!this.read)return;
  this.texture=textures.createCanvas(this.key,width*ARCHER_STRIDE_STEPS,height*8);if(!this.texture?.context)return;
  this.pending=next(()=>this.build());
 }
 build(){
  this.pending=null;
  if(this.destroyed||this.row>=8||!this.original?.getSourceImage())return;
  const row=this.row,direction=ACTOR_DIRECTIONS[row],ctx=this.texture.context,angle=row*Math.PI/4;
  if(!this.task){
   const original=this.original,frameA=original.get('run-a/'+direction),frameB=original.get('run-b/'+direction),src=original.getSourceImage();
   const nativeFrame=(frame)=>{
    const data=sourceFrame(src,frame,this.read),canvas=document.createElement('canvas');
    canvas.width=srcWidth;canvas.height=srcHeight;const context=canvas.getContext('2d');
    const ink=context.createImageData(srcWidth,srcHeight);
    for(let i=0;i<data.length;i+=4){
     if(data[i+3]<67)continue;
     ink.data[i]=data[i];ink.data[i+1]=data[i+1];ink.data[i+2]=data[i+2];ink.data[i+3]=(data[i+3]-60)*255/195;
    }
    context.putImageData(ink,0,0);
    return {data:ink.data,canvas};
   };
   const a=nativeFrame(frameA),b=nativeFrame(frameB),canvas=document.createElement('canvas');
   const traceA=arrangeTrace(traces[direction][0],angle,false),traceB=arrangeTrace(traces[direction][1],angle,true);
   canvas.width=width;canvas.height=height;
   this.task={a:a.data,b:b.data,footA:contactPoint(a.data),footB:contactPoint(b.data),step:0,traceA,traceB,
    upper:{canvas,context:canvas.getContext('2d')},limbs:readyArcherLimbs(a,b,traceA,traceB,angle)};
   this.poses[direction]=[];
  }
  const task=this.task,step=task.step;
  this.poses[direction][step]=makePose(ctx,row,step,task,angle,this.scale);
  this.texture.add(direction+'/'+step,0,step*width,row*height,width,height);
  if(++task.step===ARCHER_STRIDE_STEPS){this.task=null;this.row++;this.texture.refresh();this.ready.add(direction);}
  if(this.row<8)this.pending=next(()=>this.build());
 }
 frame(direction,step){
  if(!this.ready.has(direction))return null;
  const pose=this.poses[direction][step];
  return pose&&{...pose,key:this.key,frame:direction+'/'+step,baseline,pixelScale:srcWidth/width};
 }
 destroy(){
  this.destroyed=true;if(this.pending!=null)stop(this.pending);
  if(this.texture&&this.textures?.exists(this.key))this.textures.remove(this.key);
  this.task=null;this.texture=null;this.read=null;this.canvas=null;
 }
}
