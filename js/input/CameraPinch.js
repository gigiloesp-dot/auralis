const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
// Zoom relatively to the normal framing, so narrow devices retain their
// existing default. Limit zoom-out to keep streaming costs bounded.
export const MIN_CAMERA_SCALE=.85;
export const MAX_CAMERA_SCALE=1.65;
const MIN_START_DISTANCE=24;
export const baseWorldZoom=(width,height)=>clamp(Math.min(width/840,height/460),.7,1.3);

export class CameraPinch{
 constructor(canvas,camera,{enabled=()=>true,eventRoot=window}={}){
  this.canvas=canvas;this.camera=camera;this.enabled=enabled;this.scale=1;this.base=1;this.gesture=null;this.cleanup=[];
  // Listen at the root to see additional fingers on DOM controls as well as
  // fingers on Phaser. Never prevent the browser events used by those controls.
  this.on(eventRoot,'touchstart',event=>this.start(event),{capture:true,passive:true});
  this.on(eventRoot,'touchmove',event=>this.move(event),{capture:true,passive:false});
  this.on(eventRoot,'touchend',event=>{if(event.touches.length!==2)this.reset();},{capture:true,passive:true});
  for(const type of ['touchcancel','blur','orientationchange','pagehide'])this.on(eventRoot,type,()=>this.reset(),{capture:true,passive:true});
  if(canvas.ownerDocument)this.on(canvas.ownerDocument,'visibilitychange',()=>{if(canvas.ownerDocument.hidden)this.reset();});
 }
 get active(){return this.gesture!==null;}
 on(target,type,handler,options){target.addEventListener(type,handler,options);this.cleanup.push(()=>target.removeEventListener(type,handler,options));}
 reset(){this.gesture=null;}
 destroy(){this.reset();for(const remove of this.cleanup.splice(0))remove();}
 resize(width,height,backingScale=1){
  this.reset();
  this.base=baseWorldZoom(width,height)*backingScale;
  this.camera.setZoom(this.base*this.scale);
 }
 getPair(event){
  const [a,b]=event.touches;
  return event.touches.length===2&&a?.target===this.canvas&&b?.target===this.canvas?[a,b]:null;
 }
 start(event){
  const pair=this.enabled()&&this.getPair(event);
  if(!pair){this.reset();return;}
  const [a,b]=pair,distance=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
  if(distance>=MIN_START_DISTANCE)this.gesture={ids:[a.identifier,b.identifier],distance,scale:this.scale};
 }
 move(event){
  if(!this.gesture)return;
  const pair=this.enabled()&&this.getPair(event),g=this.gesture;
  if(!pair||!pair.every(p=>g.ids.includes(p.identifier))){this.reset();return;}
  if(event.cancelable)event.preventDefault();
  const [a,b]=pair,distance=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
  const next=clamp(g.scale*distance/g.distance,MIN_CAMERA_SCALE,MAX_CAMERA_SCALE);
  if(Math.abs(next-this.scale)<.001)return;
  this.scale=next;
  // Camera follow and world position remain unchanged; only viewing scale moves.
  this.camera.setZoom(this.base*next);
 }
}
