// Orthographic hand-shaped masonry for the four capitals. Only the ground
// footprint collides; painted overhangs and turrets fade above the player.
import {projectSurface,walkingSurfaceHeight} from '../surface.js';
import {project} from '../projection.js';
import {paintVelaronSprite} from './VelaronSpriteArt.js';
import {paintCapitalSprite} from './CapitalSpriteArt.js';

const palettes={
 forest:{mortar:0x353830,shade:0x57544a,stones:[0x817863,0x94896e,0x6d6a53,0xa1987e,0x77705e],rim:0xc2b895,roof:0x695041,roofLight:0x866951,lichen:0x657248,flag:0x60744a},
 north:{mortar:0x333e48,shade:0x4c5862,stones:[0x767e82,0x92999b,0x5e6d76,0xa3a5a0,0x777c78],rim:0xd9e4e6,roof:0x46525c,roofLight:0x9caeb7,lichen:0xc3d7dc,flag:0x567b96},
 ancient:{mortar:0x463d33,shade:0x69584b,stones:[0x91806b,0xa08c72,0x7d695b,0xba9e7d,0x9a8b7c],rim:0xd3be96,roof:0x594a44,roofLight:0x806253,lichen:0x7d7452,flag:0x855047},
 desert:{mortar:0x654b3a,shade:0x94704f,stones:[0xbc9067,0xcb9e71,0xa77b59,0xd4ae83,0xb88964],rim:0xe9c69a,roof:0x8e613e,roofLight:0xb78d63,lichen:0x9b7855,flag:0x508079}
};
const citadelPalette={mortar:0x675e4c,shade:0x7d7159,stones:[0xaca086,0xbab092,0x9b927d,0xc0ad8e,0xb1a488],rim:0xe9d9b1,roof:0x22585a,roofLight:0x438281,lichen:0x70834a,flag:0x26686b};
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const lift=(p,h)=>({x:p.x,y:p.y-h});
const len=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const centre=poly=>poly.reduce((p,q)=>({x:p.x+q.x/poly.length,y:p.y+q.y/poly.length}),{x:0,y:0});
const margin=(poly,amount)=>{const c=centre(poly);return poly.map(p=>mix(c,p,amount));};
const ridge=new Set(['moss-keep','snow-hold','old-citadel','sand-fort','citadel-keep']);
const hash=(a,b,c)=>{let n=Math.imul(a+11,1597334677)^Math.imul(b+19,3812015801)^Math.imul(c+23,2798796415);return ((n^(n>>>16))>>>0)/4294967296;};
function includes(poly,x,y){
 let inside=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a.y>y)!==(b.y>y)&&x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)inside=!inside;}
 return inside;
}
function visibleEdges(poly){
 const y=centre(poly).y;
 return poly.map((p,i)=>{const q=poly[(i+1)%poly.length];return {p,q,span:len(p,q),y:(p.y+q.y)/2};})
  .filter(e=>e.y>y-.001).sort((a,b)=>a.y-b.y);
}
const face=(e,z0,z1,t0=0,t1=1)=>{
 const a=mix(e.p,e.q,t0),b=mix(e.p,e.q,t1);
 return [lift(a,z0),lift(b,z0),lift(b,z1),lift(a,z1)];
};
export function capitalArchitectureShapes(content,d){
 // Masonry stands on level foundations. A wall is not skewed when its
 // footing straddles the height boundary of the upper courtyard.
 const levelBase=d.style?.startsWith('citadel-')?walkingSurfaceHeight(content,d.x,d.y):null;
 const footprint=d.groundFootprint?.map(p=>levelBase===null?projectSurface(p.x,p.y,content):lift(project(p.x,p.y,content.height),levelBase));
 if(footprint?.length!==4||!footprint.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)))return null;
 const h=Math.max(16,Number(d.height)||42),visible=visibleEdges(footprint);
 const top=footprint.map(p=>lift(p,h)),hull=visible.map(e=>face(e,0,h));
 const extra=ridge.has(d.style)?100:d.kind==='capitalWall'?16:d.kind==='capitalTower'?90:d.kind==='capitalGate'?52:35;
 const x=Math.floor(Math.min(...footprint.map(p=>p.x)))-12,right=Math.ceil(Math.max(...footprint.map(p=>p.x)))+12;
 const y=Math.floor(Math.min(...top.map(p=>p.y)))-extra,bottom=Math.ceil(Math.max(...footprint.map(p=>p.y)))+9;
 return {h,footprint,visible,top,hull,bounds:{x,y,right,bottom,width:right-x,height:bottom-y}};
}

export function paintCapitalArchitecture(scene,content,d,depth,textureKey){
 const shape=capitalArchitectureShapes(content,d);if(!shape)return null;
 const velaron=paintVelaronSprite(scene,content,d,depth,shape.footprint);if(velaron)return velaron;
 const approved=paintCapitalSprite(scene,content,d,depth,shape.footprint);if(approved)return approved;
 const {h,footprint,visible,top,hull,bounds}=shape,s=d.style?.startsWith('citadel-')?citadelPalette:palettes[content.id]||palettes.forest;
 const textures=scene.textures,bake=!!(textureKey&&textures&&scene.make?.graphics&&scene.add?.image);
 const masks=[...hull,top];
 const finish=image=>({image,bounds,textureKey:bake?textureKey:undefined,covered:(x,y)=>masks.some(p=>includes(p,x,y))});
 const seed=((Math.round(d.x||0)*13+Math.round(d.y||0)*7)>>>0)%1024;
 const g=bake?scene.make.graphics({add:false}):scene.add.graphics().setDepth(depth).setPosition(bounds.x,bounds.y);
 const pts=poly=>poly.map(p=>({x:p.x-bounds.x,y:p.y-bounds.y}));
 const paint=(poly,color,alpha=1)=>{g.fillStyle(color,alpha).fillPoints(pts(poly),true);};
 const stroke=(poly,color,width=1,alpha=1)=>{g.lineStyle(width,color,alpha).strokePoints(pts(poly),false);};
 const rim=(poly,color,width=1,alpha=1)=>stroke([...poly,poly[0]],color,width,alpha);
 const from=(e,t,h)=>lift(mix(e.p,e.q,t),h);
 const masonry=(e,base,height,index,broken=false)=>{
  const rowCount=Math.max(2,Math.round(height/13)),n=Math.max(1,Math.round(e.span/22)),cit=s===citadelPalette;
  paint(face(e,base,base+height),s.mortar);
  for(let row=0;row<rowCount;row++){
   const z=base+height*row/rowCount,dz=height/rowCount;
   const cuts=[0,...Array.from({length:Math.max(0,n-1)},(_,k)=>(k+1+(hash(k,row,seed+index)-.5)*.8)/n),1];
   for(let j=0;j<cuts.length-1;j++){
    const u=cuts[j],v=cuts[j+1],w=v-u,r=hash(j,row,seed+index*17);
    if(broken&&row===rowCount-1&&height>=25&&r<.28)continue;
    const a=u+(u?Math.min(.018,w*.1):.005),b=v-(v<1?Math.min(.02,w*.13):.005),c=(b-a)*.16;
    const edge=cit?.55:1, p=[from(e,a,z+3*edge),from(e,a+c,z+edge),from(e,b-c,z+edge+r*1.25),from(e,b,z+3*edge),
      from(e,b-c*.45,z+dz-2.6*edge),from(e,a+c,z+dz-(1.6+r*1.1)*edge)];
    paint(p,s.stones[Math.floor(hash(j+13,row,seed+index)*s.stones.length)]);
    if(index)paint(p,s.shade,.24);
    if(s===citadelPalette&&e.span>18){
     for(let k=0;k<4;k++){
      const lo=a+(b-a)*(.18+.64*hash(j+k,row,seed)),hi=Math.min(b-.002,lo+.01+hash(k,j,seed)*.023),z0=z+3+(dz-6)*hash(j,k,seed+row);
      stroke([from(e,lo,z0),from(e,hi,z0+.35)],k%2?0x635b47:0xf0deb4,.77,.31);
     }
    }

    stroke([p[4],p[5]],s.rim,cit?.75:1.05,cit?.33:.48);
    if(r>.64)stroke([mix(p[1],p[2],.22),mix(p[0],p[5],.53)],s.shade,1,.85);
    if((row===0||broken)&&r<.28)paint([p[0],p[2],mix(p[2],p[4],.4),mix(p[0],p[5],.65)],s.lichen,.68);
   }
  }
  stroke([from(e,0,base),from(e,1,base)],s.mortar,2,.75);
 };
 const arch=(e,t,width,base,height,door=false)=>{
  const a=t-width/2,b=t+width/2;
  const opening=[from(e,a,base),from(e,b,base),from(e,b,base+height*.72),from(e,t+width*.29,base+height*.94),
   from(e,t,base+height),from(e,t-width*.29,base+height*.94),from(e,a,base+height*.72)];
  paint(opening,door?0x3c2a22:0x292a28);
  stroke(opening.slice(2),s.rim,2,.77);
  if(door){
   for(const u of [-.25,0,.25])stroke([from(e,t+width*u,base+2),from(e,t+width*u,base+height*.8)],0x896147,1.2,.7);
   stroke([from(e,a,base+height*.49),from(e,b,base+height*.49)],0x23201c,2,.8);
  }else stroke([from(e,t,base+2),from(e,t,base+height*.65)],0xf2bc69,2,.78);
 };
 const flag=(e,t,z)=>{
  const start=from(e,t-.07,z),end=from(e,t+.07,z);
  const a=lift(start,5),b=lift(end,5),c=lift(end,-17),f=lift(start,-17),tip=lift(mix(f,c,.5),-5);
  paint([a,b,c,tip,f],s.flag);rim([a,b,c,tip,f],s.mortar,1,.83);
  stroke([a,b],s.rim,2,.9);
  const center=lift(mix(a,b,.5),-10);
  paint([{x:center.x-3,y:center.y},{x:center.x,y:center.y-4},{x:center.x+3,y:center.y},{x:center.x,y:center.y+4}],s.rim,.9);
 };
 const crenels=(edges,cap,z,step=22,climb=10)=>{
  for(const e of edges){
   const n=Math.max(2,Math.round(e.span/step));
   for(let i=0;i<n;i++){
    const p=face(e,z,z+climb,i/n,(i+.62)/n);
    paint(p,s.stones[(seed+i)%s.stones.length]);rim(p,s.mortar,1,.82);masks.push(p);
    const inside=centre(cap),cover=[p[3],p[2],mix(p[2],lift(inside,climb),.17),mix(p[3],lift(inside,climb),.17)];
    paint(cover,s.rim,.79);masks.push(cover);
   }
  }
 };
 const tiles=(poly,rise,snow=false)=>{
  const long=len(poly[0],poly[1])>=len(poly[1],poly[2]);
  const cap=margin(poly,1.09);
  const line=long?[lift(mix(cap[3],cap[0],.5),rise),lift(mix(cap[1],cap[2],.5),rise)]
     :[lift(mix(cap[0],cap[1],.5),rise),lift(mix(cap[2],cap[3],.5),rise)];
  const faces=long?[[cap[0],cap[1],line[1],line[0]],[cap[3],cap[2],line[1],line[0]],[cap[0],cap[3],line[0]],[cap[1],cap[2],line[1]]]
   :[[cap[0],cap[3],line[1],line[0]],[cap[1],cap[2],line[1],line[0]],[cap[0],cap[1],line[0]],[cap[3],cap[2],line[1]]];
  for(const [i,p] of faces.entries()){paint(p,i===0?s.roofLight:i===1?s.roof:s.stones[2]);rim(p,s.mortar,1.4,.85);masks.push(p);}
  for(const [side,p] of faces.slice(0,2).entries()){
   const n=Math.max(3,Math.round(len(p[0],p[1])/13));
   for(let row=1;row<=5;row++){
    const t=row/6,a=mix(p[0],p[3],t),b=mix(p[1],p[2],t);
    stroke([a,b],s.mortar,1.2,.65);
    for(let i=1;i<n;i++){
     const u=(i-(row%2)*.36)/n;
     stroke([mix(mix(p[0],p[3],t-.14),mix(p[1],p[2],t-.14),u),mix(a,b,u)],s.mortar,1,.55);
    }
    if(snow&&side===0&&row>=4)stroke([a,mix(a,b,.27),mix(a,b,.45)],s.rim,2.4,.82);
   }
  }
  stroke(line,snow?s.rim:s.stones[3],2,.8);
 };
 // The gate is built from arch stones rather than a painted black hole.
 // Its central span is empty, allowing the courtyard behind it to show.
 const basement=()=>paint(margin(footprint,1.08).map(p=>({x:p.x+5,y:p.y+6})),0x282e24,.35);
 const banner=(e,t,z,scale=1)=>{
  const w=Math.min(.12,12*scale/e.span),center=from(e,t,z),a=from(e,t-w,z),b=from(e,t+w,z),c=lift(b,-43*scale),f=lift(a,-43*scale);
  const polygon=[a,b,c,lift(mix(c,f,.5),-6*scale),f];paint(polygon,s.flag);rim(polygon,0xb7a668,1.25,.84);
  const stem=lift(center,-30*scale);
  stroke([stem,lift(stem,22*scale)],0xd4bf7f,1.3);
  for(const sign of [-1,1])for(let i=0;i<3;i++){
   const k=lift(stem,(i+1)*5*scale);
   stroke([k,{x:k.x+sign*(7-i)*scale,y:k.y-6*scale}],0xe2c784,1.7,.95);
  }
  masks.push(polygon);
 };
 const crown=(poly,z,peak=48)=>{
  const cap=margin(poly,1.14).map(p=>lift(p,z)),tip=lift(centre(cap),peak);
  for(let i=0;i<cap.length;i++){
   const a=cap[i],b=cap[(i+1)%cap.length],q=[a,b,tip];
   paint(q,[0x234f50,0x39716a,0x2d605d,0x478078,0x2a5554,0x417c74,0x305f59,0x254e50][i%8]);
   rim(q,0x193e3b,1,.95);masks.push(q);
   for(let j=1;j<=7;j++){
    const t=j/8,lo=mix(a,tip,t),hi=mix(b,tip,t);
    stroke([lo,hi],0x143d3a,1.05,.72);stroke([lift(lo,.95),lift(hi,.95)],0x90a887,.55,.55);
    for(let k=1;k<7;k++){
     const a0=mix(lo,hi,k/7),ahead=mix(mix(a,tip,Math.max(0,t-.11)),mix(b,tip,Math.max(0,t-.11)),k/7+(j%2?.025:0));
     stroke([a0,ahead],0x153b36,.64,.6);
    }
   }
  }
  const o=pts([tip])[0];g.fillStyle(0xd0ab65).fillCircle(o.x,o.y,2.4);
 };
 const ivy=(e,t,z,length,variant=0)=>{
  const leaves=[0x334a36,0x4c653a,0x607a42,0x82934d,0xaba35b];
  let prev=from(e,t,z);
  for(let i=1;i<=length;i++){
   const u=Math.max(.04,Math.min(.96,t+(hash(i,variant,seed)-.5)*.24)),q=from(e,u,z-i*4);
   stroke([prev,q],0x52603b,1.3,.81);prev=q;
   for(let j=0;j<4;j++){
    const a=pts([from(e,Math.max(.025,Math.min(.975,u+(hash(i,j+variant,seed)-.5)*.18)),z-i*4+hash(i,j,variant)*5)])[0];
    const k=hash(j,i+variant,seed);g.fillStyle(leaves[Math.floor(k*leaves.length)],.54+hash(j,i,seed)*.39).fillEllipse(a.x,a.y,2.4+k*3.5,1.7+k*2.7);
   }
  }
 };
 const blindArch=(e,t,width,base,height)=>{
  const a=t-width/2,b=t+width/2,profile=k=>height*(.53+.47*Math.sin(Math.PI*k)**.68);
  const border=Array.from({length:13},(_,i)=>from(e,a+(b-a)*i/12,base+profile(i/12)));
  const outline=[from(e,a,base),from(e,b,base),...border.slice().reverse()];
  paint(outline,0x595443,.40);
  stroke([from(e,a,base),...border,from(e,b,base)],0x5e5140,3.8,.78);
  stroke([from(e,a-.025,base),...border.map(p=>lift(p,1.5)),from(e,b+.025,base)],s.rim,1.85,.88);
  for(let i=0;i<border.length;i++)stroke([border[i],lift(border[i],2.65)],0x6e5e47,.65);
 };
 const lantern=(e,t,z)=>{
  const p=from(e,t,z),a=pts([p])[0];
  g.fillStyle(0xffbb60,.09).fillEllipse(a.x,a.y,24,24);
  g.fillStyle(0xffab49,.17).fillEllipse(a.x,a.y,15,16);
  stroke([lift(p,-8),lift(p,6)],0x40342c,3.6,.98);
  const fire=[{x:p.x-3,y:p.y+3},{x:p.x-3.5,y:p.y-2},{x:p.x+1,y:p.y-9},{x:p.x+4,y:p.y-1},{x:p.x+3,y:p.y+3}];
  paint(fire,0xffad43);paint([lift(p,-1),{x:p.x-1.3,y:p.y-1},{x:p.x+1,y:p.y-5},{x:p.x+2,y:p.y+1}],0xffe6a3);
 };
 if(d.style==='citadel-open-gate'){
  const [backA,frontA,frontB,backB]=footprint;
  const outer=h,spring=76, rise=72, frame=21;
  const panels=[[backA,backB],[frontA,frontB]];
  const hole=t=>spring+rise*(1-Math.abs(2*t-1))**.61;
  const point=(side,t,z)=>lift(mix(...panels[side],t),z);
  // Vault soffit with transverse courses; the opening stays truly transparent.
  const cuts=32;
  for(let i=0;i<cuts;i++){
   const a=i/cuts,b=(i+1)/cuts,za=hole(a),zb=hole(b);
   const q=[point(0,a,za),point(0,b,zb),point(1,b,zb),point(1,a,za)];
   paint(q,[0x534c3e,0x655a48,0x786952,0x5d5547][(i+seed)%4]);
   if(i%2===0)stroke([q[0],q[3]],0x463d33,.9,.77);
  }
  paint(footprint.map(p=>lift(p,outer)),0xa9a087);
  for(const [side,[a,b]] of panels.entries()){
   const e={p:a,q:b,span:len(a,b)},f=(t,z)=>point(side,t,z);
   for(let i=0;i<cuts;i++){
    const u=i/cuts,v=(i+1)/cuts;
    for(let j=0;j<8;j++){
     const z=91+j*12,l=Math.max(z,hole(u)+frame-2),r=Math.max(z,hole(v)+frame-2),hi=Math.min(z+11.5,outer);
     if(l>=hi&&r>=hi)continue;
     const q=[f(u,Math.min(l,hi)),f(v,Math.min(r,hi)),f(v,hi),f(u,hi)];
     paint(q,side?s.stones[(seed+Math.floor((i+(j%2))/4)+j)%s.stones.length]:s.shade);
     if(side)stroke([q[2],q[3]],s.rim,.68,.44);
     masks.push(q);
    }
    const a0=hole(u),b0=hole(v),q=[f(u,a0),f(v,b0),f(v,b0+frame),f(u,a0+frame)];
    paint(q,side?s.stones[(seed+Math.floor(i/2))%s.stones.length]:0x73664e);
    stroke([q[0],q[1]],0x463c30,1.1,.94);
    stroke([q[2],q[3]],s.rim,1.4,.85);
    if(i%2===0)stroke([q[0],q[3]],s.shade,1.1,.92);
    masks.push(q);
   }
   for(const z of [outer-5,outer])stroke([f(0,z),f(1,z)],z===outer?s.rim:0x584d3a,3.2,.92);
   if(side){
    crenels([e],footprint.map(p=>lift(p,outer)),outer,19,12);
    banner(e,.50,outer-4,1.10);
    for(const t of [.09,.91]){ivy(e,t,outer-7,9,Math.floor(t*23));lantern(e,t,81);}
   }
  }
 }else if(d.style==='citadel-tower'){
  basement();
  const o=centre(footprint),gate=d.id.includes('gate-tower');
  const base=Array.from({length:8},(_,i)=>{const a=(i+.5)*Math.PI*2/8,rx=(bounds.width-26)/2,ry=(Math.max(...footprint.map(p=>p.y))-Math.min(...footprint.map(p=>p.y)))/2;return {x:o.x+Math.cos(a)*rx,y:o.y+Math.sin(a)*ry};});
  const sides=visibleEdges(base), wood=gate?30:19, gallery=margin(base,1.13),galleryEdges=visibleEdges(gallery);
  for(const [i,e] of sides.entries()){
   masonry(e,0,h-wood+3,i);
   for(const z of [6,14,h-wood-11,h-wood-5]){paint(face(e,z,z+3),z<18?s.shade:s.stones[3]);stroke([from(e,0,z+3),from(e,1,z+3)],s.rim,.8,.77);}
   arch(e,.5,.18,h*.53,19);
   if(i===sides.length-1){banner(e,.52,h-wood-12,gate?1.06:.73);ivy(e,.22,h*.58,gate?16:9,i);}
   if(i===0&&gate)lantern(e,.46,22);
  }
  for(const [i,e] of galleryEdges.entries()){
   const low=h-wood;
   paint(face(e,low,low+4),0x55422e);
   paint(face(e,low+4,h),i%2?0x987b58:0xb3976a);
   for(const k of [.06,.30,.67,.95]){
    const a=from(e,k,low+1),b=from(e,k,h);
    stroke([a,b],0x513a2a,2.7,.98);stroke([lift(a,.25),lift(b,.25)],0xb49769,1.03,.86);
   }
   for(const k of [.18,.47,.81]){
    const n=from(e,k,low+wood*.35),m=from(e,k,low+wood*.77);
    stroke([n,m],0x382e24,gate?5.4:3.3,.98);stroke([lift(n,1),lift(m,-1)],0xe2bf78,1.1,.81);
   }
   stroke([from(e,0,low+5),from(e,1,low+5)],0x604731,3.3);
   stroke([from(e,0,h-1),from(e,1,h-1)],0xd3a86f,2,.8);
   masks.push(face(e,low,h));
  }
  crown(gallery,h,gate?60:41+(seed%13));
  if(gate){const tip=lift(o,h+60);stroke([tip,lift(tip,13)],0xb99958,1.7,.96);}
 }else if(d.kind==='capitalStall'){
  basement();const roof=footprint.map((p,i)=>lift(p,i<2?h+9:h-3));
  const fabric=[0x4e8b86,0xb8875c,0x738b74,0x9a6f57,0xb69b67,0x6d8d85][seed%6];
  for(let i=0;i<4;i++){stroke([footprint[i],roof[i]],0x59412c,3);stroke([lift(footprint[i],3),roof[i]],0xb09568,1);}
  const table=margin(footprint,.75).map(p=>lift(p,11));paint(table,0x9a7049);rim(table,0x513a2b,2);
  for(let i=0;i<6;i++){
   const q=[mix(roof[0],roof[1],i/6),mix(roof[0],roof[1],(i+1)/6),mix(roof[3],roof[2],(i+1)/6),mix(roof[3],roof[2],i/6)];
   paint(q,i%2?fabric:0xd9c298,.96);rim(q,0x4d5b48,.8,.8);masks.push(q);
   const p=[q[3],q[2],lift(q[2],-5),lift(mix(q[2],q[3],.5),-7),lift(q[3],-5)];
   paint(p,i%2?0x37615e:0xbeab7e);rim(p,0x564f37,.7,.8);
  }
 }else if(d.kind==='capitalFountain'||d.kind==='capitalPlanter'){
  const o=centre(footprint),ww=(bounds.width-24)*.87,dd=ww*.47;
  const ell=(z,w,k,color,a=1)=>{const p=pts([lift(o,z)])[0];g.fillStyle(color,a).fillEllipse(p.x,p.y,ww*w,dd*k);};
  ell(0,1.18,1.15,0x2a3024,.42);ell(3,1,1,0x53594c);
  ell(6,.99,.96,0x8c8971);ell(9,.93,.9,0xc9bd9b);
  if(d.kind==='capitalFountain'){
   ell(10,.80,.77,0x387a7d);ell(10.5,.69,.65,0x66aeaa,.71);
   ell(12,.18,.19,0x675f50);stroke([lift(o,10),lift(o,36)],0xd6c6a6,5);
   ell(30,.27,.25,0x939177);ell(33,.29,.26,0xd0c8aa);ell(33,.23,.19,0x7dbab3);
   for(let i=0;i<10;i++){
    const a=2*Math.PI*i/10,dx=Math.cos(a),dy=Math.sin(a);
    const path=[{x:o.x+dx*4,y:o.y-34+dy*3},{x:o.x+dx*12,y:o.y-35+dy*6},{x:o.x+dx*23,y:o.y-10+dy*12}];
    stroke(path,0xd3f1e4,1.1,.63);stroke([path[1],path[2]],0x91cecb,2.2,.36);
   }
  }else{
   ell(10,.80,.77,0x344430);
   for(let i=0;i<13;i++){
    const x=(hash(i,seed,18)-.5)*ww*.64,y=(hash(seed,i,7)-.5)*dd*.52;
    const q=pts([{x:o.x+x,y:o.y+y-12-hash(i,3,seed)*10}])[0];
    g.fillStyle([0x4c7040,0x769553,0xb39596,0xaeae65,0x5b8347][i%5]).fillEllipse(q.x,q.y,8+(i%3)*3,6+(i%4));
   }
  }
 }else if(d.kind==='capitalWaystone'){
  basement();
  const core=margin(footprint,.30),cap=core.map(p=>lift(p,49));
  paint(top.map(p=>lift(p,-h+6)),s.stones[1]);
  for(const [i,e] of visibleEdges(core).entries())masonry(e,6,43,i);
  for(let i=0;i<4;i++)paint([cap[i],cap[(i+1)%4],lift(centre(core),64)],i%2?0x67999a:0x3e797d);
  const o=centre(core),p=pts([lift(o,40)])[0];
  g.fillStyle(0x82e6df,.15).fillEllipse(p.x,p.y,31,37);
  g.fillStyle(0xb4ffff,.31).fillEllipse(p.x,p.y,12,25);
  const a=lift(o,29),b=lift(o,50);
  stroke([a,{x:a.x-5,y:a.y-10},b,{x:b.x+5,y:b.y+10},a],0xa7f9e7,1.6,.93);
 }else{
 paint(margin(footprint,1.1).map(p=>({x:p.x+4,y:p.y+5})),0x25231c,.39);
 if(d.style==='timber'){
  // Heavy split logs, silhouette with hewn uneven tips and iron bindings.
  for(const [index,e] of visible.entries()){
   const n=Math.max(2,Math.round(e.span/10));
   for(let i=0;i<n;i++){
    const a=i/n,b=(i+1)/n,hi=h-5+hash(i,index,seed)*8;
    const p=[from(e,a,0),from(e,b,0),from(e,b,hi-6),from(e,(a+b)/2,hi),from(e,a,hi-4)];
    paint(p,[0x675341,0x806248,0x977453][(seed+i+index)%3]);rim(p,0x3d342d,1.15,.88);masks.push(p);
    stroke([from(e,a+(b-a)*.52,6),from(e,(a+b)/2,hi-4)],0xc09a70,.9,.62);
    stroke([from(e,a,hi-4),from(e,(a+b)/2,hi)],0xc3b5a2,1.2,.7);
   }
   for(const z of [11,29]){paint(face(e,z,z+5),0x554331);stroke([from(e,0,z+4),from(e,1,z+4)],0x97775a,1,.75);}
  }
 }else{
  visible.forEach((e,i)=>masonry(e,0,h,i,d.style==='fallen'));
  paint(top,s.stones[2]);rim(top,s.mortar,1.15,.9);
  if(d.style==='citadel-wall'){
   const walkway=margin(top,.94);
   paint(walkway,0x77705a);
   for(let i=0;i<4;i++){const a=walkway[i],b=walkway[(i+1)%4];stroke([a,b],0xdacc9f,2,.75);}
   for(const e of visible){
    if(e.span>42){blindArch(e,.51,.63,5,h*.68);if(seed%4===0)banner(e,.53,h-11,.66);if(seed%3===0)ivy(e,.18,h-4,Math.floor(h/5),4);}
    paint(face(e,h-7,h-3),0x9b916f);stroke([from(e,0,h-2),from(e,1,h-2)],s.rim,1.3,.83);
    for(let i=0;i<Math.floor(e.span/17);i++){
     const a=i/Math.floor(e.span/17),b=(i+.64)/Math.floor(e.span/17);
     const block=face(e,h,h+10,a,b);paint(block,s.stones[(seed+i)%s.stones.length]);rim(block,s.shade,1.05,.89);masks.push(block);
     stroke([block[2],block[3]],s.rim,1.4,.84);
     if(i%3===0)for(let k=0;k<5;k++)stroke([from(e,a+(b-a)*.44,h-6-k*3),from(e,a+(b-a)*(.42+hash(k,i,seed)*.51),h-10-k*3)],s.lichen,1.9,.51);
    }
   }
  }else if(d.kind==='capitalWall'){
   for(const e of visible){
    const n=Math.max(2,Math.round(e.span/16));
    for(let i=0;i<n;i++){
     const a=i/n,b=(i+hash(i,6,seed)*.35+.48)/n,z=2+Math.floor(hash(i,2,seed)*7);
     if(d.style==='fallen'&&hash(i,4,seed)<.38)continue;
     const slab=face(e,h,h+z,a,b);paint(slab,s.stones[(seed+i)%s.stones.length]);rim(slab,s.mortar,1,.85);masks.push(slab);
    }
   }
  }else{
   const front=visible.at(-1),castle=ridge.has(d.style);
   if(front){
    arch(front,.52,Math.min(castle?.39:.35,(castle?38:20)/front.span),0,castle?39:28,true);
    for(const t of castle?[.18,.82]:[.22,.81])arch(front,t,Math.min(.11,12/front.span),h*.52,castle?19:10);
   }
   if(d.style==='citadel-keep'){
    const [a,b,c,f]=top, near=[b,c],e={p:lift(b,-h),q:lift(c,-h),span:len(b,c)};
    const cap=margin(top,1.05);
    const ridge=[lift(mix(cap[0],cap[3],.50),65),lift(mix(cap[1],cap[2],.50),65)];
    const gable=[cap[1],cap[2],ridge[1]];
    paint(gable,0xa8926e);rim(gable,0x5d4533,2);masks.push(gable);
    for(const t of [.18,.31,.50,.69,.82]){
     const z=63*(1-Math.abs(t-.50)*2);
     stroke([from({p:near[0],q:near[1]},t,0),from({p:near[0],q:near[1]},t,z)],0x614733,3.2,.90);
    }
    for(const [i,roof] of [[cap[0],cap[1],ridge[1],ridge[0]],[cap[3],cap[2],ridge[1],ridge[0]]].entries()){
     paint(roof,i?0x305b53:0x4f8171);rim(roof,0x253d35,2.5);masks.push(roof);
     for(let k=1;k<11;k++){
      const lo=mix(roof[0],roof[3],k/11),hi=mix(roof[1],roof[2],k/11);
      stroke([lo,hi],0x213e37,1.6,.85);stroke([lift(lo,.95),lift(hi,.95)],0x8fa78a,.67,.76);
      for(let j=1;j<16;j++){
       const t=(j-(k%2)*.45)/16,pp=mix(lo,hi,t);
       stroke([pp,mix(mix(roof[0],roof[3],(k-1)/11),mix(roof[1],roof[2],(k-1)/11),t)],0x254338,.65,.79);
      }
     }
    }
    stroke(ridge,0xc0b081,3,.94);
    for(const t of [.22,.78]){
     blindArch(e,t,.19,32,55);arch(e,t,.10,39,39);banner(e,t,h-8,.76);
    }
    blindArch(e,.50,.32,0,83);arch(e,.50,.25,0,65,true);
    for(const t of [.29,.71])lantern(e,t,20);
    const rose=pts([from({p:near[0],q:near[1]},.50,25)])[0];
    g.fillStyle(0x513d30).fillCircle(rose.x,rose.y,9).fillStyle(0xd0ab6d).fillCircle(rose.x,rose.y,5.5);
    ivy(e,.08,h-13,17,8);
   }else if(castle){
    paint(margin(top,.89),s.shade);crenels(visible,top,h,21,d.style==='old-citadel'?14:10);
    if(front){flag(front,.28,h-18);flag(front,.76,h-18);}
    const centers=d.style==='citadel-keep'?[[.18,.22,34],[.78,.24,39],[.25,.74,31],[.73,.73,45]]:d.style==='moss-keep'?[[.25,.25,41],[.76,.46,22]]:
     d.style==='snow-hold'?[[.23,.25,47],[.76,.26,47]]:
     d.style==='old-citadel'?[[.25,.31,28],[.70,.28,53],[.76,.74,20]]:
     [[.20,.28,23],[.76,.26,33],[.77,.76,22]];
    const map=(u,v)=>mix(mix(top[0],top[1],u),mix(top[3],top[2],u),v);
    for(const [u,v,z] of centers){
     const radius=d.style==='sand-fort'?.18:.16;
     const base=d.style==='moss-keep'?Array.from({length:8},(_,i)=>map(u+Math.cos(i*Math.PI/4)*radius*1.2,v+Math.sin(i*Math.PI/4)*radius*1.2)):
      [map(u-radius,v-radius),map(u+radius,v-radius),map(u+radius,v+radius),map(u-radius,v+radius)];
     const sides=visibleEdges(base),above=base.map(p=>lift(p,z));
     sides.forEach((e,i)=>{masonry(e,0,z,i);arch(e,.5,.21,z*.42,11);masks.push(face(e,0,z));});
     paint(above,s.stones[3]);rim(above,s.mortar,1.3);masks.push(above);
     if(d.style==='citadel-keep')crown(base,z,29);
     else if(d.style==='snow-hold')tiles(above,26,true);
     else if(d.style==='sand-fort'&&z===33){
      const o=centre(above);
      for(const [i,p] of above.entries()){
       const next=above[(i+1)%above.length],p2=lift(mix(o,p,.77),12),q2=lift(mix(o,next,.77),12),tip=lift(o,25);
       const dome=[p,next,q2,tip,p2];paint(dome,i%2?s.roofLight:s.flag);rim(dome,s.mortar,1,.7);masks.push(dome);
      }
     }else crenels(sides,above,z,13,9);
    }
   }else if(d.kind==='capitalTower'){
    crenels(visible,top,h,17,12);
   }else if(content.id==='desert'){
    paint(margin(top,.72),s.roofLight);crenels(visible,top,h,24,5);
    const rimCap=margin(top,.94);rim(rimCap,s.rim,2,.8);
   }else{
    tiles(top,17+(seed%4)*2,content.id==='north');
    const p=lift(mix(centre(top),top[0],.30),14+(seed%4)*2);
    const chimney=[{x:p.x-5,y:p.y+4},{x:p.x+5,y:p.y+6},{x:p.x+5,y:p.y-11},{x:p.x-5,y:p.y-13}];
    paint(chimney,s.stones[1]);rim(chimney,s.mortar,1.2);masks.push(chimney);
   }
  }
 }
 }
 if(!bake)return finish(g);
 // Freeze the illustrated prop into a normal sprite. Depth and fade stay
 // independent; Phaser no longer tessellates every stone on every frame.
 try{g.generateTexture(textureKey,bounds.width,bounds.height);}
 finally{g.destroy();}
 return finish(scene.add.image(bounds.x,bounds.y,textureKey).setOrigin(0).setDepth(depth));
}
