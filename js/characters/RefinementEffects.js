import {weaponRefinementAtlas,weaponRefinementFrame} from './WeaponRefinementArt.js';

// One fixed-size vector buffer per visible equipment attachment. Only rebuild a
// buffer when a rank changes; every animation frame is transform/alpha only.
function stroke(g,width,color,alpha,...points){
 g.lineStyle(width,color,alpha).beginPath().moveTo(points[0],points[1]);
 for(let i=2;i<points.length;i+=2)g.lineTo(points[i],points[i+1]);
 g.strokePath();
}
function flare(g,color,x,y,r){
 stroke(g,.65,color,.84,x-r,y,x+r,y);
 stroke(g,.65,color,.84,x,y-r,x,y+r);
 g.fillStyle(color,.98).fillCircle(x,y,.72);
}
const SPINE=[-16,0,-12,-.55,-6,-.3,1,.15,8,0,13,-.32,16,0];
const BOW=[-16,0,-12,1.3,-6,2.6,0,3,6,2.6,12,1.3,16,0];
const RIM_TOP=[-15,-1,-11,-3.6,-4,-4.5,3,-4.6,10,-3.7,14,-1.7];
const RIM_BOTTOM=[-13,1.9,-9,3.7,-3,4.5,4,4.2,10,3.2,14,1.1];
const BOLT=[-16,.7,-11,-3.9,-6,-1.2,-2,-4.9,3,-1.2,8,-3.5,12,-.8,16,-2.1];
const BOLT_BRANCH=[-10,1.1,-7,3.4,-3,2,2,4.4,6,2.4,9,3.5,13,1.4];
const RIM_BOLT=[-15,-.7,-12,-3.1,-8,-3.4,-5,-5.3,-1,-3.8,3,-5.2,6,-3.5,10,-4,14,-1.3];
export function drawRefinementArt(g,{rank,color,accent,kind},shape){
 g.clear();
 const rim=shape==='rim',bow=shape==='bow';
 const along=points=>bow?points.map((n,i)=>i%2?n+3*Math.max(0,1-(points[i-1]/16)**2):n):points;
 if(kind==='vortex'){
  // Keep the rare dark enchantment opaque against light maps; thin
  // lilac highlights trace the curves without replacing the black core.
  g.fillStyle(0x140b1e,.16).fillEllipse(0,0,35,13);
  const coil=[-17,-.2,-14,2.8,-10,4.1,-5,2.6,0,-.8,5,-3.6,10,-4,14,-2.4,17,.4];
  const coil2=[-16,.2,-12,-2.5,-8,-3.5,-3,-1.6,3,2.5,8,3.8,13,2.5,17,.3];
  stroke(g,5.6,0x1e1329,.22,...along(coil));
  stroke(g,3.15,color,.94,...along(coil));
  stroke(g,1.05,accent,.91,...along(coil));
  stroke(g,2.25,0x0d0911,.91,...along(coil2));
  stroke(g,.7,0xb2a1c9,.86,-14,-2,-9,-3.2,-4,-2,2,1.6,8,2.9,12,2.5);
  g.fillStyle(color,.95).fillCircle(-13,2.1,1.25).fillCircle(13,-2.2,1.05);
  g.fillStyle(0xe4d7f0,.90).fillCircle(-8,-4.3,.65).fillCircle(7,4.2,.65).fillCircle(16,.3,.55);
  return;
 }
 const lightning=kind==='lightning';
 const halo=(path)=>{
  stroke(g,lightning?11:8.6,color,lightning?.12:.08,...path);
  stroke(g,lightning?7.4:5.7,color,lightning?.25:.18,...path);
  // A low-opacity contrast stroke makes white/blue/gold readable on snow.
  if(!lightning)stroke(g,3.5,0x221629,.23,...path);
  stroke(g,lightning?4.6:3.1,color,lightning?.82:.70,...path);
  stroke(g,lightning?1.8:1.28,accent,lightning?1:.94,...path);
 };
 if(rim){
  halo(RIM_TOP);halo(RIM_BOTTOM);
  // Leave the coat/crest readable: only two corners and the edge are charged.
  flare(g,accent,-11,-3.6,lightning?1.8:1.25);
  flare(g,accent,10,3.2,lightning?1.6:1.15);
 }else{
  halo(bow?BOW:SPINE);
  stroke(g,lightning?1.1:.7,0xfffcf4,lightning?.98:.8,
    ...along([-12,0,-6,-.3,3,.12,10,0]));
  flare(g,accent,-11,bow?1.6:0,lightning?1.8:1.4);
  flare(g,accent,12,bow?1.3:-.2,lightning?2.2:1.35);
 }
 g.fillStyle(accent,.91).fillCircle(-14,2.4,.61).fillCircle(6,-3.6,.64).fillCircle(15,1.8,.56);
 if(lightning){
  stroke(g,3.8,color,.62,...along(rim?RIM_BOLT:BOLT));
  stroke(g,1.4,accent,1,...along(rim?RIM_BOLT:BOLT));
  stroke(g,.86,0xfff9e8,.92,...along(BOLT_BRANCH));
  flare(g,accent,13,-2,2.3);flare(g,0xfffcdd,-11,-5.7,1.8);
 }else if(kind==='spark'){
  flare(g,accent,-9,-3.8,2.25);flare(g,accent,9,2.9,1.9);
  g.fillStyle(0xeff8ff,.96).fillCircle(-15,-1.8,.83).fillCircle(4,-4.8,1).fillCircle(16,-1,.88);
 }else if(kind==='fire'){
  const flame=rim?[-14,-2,-8,-3.5,-6,-5.6,-2,-3.7,3,-6,6,-4,10,-4.5,15,-.2]:
   [-15,.1,-11,-1.9,-8,-4.8,-5,-2.2,-2,-3.5,1,-5.8,4,-3.5,8,-4.7,11,-1.7,16,.15];
  stroke(g,3.7,color,.38,...along(flame));
  stroke(g,1.45,accent,.95,...along(flame));
  g.fillStyle(accent,.93).fillCircle(5,-5.4,.85).fillCircle(-7,-5,.9);
 }
}
// Shared phase math. Preview samples it once for native compositor animation;
 // the world reuses one scratch object per visible equipped part.
export function refinementMotion(rank,kind,profile,side,key,t,out){
 t+=key==='offHand'?1:key==='chest'?2:0;
 const wave=Math.sin(t*(rank>=10?23:9)),velocity=1+.09*wave;
 const pulse=rank>=10?.96+.04*wave:rank<7?.87+.10*wave:.91+.08*wave;
 const vortex=kind==='vortex',orbit=vortex?1+.3*wave:velocity;
 const flip=profile!=='bow'&&kind==='lightning'&&Math.floor(t*13)%2===1?-1:1;
 out.angle=vortex?wave*.065:0;out.sx=velocity;out.sy=orbit*flip*side;
 // Keep the armor rim visible without competing with the bright weapons.
 out.alpha=pulse*(key==='chest'?.33:1);
 return out;
}
export class RefinementEffects{
 constructor(scene){
  this.scene=scene;this.nodes={};
  this.motionQuery=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
 }
 hide(key){const v=this.nodes[key];v?.node.setVisible(false);v?.rear?.setVisible(false);}
 placeWeapon(key,visual,parent,neighbor,x,y,angle,sx,sy,side,elapsed,profile){
  let view=this.nodes[key],atlas=view?.rank===visual.rank&&view.profile===profile?view.atlas:
   weaponRefinementAtlas(this.scene,visual,profile);
  if(!atlas||!this.scene.add.image)return false;
  const frame=this.motionQuery?.matches?4:weaponRefinementFrame(elapsed+(key==='shield'?.17:0),key);
  if(!view||!view.rear){
   if(view)view.node.destroy();
   const rear=this.scene.add.image(0,0,atlas.key,'0-'+frame),node=this.scene.add.image(0,0,atlas.key,'1-'+frame);
   rear.setName?.('refinement-'+key+'-rear');node.setName?.('refinement-'+key);
   view=this.nodes[key]={rear,node,frame,rank:0};
  }
  const {node,rear}=view;
  if(view.atlas!==atlas){
   if(view.atlas)view.atlas.users--;
   atlas.users++;view.atlas=atlas;
   node.setTexture(atlas.key,'1-'+frame);rear.setTexture(atlas.key,'0-'+frame);
   view.frame=frame;
  }else if(view.frame!==frame){
   node.setFrame('1-'+frame);rear.setFrame('0-'+frame);view.frame=frame;
  }
  const anchor=neighbor?.parentContainer===parent?neighbor:null;
  if(node.parentContainer!==parent||view.neighbor!==anchor){
   node.parentContainer?.remove(node,false);rear.parentContainer?.remove(rear,false);
   if(anchor&&parent.addAt){parent.addAt(rear,parent.getIndex(anchor));parent.addAt(node,parent.getIndex(anchor)+1);}
   else{parent.add(rear);parent.add(node);}
   view.neighbor=anchor;
  }else if(anchor){
   // Several equipment providers bring their sprite forward each pose.
   // Preserve the rear → blade → front ordering without rebuilding art.
   if(parent.getIndex(node)<parent.getIndex(anchor))parent.moveAbove?.(node,anchor);
   if(parent.getIndex(rear)>parent.getIndex(anchor))parent.moveBelow?.(rear,anchor);
  }
  Object.assign(view,{rank:visual.rank,profile,angle,sx,sy,side,visual});
  const scaleX=sx*atlas.w/atlas.px,scaleY=sy*side*atlas.h/atlas.py;
  rear.setVisible(true).setPosition(x,y).setRotation(angle).setScale(scaleX,scaleY);
  node.setVisible(true).setPosition(x,y).setRotation(angle).setScale(scaleX,scaleY);
  return true;
 }
 place(key,visual,parent,neighbor,x0,y0,x1,y1,thickness,elapsed,shape){
  if(!visual||!parent?.add||!Number.isFinite(x0+y0+x1+y1+thickness)){
   this.hide(key);return;
  }
  const shield=key==='shield'&&/^shield-(?:[0-9]|10|11)$/.test(shape||'');
  const profile=shield?shape:shape==='bow-positive'||shape==='bow-negative'?'bow':key==='shield'||key==='chest'?'rim':'spine';
  const dx=x1-x0,dy=y1-y0,len=Math.hypot(dx,dy),side=shape==='bow-negative'?-1:1;
  const x=(x0+x1)/2,y=(y0+y1)/2,angle=Math.atan2(dy,dx),sx=Math.max(8,len)/31,sy=Math.max(3,thickness)/(shield?20:8.5);
  if(shield&&this.placeWeapon(key,visual,parent,neighbor,x,y,angle,sx,sy,side,elapsed,profile))return;
  if((visual.kind==='orbit-ribbon'||visual.kind==='branch-lightning')&&profile!=='rim'){
   if(this.placeWeapon(key,visual,parent,neighbor,x,y,angle,sx,sy,side,elapsed,profile))return;
   // Minimal vector fallback for non-DOM preview/test clients.
   visual={...visual,kind:visual.rank<=8?'aura':visual.rank<=10?'vortex':'lightning'};
  }
  let view=this.nodes[key];
  if(!view){
   const node=this.scene.add.graphics?.();
   if(!node?.strokeEllipse||!node.setScale){node?.destroy?.();return;}
   node.setName?.('refinement-'+key);
   view=this.nodes[key]={node,rank:0,motion:{}};
  }
  const {node}=view;
  if(node.parentContainer!==parent){
   if(neighbor?.parentContainer===parent&&parent.addAt)parent.addAt(node,parent.getIndex(neighbor)+1);
   else parent.add(node);
  }
  if(view.rank!==visual.rank||view.profile!==profile){drawRefinementArt(node,visual,shield?'rim':profile);view.rank=visual.rank;view.profile=profile;view.visual=visual;}
  const phase=refinementMotion(visual.rank,visual.kind,profile,side,key,elapsed,view.motion);
  view.angle=angle;view.sx=sx;view.sy=sy;view.side=side;
  node.setVisible(true).setPosition(x,y).setRotation(angle+phase.angle).setScale(sx*phase.sx,sy*phase.sy).setAlpha(phase.alpha);
 }
 destroy(){for(const {node,rear,atlas} of Object.values(this.nodes)){node.destroy();rear?.destroy();if(atlas)atlas.users--;}this.nodes={};}
}
// Existing equipment draw nodes use local coordinates in already-scaled world
// pixels. Retain their pose rotation/anchor and their front/back container.
export function placeLocal(effects,key,visual,anchor,x0,y0,x1,y1,thickness,elapsed,neighbor=anchor,shape){
 const c=Math.cos(anchor.rotation||0),s=Math.sin(anchor.rotation||0),x=anchor.x,y=anchor.y;
 effects.place(key,visual,anchor.parentContainer,neighbor,x+c*x0-s*y0,y+s*x0+c*y0,x+c*x1-s*y1,y+s*x1+c*y1,thickness,elapsed,shape);
}
