// Orthographic hand-shaped masonry for the four capitals. Only the ground
// footprint collides; painted overhangs and turrets fade above the player.
import {projectSurface} from '../surface.js';
import {paintCapitalSprite} from './CapitalSpriteArt.js';

const palettes={
 forest:{mortar:0x353830,shade:0x57544a,stones:[0x817863,0x94896e,0x6d6a53,0xa1987e,0x77705e],rim:0xc2b895,roof:0x695041,roofLight:0x866951,lichen:0x657248,flag:0x60744a},
 north:{mortar:0x333e48,shade:0x4c5862,stones:[0x767e82,0x92999b,0x5e6d76,0xa3a5a0,0x777c78],rim:0xd9e4e6,roof:0x46525c,roofLight:0x9caeb7,lichen:0xc3d7dc,flag:0x567b96},
 ancient:{mortar:0x463d33,shade:0x69584b,stones:[0x91806b,0xa08c72,0x7d695b,0xba9e7d,0x9a8b7c],rim:0xd3be96,roof:0x594a44,roofLight:0x806253,lichen:0x7d7452,flag:0x855047},
 desert:{mortar:0x654b3a,shade:0x94704f,stones:[0xbc9067,0xcb9e71,0xa77b59,0xd4ae83,0xb88964],rim:0xe9c69a,roof:0x8e613e,roofLight:0xb78d63,lichen:0x9b7855,flag:0x508079}
};
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const lift=(p,h)=>({x:p.x,y:p.y-h});
const len=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const centre=poly=>poly.reduce((p,q)=>({x:p.x+q.x/poly.length,y:p.y+q.y/poly.length}),{x:0,y:0});
const margin=(poly,amount)=>{const c=centre(poly);return poly.map(p=>mix(c,p,amount));};
const ridge=new Set(['moss-keep','snow-hold','old-citadel','sand-fort']);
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
 const footprint=d.groundFootprint?.map(p=>projectSurface(p.x,p.y,content));
 if(footprint?.length!==4||!footprint.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)))return null;
 const h=Math.max(16,Number(d.height)||42),visible=visibleEdges(footprint);
 const top=footprint.map(p=>lift(p,h)),hull=visible.map(e=>face(e,0,h));
 const extra=ridge.has(d.style)?100:d.kind==='capitalWall'?16:d.kind==='capitalTower'?25:35;
 const x=Math.floor(Math.min(...footprint.map(p=>p.x)))-12,right=Math.ceil(Math.max(...footprint.map(p=>p.x)))+12;
 const y=Math.floor(Math.min(...top.map(p=>p.y)))-extra,bottom=Math.ceil(Math.max(...footprint.map(p=>p.y)))+9;
 return {h,footprint,visible,top,hull,bounds:{x,y,right,bottom,width:right-x,height:bottom-y}};
}

export function paintCapitalArchitecture(scene,content,d,depth,textureKey){
 const shape=capitalArchitectureShapes(content,d);if(!shape)return null;
 const approved=paintCapitalSprite(scene,content,d,depth,shape.footprint);if(approved)return approved;
 const {h,footprint,visible,top,hull,bounds}=shape,s=palettes[content.id]||palettes.forest;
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
  const rowCount=Math.max(2,Math.round(height/13)),n=Math.max(1,Math.round(e.span/22));
  paint(face(e,base,base+height),s.mortar);
  for(let row=0;row<rowCount;row++){
   const z=base+height*row/rowCount,dz=height/rowCount;
   const cuts=[0,...Array.from({length:Math.max(0,n-1)},(_,k)=>(k+1+(hash(k,row,seed+index)-.5)*.8)/n),1];
   for(let j=0;j<cuts.length-1;j++){
    const u=cuts[j],v=cuts[j+1],w=v-u,r=hash(j,row,seed+index*17);
    if(broken&&row===rowCount-1&&height>=25&&r<.28)continue;
    const a=u+(u?Math.min(.018,w*.1):.005),b=v-(v<1?Math.min(.02,w*.13):.005),c=(b-a)*.16;
    const p=[from(e,a,z+3),from(e,a+c,z+1),from(e,b-c,z+1+r*1.6),from(e,b,z+3),
      from(e,b-c*.45,z+dz-2.6),from(e,a+c,z+dz-1.6-r*1.1)];
    paint(p,s.stones[Math.floor(hash(j+13,row,seed+index)*s.stones.length)]);
    if(index)paint(p,s.shade,.24);
    stroke([p[4],p[5]],s.rim,1.05,.48);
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
  if(d.kind==='capitalWall'){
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
   if(castle){
    paint(margin(top,.89),s.shade);crenels(visible,top,h,21,d.style==='old-citadel'?14:10);
    if(front){flag(front,.28,h-18);flag(front,.76,h-18);}
    const centers=d.style==='moss-keep'?[[.25,.25,41],[.76,.46,22]]:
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
     if(d.style==='snow-hold')tiles(above,26,true);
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
 if(!bake)return finish(g);
 // Freeze the illustrated prop into a normal sprite. Depth and fade stay
 // independent; Phaser no longer tessellates every stone on every frame.
 try{g.generateTexture(textureKey,bounds.width,bounds.height);}
 finally{g.destroy();}
 return finish(scene.add.image(bounds.x,bounds.y,textureKey).setOrigin(0).setDepth(depth));
}
