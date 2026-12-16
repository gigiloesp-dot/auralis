import {project} from '../projection.js';
import {terrainSurfaceHeight} from '../surface.js';
import {bridgePoint,bridgeDeckHeight} from '../regionalBridges.js';

// The approved concept sheet is a set of painted location studies, not
// transparent sprites. Rebuild the four objects in world space so the hero
// can climb the deck and pass behind the near railing from either end.
export const BRIDGE_DESIGNS=Object.freeze({
 forest:Object.freeze({concept:1,deck:'oak',rail:'double timber',arches:1,base:0xb97941,light:0xefba73,shade:0x5c3621,wall:0x7d8267,mortar:0x3c4538,cap:0xb7b393,detail:0x738642}),
 north:Object.freeze({concept:3,deck:'gray flagstone',rail:'snow and X-brace',arches:2,base:0x9a9da0,light:0xe6e1d9,shade:0x545e68,wall:0x798795,mortar:0x384653,cap:0xb9c8d3,detail:0xe9f7fe}),
 ancient:Object.freeze({concept:5,deck:'weathered flagstone',rail:'broken stone coping',arches:3,base:0x858672,light:0xc2bfa5,shade:0x464d40,wall:0x707564,mortar:0x353c34,cap:0xaaa994,detail:0x7e8d44}),
 desert:Object.freeze({concept:7,deck:'sandstone ashlar',rail:'terracotta frieze',arches:1,base:0xd9a66c,light:0xf9d29b,shade:0x835134,wall:0xc1925c,mortar:0x704126,cap:0xefbf82,detail:0xa95538}),
});
const mix=(a,b,t)=>{let c=0;for(const shift of [0,8,16])c|=Math.round(((a>>shift)&255)*(1-t)+((b>>shift)&255)*t)<<shift;return c;};
const random=(i,j=0)=>{const a=Math.sin(i*12.9898+j*41.231)*43758.5453;return a-Math.floor(a);};
const bounded=(x,a,b)=>Math.max(a,Math.min(x,b));
const fill=(g,ps,c,a=1)=>g.fillStyle(c,a).fillPoints(ps,true);
const line=(g,ps,w,c,a=1)=>g.lineStyle(w,c,a).strokePoints(ps,false);
const dot=(g,p,w,h,c,a=1)=>g.fillStyle(c,a).fillEllipse(p.x,p.y,w,h);

export function paintReferenceBridge(scene,content,b){
 const t=b.capitalBridge?{...BRIDGE_DESIGNS.ancient,base:0xa99c80,light:0xe6d6ad,shade:0x5c584a,wall:0x8a8268,cap:0xd3c5a0}:BRIDGE_DESIGNS[content.id],wood=t.concept===1,snow=t.concept===3,old=t.concept===5,sand=t.concept===7;
 const deck=scene.add.graphics().setName(b.id+'-deck').setDepth(-98900),objects=[deck],L=b.halfLength,D=b.halfDeck;
 const H=u=>bridgeDeckHeight(b,u);
 const ground=(u,v,z=0)=>{const q=bridgePoint(b,u,v),p=project(q.x,q.y,content.height);p.y-=terrainSurfaceHeight(content,q.x,q.y)+z;return p;};
 const p=(u,v,z=0)=>ground(u,v,H(u)+z);
 const sideNear=b.ux-b.uy>=0?1:-1;
 const rect=(fn,u,v,w,d,z=0)=>[fn(u,v,z),fn(u+w,v,z),fn(u+w,v+d,z),fn(u,v+d,z)];
 const box=(g,fn,u,v,w,d,z,h,top,face,dark)=>{
  const a=rect(fn,u,v,w,d,z),q=rect(fn,u,v,w,d,z+h);
  for(const [i,j,c]of [[0,1,dark],[3,0,dark],[1,2,face],[2,3,dark]])fill(g,[a[i],a[j],q[j],q[i]],c);
  fill(g,q,top);line(g,[q[0],q[1],q[2]],.85,mix(top,0xffe6bf,.42),.8);
 };
 const archSpan=L*(wood?.73:snow?.76:old?.82:.81),bay=archSpan*2/t.arches;
 const archAt=u=>{
  const q=(u+archSpan)/bay;
  if(q<0||q>=t.arches)return b.capitalBridge?-26:-7;
  const span=q-Math.floor(q),edge=wood?.065:old?.09:.075,k=(span-edge)/(1-2*edge);
  const a=k>0&&k<1?Math.sqrt(Math.max(0,1-(2*k-1)**2)):0;
  // Spring at the waterline, with a silhouetted masonry ring below the deck.
  if(b.capitalBridge)return Math.min(H(u)-8,-26+a*(H(u)+20));
  return Math.min(H(u)-(wood?5:7),-7+a*(wood?H(u)+1:snow?25:old?30:44));
 };
 // Occluded parts paint first; shade the water without blocking its collision.
 for(const side of [-sideNear,sideNear]){
  const v=side*D, front=side===sideNear;
  // The cut-stone foundation is wider at its base. This exposes the
  // underside even when the approach points almost directly at the camera.
  const inclination=front?(wood?.34:snow?.45:old?.55:.59):.10;
  const face=(u,z)=>ground(u,v+side*inclination*Math.max(0,H(u)-z),z);
  for(let i=0;i<60;i++){
   const a=-L+2*L*i/60,z=-L+2*L*(i+1)/60,va=archAt(a),vz=archAt(z);
   const inner=wood?(front?0x865330:0x68462c):front?t.wall:mix(t.wall,t.mortar,.35);
   fill(deck,[p(a,v,-2),p(z,v,-2),face(z,vz),face(a,va)],inner);
   if(!wood){
    for(let k=0;k<8;k++){
     const y=k*(sand?8:6)-(b.capitalBridge?27:4),bands=sand?7:5,aLo=Math.max(y,va+2),zLo=Math.max(y,vz+2),aHi=Math.min(y+bands,H(a)-2),zHi=Math.min(y+bands,H(z)-2);
     if(aHi-aLo<1||zHi-zLo<1)continue;
     const c=mix(t.wall,random(i,k)>.5?t.cap:t.mortar,.12+random(k,i)*.34);
     fill(deck,[face(a+.16,aLo),face(z-.13,zLo),face(z-.13,zHi),face(a+.16,aHi)],c);
     if((i+k)%2===0)line(deck,[face(a+.4,aHi),face(z-.4,zHi)],.72,t.cap,.58);
    }
    const aaa=Math.min(H(a)-2,va+(sand?7:5.4)),zzz=Math.min(H(z)-2,vz+(sand?7:5.4));
    fill(deck,[face(a,va),face(z,vz),face(z,zzz),face(a,aaa)],mix(t.wall,t.cap,.20+random(i,25)*.46));
    if(i%2===0)line(deck,[face(a,va),face(a,aaa)],.85,t.mortar,.8);
    if(sand&&i%3===0)line(deck,[face(a,H(a)-4),face(z,H(z)-4)],2.3,t.detail,.89);
   }else{
    line(deck,[face(a,va+3.1),face(z,vz+3.1)],1.9,t.light,.66);
    line(deck,[p(a,v,-3),p(z,v,-3)],1.35,t.light,.72);
    if(i%3===0)line(deck,[p(a,v,-4),face(a,va+3.1)],2.25,0x563a28,.72);
   }
   line(deck,[face(a,va),face(z,vz)],wood?2.45:2.9,t.mortar,.92);
  }
 }
 // The oak bow rests on moss-covered stacked abutments; stone bridges have
 // heavy architectural piers, not thin wood supports with a gray tint.
 const supports=wood?[-.71,.71]:Array.from({length:t.arches+1},(_,i)=>(-archSpan+i*bay)/L);
 for(const [i,k] of supports.entries()){
  const u=k*L,w=wood?17:old?13:sand?23:15,extra=wood?7:old?10:7;
  for(const s of [-sideNear,sideNear]){
   const v=s>0?D-3:-D-extra;
   if(b.capitalBridge)for(let y=-26;y<0;y+=6){
    box(deck,ground,u-w*.63,v,w+4,extra+3,y,6,t.wall,mix(t.wall,t.mortar,.17),t.mortar);
   }
   box(deck,ground,u-w*.62,v,w+5,extra+3,-2,6,t.wall,t.mortar,t.mortar);
   const blocks=Math.max(2,Math.floor((H(u)+4)/6));
   for(let j=0;j<blocks;j++){
    const shift=j%2?2:0;
    for(let q=0;q<2;q++){
     box(deck,ground,u-w/2+q*w/2-shift,v+1,w/2+.5,extra,1+j*6,5.75,mix(t.wall,t.cap,.16+random(j,i+q)*.32),t.wall,t.mortar);
     if((wood||old)&&random(j,i+q)>.52){
      const o=ground(u-w/2+q*w/2+2,v+2,7+j*6);
      dot(deck,o,4+random(i,j)*5,2.1,t.detail,.89);
     }
    }
   }
   if(old&&i>0&&i<t.arches){
    const f=s>0?D+extra+.25:-D-extra-.25,y=Math.max(5,H(u)*.53);
    fill(deck,[ground(u-5,f,y),ground(u,f,y+7),ground(u+5,f,y),ground(u,f,y-7)],t.mortar);
    line(deck,[ground(u-5,f,y),ground(u,f,y+7),ground(u+5,f,y),ground(u,f,y-7),ground(u-5,f,y)],1.12,t.cap,.95);
   }
  }
 }

 // Paint the deck last. Boards, staggered slate, weathered cobbles and large
 // desert ashlar have separate joints, dimensions and silhouette.
 const rows=Math.ceil(2*L/(wood?7:sand?16:old?10:13)),du=2*L/rows;
 for(let i=0;i<rows;i++){
  const u=-L+i*du,uu=u+du;
  const edge=(u,v,z)=>p(u,v,z);
  fill(deck,rect(edge,u,-D,du+.18,D*2),mix(t.base,t.shade,.25));
  if(wood){
   const c=mix(t.base,random(i)>.48?t.light:t.shade,.13+random(i,2)*.28);
   fill(deck,rect(edge,u+.48,-D+.9,du-.68,2*D-1.8),c);
   line(deck,[p(u+.7,-D+1),p(u+.7,D-1)],.85,t.light,.75);
   for(let j=0;j<8;j++){
    const v=-D+j*2*D/8+random(i,j)*6,len=7+random(j,i)*22,x=u+1.5+random(i,j+11)*(du-3);
    const v2=Math.min(D-2,v+len);
    line(deck,[p(x,v),p(x+.45,v2-2),p(x+.2,v2)],.63,j%3===0?t.shade:t.light,.45);
   }
   // Worn iron nails sit into, rather than float above, the plank.
   for(const v of [-D+4,D-4]){
    const nail=p(uu-2,v);
    dot(deck,nail,2.4,1.8,0x563323,.85);dot(deck,nail,1.4,1.05,0x4c4942);
    dot(deck,{x:nail.x-.42,y:nail.y-.35},.85,.56,0xc3b292,.78);
   }
   if(i%4===1){
    const knotV=(random(i,17)-.5)*D*1.25,knotted=p(u+du*.55,knotV);
    dot(deck,knotted,2.65,4.2,t.shade,.54);
    line(deck,[p(u+du*.38,knotV-5),p(u+du*.69,knotV-2),p(u+du*.67,knotV+3),p(u+du*.40,knotV+7)],.68,t.light,.63);
   }
  }else{
   const across=sand?18:old?10:13;
   for(let j=-1;j<Math.ceil(2*D/across);j++){
    const x=-D+j*across+(i%2?across/2:0),lo=bounded(x+.5,-D+.7,D-.7),hi=bounded(x+across-.5,-D+.7,D-.7);
    if(hi-lo<.8)continue;
    const c=mix(t.base,random(i,j)>.44?t.light:t.shade,.15+random(j,i)*.35);
    const a=rect(edge,u+.58,lo,du-.86,hi-lo);
    fill(deck,a,c);line(deck,[a[3],a[0],a[1]],.83,t.light,.61);
    const v=lo+(hi-lo)*.62,y=u+du*(.38+random(i+1,j)*.3);
    line(deck,[p(y,v-1),p(y-.6,v+1),p(y+.7,Math.min(hi,v+2.6))],.62,t.shade,.31);
    if((i+j)%3===0){
     const chipped=p(u+du*.8,lo+(hi-lo)*.76);
     dot(deck,chipped,1.55,1.04,t.shade,.47);
     dot(deck,{x:chipped.x-.32,y:chipped.y-.5},1.04,.64,t.light,.48);
    }
    if(old&&random(i,j+9)>.75)line(deck,[p(u+.58,lo),p(u+du*.58,lo+.9),p(u+du*.68,Math.min(lo+4,hi))],1.7,t.detail,.84);
   }
   if(snow)for(const v of [-D+2,D-2]){
    const f=p(u+du*.28,v+Math.sign(-v)*random(i)*2.8);
    dot(deck,f,4+random(i)*6,2.4,t.detail,.91);
   }
  }
 }

 const bays=Math.ceil(L*2/(wood?22:snow?27:old?16:24)),len=2*L/bays;
 for(const side of [-sideNear,sideNear]){
  const v=side*(D-1.2);
  for(let i=0;i<bays;i++){
   const a=-L+i*len,z=a+len,m=(a+z)/2,pt=bridgePoint(b,m,v),h=terrainSurfaceHeight(content,pt.x,pt.y);
   const g=scene.add.graphics().setName(b.id+(side===sideNear?'-near-':'-far-')+i).setDepth(pt.x+pt.y+(h+H(m))*Math.SQRT1_2);
   objects.push(g);
   if(wood||snow){
    const oak=wood?0x986039:0x825c43,glint=wood?0xe0a362:0xbe8d62;
    for(const y of wood?[8,17]:[5,15]){
     fill(g,[p(a,v,y),p(z,v,y),p(z,v,y+3.1),p(a,v,y+3.1)],oak);
     line(g,[p(a,v,y+3.1),p(z,v,y+3.1)],1.05,glint,.98);
    }
    if(snow){
     for(const [x,y] of [[a,z],[z,a]]){line(g,[p(x,v,6),p(y,v,16)],3,0x654730);line(g,[p(x,v,7),p(y,v,17)],.85,glint,.95);}
     if(i%3===0||i===bays-1)box(g,p,a-3.3,v-3,6.6,6,0,23,0xe9f1f3,0x8e9ba8,0x586673);
     else box(g,p,a-1.8,v-1.8,3.8,3.6,0,20,glint,oak,0x4c3226);
     if(i%4===1){const lamp=p(a,v,30);line(g,[p(a,v,18),p(a,v,33),p(a+4,v,33)],2.5,0x6d4a36);dot(g,lamp,15,12,0xffb345,.18);dot(g,lamp,5,7,0xffc258,.98);dot(g,lamp,2.2,4,0xffefd7);}
    }else{
     box(g,p,a-2.4,v-2.5,4.8,5,0,23,0xe7b27b,0x9a6037,0x69422a);
     dot(g,p(a,v,15),1.3,1.5,0x493122);
    }
    if(i===bays-1)box(g,p,z-3,v-3,5,6,0,wood?23:21,wood?glint:0xe7eff1,wood?oak:t.wall,t.shade);
   }else if(old){
    const broken=b.capitalBridge?9:i%6===2?3:i%5===1?6:9;
    box(g,p,a+.3,v-2.7,len-.75,5.4,0,broken,t.cap,t.wall,t.mortar);
    if(i%3===0||i===bays-1)box(g,p,a-.4,v-3.8,7.2,7.6,0,b.capitalBridge?17:13,t.cap,t.wall,t.mortar);
    if(i%3!==1){const o=p(m,v,broken+.5);dot(g,o,5+random(i)*4,2.5,t.detail,.95);}
   }else{
    box(g,p,a+.15,v-2.9,len-.3,5.8,0,9,t.cap,t.wall,t.mortar);
    for(const s of [-.03,1]){const e=v+s*2.9;line(g,[p(a,e,5),p(z,e,5)],2.5,t.detail,.96);
     for(let q=a+4;q<z-3;q+=6)line(g,[p(q-1.8,e,4.4),p(q,e,6.15),p(q+1.8,e,4.4)],.66,0xf2bc7c,.93);}
    if(i%2===0||i===bays-1){box(g,p,a-2.5,v-3.7,5.9,7.4,0,14,t.cap,t.wall,t.mortar);
     const f=v+2.95*side;
     line(g,[p(a-.8,f,7),p(a-.8,f,10),p(a+.45,f,11.3),p(a+1.6,f,10),p(a+1.6,f,7)],.82,t.detail,.95);}
   }
  }
 }
 return objects;
}
