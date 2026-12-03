import {ACTOR_DIRECTIONS} from '../../assets/actorArt.js';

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
const width=128,height=170,fullWidth=192,fullHeight=256,floor=222;
export const ARCHER_STRIDE_STEPS=8,ARCHER_STRIDE_DISTANCE=120;
const TAU=Math.PI*2;
const wrap=x=>((x%1)+1)%1;
export function archerStrideStep(phase){return Math.floor(wrap(phase)*ARCHER_STRIDE_STEPS);}
export function advanceArcherStride(phase,distance){return wrap(phase+Math.max(0,distance)/ARCHER_STRIDE_DISTANCE);}
export function archerStrideBlend(step){
 const s=((step%8)+8)%8;
 return s<=4?s/4:(8-s)/4;
}
const contactPoint=(data)=>{
 for(let y=fullHeight-2;y>=100;y--){
  let n=0;for(let x=14;x<fullWidth-14;x++)if(data[(y*fullWidth+x)*4+3]>170)n++;
  if(n>=3)return y;
 }
 return 222;
};
function sourceFrame(src,frame,canvas,ctx){
 ctx.clearRect(0,0,fullWidth,fullHeight);
 ctx.drawImage(src,frame.cutX,frame.cutY,frame.cutWidth,frame.cutHeight,0,0,fullWidth,fullHeight);
 return ctx.getImageData(0,0,fullWidth,fullHeight).data;
}
const lerp=(a,b,t)=>a+(b-a)*t;
const easing=x=>x*x*(3-2*x);
function pixel(data,x,y){
 const ix=Math.round(x),iy=Math.round(y);return ix<0||iy<0||ix>=fullWidth||iy>=fullHeight?0:(iy*fullWidth+ix)*4;
}
const regY=(y,sole)=>y-sole+floor;
const swingLift=(i,forward)=>i===7||i===8?((i===7)===(forward>0)?8:-2):
 i===5||i===6?((i===5)===(forward>0)?4:0):i===3||i===4?((i===3)===(forward>0)?2:-2):0;
function makePose(ctx,row,step,a,b,footA,footB,controlPair){
 const geom=ctx.createImageData(width,height),out=geom.data;
 const t=easing(archerStrideBlend(step)),pass=Math.sin(Math.PI*t),forward=step<4?1:-1;
 const controls=controlPair[0].map(([ax,ay],i)=>{
  const [bx,by]=controlPair[1][i],ya=regY(ay,footA),yb=regY(by,footB);
  const x=lerp(ax,bx,t), y=lerp(ya,yb,t);
  // Passing stance: the new support descends while the recovery foot and
  // opposite hand swing through. Head, shoulders and waist are not bounced.
  const ty=y-swingLift(i,forward)*pass;
  return {x,y:ty,ax:ax-x,ay:ya-ty,bx:bx-x,by:yb-ty,r:i<3?780:190};
 });
 for(let iy=29;iy<height-15;iy++)for(let ix=11;ix<width-11;ix++){
  const x=(ix+.5)*fullWidth/width,y=(iy+.5)*fullHeight/height;
  let sxA=0,syA=0,sxB=0,syB=0,w=0;
  for(const p of controls){
   const dx=x-p.x,dy=y-p.y,k=1/(1+(dx*dx+dy*dy)/p.r)**3;
   sxA+=p.ax*k;syA+=p.ay*k;sxB+=p.bx*k;syB+=p.by*k;w+=k;
  }
  w=Math.max(w,.00001);
  // Warp a single painting for each in-between. Two alpha silhouettes
  // superposed would draw a second arm or braid when the limbs cross.
  const fromA=t<.5||t===.5&&forward>0,source=fromA?a:b;
  const index=fromA?pixel(a,x+sxA/w,y+syA/w+footA-floor):pixel(b,x+sxB/w,y+syB/w+footB-floor);
  const alpha=source[index+3];if(alpha<52)continue;
  const i=(iy*width+ix)*4;
  out[i]=source[index];out[i+1]=source[index+1];out[i+2]=source[index+2];
  out[i+3]=(alpha-45)*255/210;
 }
 ctx.putImageData(geom,step*width,row*height);
 // Align each passing pose's visible sole with the shadow plane. A tiny
 // detached or soft edge pixel must not introduce a new visual bounce.
 for(let iy=height-1;iy>124;iy--){
  let count=0;for(let ix=14;ix<width-14;ix++)if(out[(iy*width+ix)*4+3]>130)count++;
  if(count>=3)return (iy+1)/height;
 }
 return floor/fullHeight;
}
let serial=0;
const next=cb=>typeof requestIdleCallback==='function'?requestIdleCallback(cb,{timeout:80}):setTimeout(cb,16);
const stop=handle=>typeof cancelIdleCallback==='function'?cancelIdleCallback(handle):clearTimeout(handle);
export class ArcherStrideAtlas{
 constructor(textures,original){
  this.textures=textures;this.original=original;this.key='archer-stride-runtime-'+(++serial);
  this.ready=new Set();this.destroyed=false;this.soles={};this.baselines={};this.row=0;
  if(typeof document==='undefined'||!textures?.createCanvas||!original?.getSourceImage)return;
  this.canvas=document.createElement('canvas');this.canvas.width=fullWidth;this.canvas.height=fullHeight;
  this.read=this.canvas.getContext('2d',{willReadFrequently:true});if(!this.read)return;
  this.texture=textures.createCanvas(this.key,width*8,height*8);if(!this.texture?.context)return;
  this.pending=next(()=>this.build());
 }
 build(){
  this.pending=null;
  if(this.destroyed||this.row>=8||!this.original?.getSourceImage())return;
  const row=this.row,direction=ACTOR_DIRECTIONS[row],ctx=this.texture.context;
  if(!this.task){
   const original=this.original,frameA=original.get('run-a/'+direction),frameB=original.get('run-b/'+direction),src=original.getSourceImage();
   const a=sourceFrame(src,frameA,this.canvas,this.read),b=sourceFrame(src,frameB,this.canvas,this.read),
    footA=contactPoint(a),footB=contactPoint(b);
   this.soles[direction]=[footA,footB];this.baselines[direction]=[];
   this.task={a,b,footA,footB,step:0};
  }
  const task=this.task,step=task.step;
  this.baselines[direction][step]=makePose(ctx,row,step,task.a,task.b,task.footA,task.footB,traces[direction]);
  this.texture.add(direction+'/'+step,0,step*width,row*height,width,height);
  if(++task.step===8){this.task=null;this.row++;this.texture.refresh();this.ready.add(direction);}
  if(this.row<8)this.pending=next(()=>this.build());
 }
 frame(direction,step){
  if(!this.ready.has(direction))return null;
  const blend=easing(archerStrideBlend(step)),[fa,fb]=this.soles[direction],[a,b]=traces[direction],
   baseline=this.baselines[direction][step],offset=floor-baseline*fullHeight,forward=step<4?1:-1;
  const p=i=>({x:lerp(a[i][0],b[i][0],blend)-fullWidth/2,
   y:lerp(a[i][1]-fa,b[i][1]-fb,blend)-swingLift(i,forward)*Math.sin(Math.PI*blend)+offset});
  // Directional support hand and both visual boots are registered to the
  // same intermediate silhouette; other clothing/weapon IDs do not change.
  return {key:this.key,frame:direction+'/'+step,baseline,pixelScale:fullWidth/width,sourceBank:blend<.5||blend===.5&&forward>0?'run-a':'run-b',
   anchors:{rightHand:p(3),leftHand:p(4),rightFoot:p(7),leftFoot:p(8)}};
 }
 destroy(){
  this.destroyed=true;if(this.pending!=null)stop(this.pending);
  if(this.texture&&this.textures?.exists(this.key))this.textures.remove(this.key);
  this.task=null;this.texture=null;this.read=null;this.canvas=null;
 }
}
