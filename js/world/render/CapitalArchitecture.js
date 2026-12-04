// Settlement-only architecture. The projected faces and shadows share the
// authored collision footprint; the roof overhang is visual, never a blocker.
import {projectSurface} from '../surface.js';

const palette={
 forest:{mortar:0x41493f,dark:0x535f55,body:0x777e70,light:0x9ca08d,trim:0xc2b99a,roof:0x475f58,slope:0x608073,cloth:0x416758,glow:0xffe6a8},
 north:{mortar:0x354956,dark:0x586c7a,body:0x80939e,light:0x9faeb7,trim:0xd9e9ee,roof:0x4e687d,slope:0x809eb5,cloth:0x355e79,glow:0xffe1ad},
 ancient:{mortar:0x53463f,dark:0x776b5d,body:0x9c8b73,light:0xb6a084,trim:0xd9c298,roof:0x465c64,slope:0x637b7e,cloth:0x3e6474,glow:0xffdd9d},
 desert:{mortar:0x785641,dark:0xa27b5a,body:0xc39570,light:0xdab58b,trim:0xe9cba1,roof:0x9f7756,slope:0xc29d71,cloth:0x286a65,glow:0xffdca0}
};
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const lift=(p,h)=>({x:p.x,y:p.y-h});
const len=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const centre=poly=>poly.reduce((p,q)=>({x:p.x+q.x/poly.length,y:p.y+q.y/poly.length}),{x:0,y:0});
const margin=(poly,amount)=>{const c=centre(poly);return poly.map(p=>mix(c,p,amount));};
const includes=(poly,x,y)=>{
 let inside=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const a=poly[i],b=poly[j];if((a.y>y)!==(b.y>y)&&x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)inside=!inside;
 }
 return inside;
};

export function capitalArchitectureShapes(content,d){
 const footprint=d.groundFootprint?.map(p=>projectSurface(p.x,p.y,content));
 if(footprint?.length!==4||!footprint.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)))return null;
 const h=Math.max(16,Number(d.height)||42),middle=centre(footprint);
 const edges=footprint.map((p,i)=>{
  const q=footprint[(i+1)%4];return {p,q,span:len(p,q),front:mix(p,q,.5).y>=middle.y};
 });
 const visible=edges.filter(e=>e.front).sort((a,b)=>mix(a.p,a.q,.5).y-mix(b.p,b.q,.5).y);
 const top=footprint.map(p=>lift(p,h)),hull=visible.map(e=>[e.p,e.q,lift(e.q,h),lift(e.p,h)]);
 const extra=d.kind==='capitalWall'?10:d.kind==='capitalTower'?17:Math.round(h*.38);
 const bounds={x:Math.min(...footprint.map(p=>p.x))-8,right:Math.max(...footprint.map(p=>p.x))+8,
  y:Math.min(...top.map(p=>p.y))-extra-3,bottom:Math.max(...footprint.map(p=>p.y))+5};
 bounds.width=bounds.right-bounds.x;bounds.height=bounds.bottom-bounds.y;
 return {h,footprint,visible,top,hull,bounds};
}

export function paintCapitalArchitecture(scene,content,d,depth){
 const shape=capitalArchitectureShapes(content,d);if(!shape)return null;
 const {h,footprint,visible,top,hull,bounds}=shape,s=palette[content.id]||palette.forest;
 const g=scene.add.graphics().setDepth(depth);g.setPosition(bounds.x,bounds.y);
 const pts=poly=>poly.map(p=>({x:p.x-bounds.x,y:p.y-bounds.y}));
 const paint=(poly,color,alpha=1)=>{g.fillStyle(color,alpha).fillPoints(pts(poly),true);};
 const stroke=(poly,color,width=1,alpha=1)=>{g.lineStyle(width,color,alpha).strokePoints(pts(poly),false);};
 const rim=(poly,color,width=1,alpha=1)=>stroke([...poly,poly[0]],color,width,alpha);
 const face=(e,z0,z1,t0=0,t1=1)=>{
  const a=mix(e.p,e.q,t0),b=mix(e.p,e.q,t1);
  return [lift(a,z0),lift(b,z0),lift(b,z1),lift(a,z1)];
 };
 const base=margin(footprint,1.08).map(p=>({x:p.x+4,y:p.y+4}));
 paint(base,0x151b1c,.29);
 for(const [index,e] of visible.entries()){
  paint(face(e,0,h),index?s.dark:s.body);
  const rows=Math.max(3,Math.round(h/8)),n=Math.max(2,Math.round(e.span/17));
  for(let row=0;row<rows;row++){
   const a=row*h/rows,b=(row+1)*h/rows;
   for(let brick=-1;brick<n;brick++){
    const u=Math.max(0,(brick+(row%2)*.5)/n),v=Math.min(1,(brick+1+(row%2)*.5)/n);
    if(v<=u)continue;
    const salt=(row*17+brick*11+Math.round(d.x||0)+index*5)&7;
    const tile=face(e,a+.35,b-.4,u+(v-u)*.014,v-(v-u)*.014);
    paint(tile,salt<2?s.light:salt>5?s.dark:index?s.body:s.light,salt===0?.37:.2);
    stroke(tile.slice(2,4),s.trim,.65,.25);
    if(u>0)stroke([tile[0],tile[3]],s.mortar,.8,.55);
   }
   stroke([lift(e.p,a),lift(e.q,a)],s.mortar,1,.62);
  }
  paint(face(e,0,Math.min(5,h*.12)),s.mortar,.65);
  paint(face(e,h-4,h),s.light,.64);
  rim(face(e,0,h),s.mortar,1.2,.72);
 }
 paint(top,s.light);rim(top,s.mortar,1.1,.85);
 const roofHull=[];
 const variation=((Math.round(d.x||0)*13+Math.round(d.y||0)*7)>>>0)%7;
 if(d.kind==='capitalHouse'){
  const hall=d.style==='hall';
  const e=visible.reduce((a,b)=>!a||a.span<b.span?b:a,null);
  if(e){
   const door=(x,w,high,style)=>{
    const a=lift(mix(e.p,e.q,x-w/2),1),b=lift(mix(e.p,e.q,x+w/2),1);
    const ia=lift(a,high*.72),ib=lift(b,high*.72),c=lift(mix(a,b,.5),high);
    const arch=[a,b,ib,c,ia];
    paint(arch,s.mortar);rim(arch,s.trim,1.5,.87);
    if(style){stroke([lift(mix(a,b,.5),2),lift(mix(a,b,.5),high*.77)],s.trim,.75,.49);}
   };
   const archway=Math.min(34,h*.6);door(.5,Math.min(.24,23/e.span),archway,true);
   // Small worn quoins and the differently colored service banners make
   // these separate addresses, not a row of otherwise identical blocks.
   for(const a of [.04,.9])for(let row=0;row<Math.max(3,Math.floor(h/12));row++){
    const z=4+row*11,wide=row%2?.052:.077;
    paint(face(e,z,z+7,a,a+wide),s.trim,.21);
   }
   if((hall||variation===0||variation===3)&&e.span>38){
    const t=hall?.75:.69,sz=Math.min(26,h*.42),wide=Math.min(.14,14/e.span);
    const banner=face(e,h-sz-11,h-11,t-wide/2,t+wide/2);
    paint(banner,s.cloth,.92);rim(banner,s.trim,.9,.52);
    stroke([banner[3],banner[2]],s.trim,2,.8);
   }
   const length=Math.min(.11,12/e.span),z=Math.min(27,h*.46);
   for(const t of [.22,.78]){
    paint(face(e,z,z+8,t-length/2,t+length/2),s.mortar);paint(face(e,z+1,z+7,t-length*.27,t+length*.27),s.glow,.85);
    stroke([lift(mix(e.p,e.q,t-length/2),z),lift(mix(e.p,e.q,t+length/2),z)],s.trim,1,.9);
   }
  }
  const cap=margin(top,1.06);
  if(content.id==='desert'){
   paint(cap,s.slope);rim(cap,s.trim,2);
   const recess=margin(cap,.7).map(p=>lift(p,-1));
   paint(recess,s.roof,.55);rim(recess,s.mortar,1,.65);roofHull.push(cap);
  }else{
   const rise=h*(hall?.29:.23+(variation%3)*.035);
   const ridgeline=len(top[0],top[1])>=len(top[1],top[2])
    ? [lift(mix(cap[3],cap[0],.5),rise),lift(mix(cap[1],cap[2],.5),rise)]
    : [lift(mix(cap[0],cap[1],.5),rise),lift(mix(cap[2],cap[3],.5),rise)];
   const long=len(top[0],top[1])>=len(top[1],top[2]);
   const roof=long?[[cap[0],cap[1],ridgeline[1],ridgeline[0]],[cap[3],cap[2],ridgeline[1],ridgeline[0]],[cap[0],cap[3],ridgeline[0]],[cap[1],cap[2],ridgeline[1]]]
     :[[cap[0],cap[3],ridgeline[1],ridgeline[0]],[cap[1],cap[2],ridgeline[1],ridgeline[0]],[cap[0],cap[1],ridgeline[0]],[cap[3],cap[2],ridgeline[1]]];
   for(const [i,p] of roof.entries()){paint(p,i===0?s.slope:i===1?s.roof:s.body);rim(p,s.mortar,1.2,.82);roofHull.push(p);}
   for(const [side,p] of roof.slice(0,2).entries()){
    for(let i=1;i<7;i++){
     const a=mix(p[0],p[3],i/7),b=mix(p[1],p[2],i/7),a0=mix(p[0],p[3],(i-.56)/7),b0=mix(p[1],p[2],(i-.56)/7);
     stroke([a,b],s.trim,.8,content.id==='north'?.48:.29);
     const tileCount=Math.max(3,Math.round(len(a,b)/14));
     for(let k=1;k<tileCount;k++){
      const u=(k-(i%2)*.44)/tileCount;
      stroke([mix(a0,b0,u),mix(a,b,u)],s.mortar,.75,side?.50:.31);
     }
    }
   }
   stroke(ridgeline,s.trim,1.8,.85);
  }
 }else{
  const climb=d.kind==='capitalTower'?13:8;
  const shelf=margin(top,d.kind==='capitalTower'?1.06:1.04);
  paint(shelf,s.body);rim(shelf,s.trim,1.3,.8);
  const inset=margin(shelf,d.kind==='capitalTower'?.72:.69);paint(inset,s.mortar,.64);
  for(const e of visible){
   const number=Math.max(2,Math.round(e.span/19));
   for(let i=0;i<number;i++){
    const a=i/number,b=(i+.62)/number,stone=face(e,h,h+climb,a,b);
    paint(stone,s.body);rim(stone,s.mortar,1,.8);roofHull.push(stone);
    const cap=[stone[3],stone[2],mix(stone[2],centre(top),.14),mix(stone[3],centre(top),.14)];
    paint(cap,s.trim);rim(cap,s.mortar,.9,.75);
   }
  }
  if(d.kind==='capitalTower'){
   const e=visible.reduce((a,b)=>!a||a.span<b.span?b:a,null);
   if(e){
    const lower=h*.31,upper=h*.76,flag=face(e,lower,upper,.36,.63);
    paint(flag,s.cloth);rim(flag,s.trim,1.05,.8);
    const crest=mix(flag[0],flag[2],.5);paint([{x:crest.x-4,y:crest.y},{x:crest.x,y:crest.y-6},{x:crest.x+4,y:crest.y},{x:crest.x,y:crest.y+6}],s.trim,.95);
   }
  }
 }
 const masks=[...hull,top,...roofHull];
 return {image:g,bounds,covered:(x,y)=>masks.some(p=>includes(p,x,y))};
}
