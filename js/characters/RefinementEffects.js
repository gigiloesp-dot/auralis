// One fixed-size vector buffer per visible equipment attachment. Only rebuild a
// buffer when a rank changes; every animation frame is transform/alpha only.
function stroke(g,width,color,alpha,...points){
 g.lineStyle(width,color,alpha).beginPath().moveTo(points[0],points[1]);
 for(let i=2;i<points.length;i+=2)g.lineTo(points[i],points[i+1]);
 g.strokePath();
}
const flare=(g,color,x,y,r)=>{
 stroke(g,.8,color,.95,x-r,y,x+r,y);
 stroke(g,.8,color,.95,x,y-r,x,y+r);
 g.fillStyle(color,.92).fillCircle(x,y,.75);
};
function draw(g,{rank,color,accent,kind}){
 g.clear();
 if(kind==='vortex'){
  g.lineStyle(3.0,0x0b0710,.68).strokeEllipse(0,0,34,11)
   .lineStyle(1.0,accent,.85).strokeEllipse(0,0,34,11)
   .lineStyle(1.4,color,.86).strokeEllipse(0,0,29,7.5);
  stroke(g,1.3,accent,.82,-16,1,-11,4,-3,4,7,0,14,-3);
  g.fillStyle(0x100816,.82).fillCircle(-13,-3,2.1).fillCircle(13,2.9,1.9);
  return;
 }
 const lightning=kind==='lightning';
 g.fillStyle(color,lightning?.21:rank>=7?.18:.12).fillEllipse(0,0,37,13)
  .lineStyle(lightning?2.8:1.75,color,lightning?.65:rank>=7?.47:.36).strokeEllipse(0,0,33,10)
  .lineStyle(lightning?1.1:.7,accent,lightning?.96:.61).strokeEllipse(0,0,31,8.5);
 if(lightning){
  stroke(g,3,color,.72,-17,-1,-11,-6,-6,-3,-1,-7,4,-4,9,-7,13,-2,18,-2);
  stroke(g,1.2,accent,1,-17,-1,-11,-6,-6,-3,-1,-7,4,-4,9,-7,13,-2,18,-2);
  stroke(g,1.35,accent,.91,-15,2,-9,4,-5,2,1,6,6,3,11,6,17,1);
  flare(g,accent,13,-2,1.6); flare(g,0xfffcdd,-11,-5.7,1.5);
 }else if(kind==='spark'){
  flare(g,accent,-10,-4,2.3);flare(g,accent,10,3.8,2.1);
  g.fillStyle(accent,.91).fillCircle(-15,1.3,.85).fillCircle(4,-4.8,1).fillCircle(16,-1,.88);
 }else if(kind==='fire'){
  stroke(g,1.7,color,.92,-15,2,-9,-3,-7,-6,-3,-3,1,-7,4,-3,9,-5,11,-1,16,2);
  stroke(g,1,accent,.93,-13,1,-8,-2,-6,-4,-3,-2,1,-5,4,-2,10,-3,13,0);
  g.fillStyle(accent,.86).fillCircle(5,-5.4,.85).fillCircle(-7,-5,.9);
 }
}
export class RefinementEffects{
 constructor(scene){this.scene=scene;this.nodes={};}
 hide(key){this.nodes[key]?.node.setVisible(false);}
 place(key,visual,parent,neighbor,x0,y0,x1,y1,thickness,elapsed){
  if(!visual||!parent?.add||!Number.isFinite(x0+y0+x1+y1+thickness)){
   this.hide(key);return;
  }
  let view=this.nodes[key];
  if(!view){
   const node=this.scene.add.graphics?.();
   if(!node?.strokeEllipse||!node.setScale){node?.destroy?.();return;}
   node.setName?.('refinement-'+key);
   view=this.nodes[key]={node,rank:0};
  }
  const {node}=view;
  if(node.parentContainer!==parent){
   if(neighbor?.parentContainer===parent&&parent.addAt)parent.addAt(node,parent.getIndex(neighbor)+1);
   else parent.add(node);
  }
  if(view.rank!==visual.rank){draw(node,visual);view.rank=visual.rank;}
  const dx=x1-x0,dy=y1-y0,len=Math.hypot(dx,dy),t=elapsed+(key==='offHand'?1:key==='chest'?2:0);
  const wave=Math.sin(t*(visual.rank>=10?23:9));
  const small=visual.rank<7,velocity=1+.09*wave;
  const pulse=visual.rank>=10?.94+.06*wave:small?.63+.15*wave:.82+.15*wave;
  const vortex=visual.kind==='vortex',orbit=vortex?1+.3*wave:velocity;
  const flip=visual.kind==='lightning'&&Math.floor(t*13)%2===1?-1:1;
  node.setVisible(true).setPosition((x0+x1)/2,(y0+y1)/2)
   .setRotation(Math.atan2(dy,dx)+(vortex?wave*.065:0))
   .setScale(Math.max(8,len)/31*velocity,Math.max(3,thickness)/8.5*orbit*flip)
   .setAlpha(pulse*(key==='chest'?.74:1));
 }
 destroy(){for(const key of Object.keys(this.nodes))this.nodes[key].node.destroy();this.nodes={};}
}
// Existing equipment draw nodes use local coordinates in already-scaled world
// pixels. Retain their pose rotation/anchor and their front/back container.
export function placeLocal(effects,key,visual,anchor,x0,y0,x1,y1,thickness,elapsed,neighbor=anchor){
 const c=Math.cos(anchor.rotation||0),s=Math.sin(anchor.rotation||0),x=anchor.x,y=anchor.y;
 effects.place(key,visual,anchor.parentContainer,neighbor,x+c*x0-s*y0,y+s*x0+c*y0,x+c*x1-s*y1,y+s*x1+c*y1,thickness,elapsed);
}
