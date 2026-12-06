import {project} from '../projection.js';
import {CITADEL as A,citadelFor} from '../riverhavenCitadel.js';
import {paintReferenceBridge} from './ReferenceBridgeArt.js';

const stone=[0xafa181,0xa6997d,0xb5a889,0xb1a389,0x9e947d,0xae9e83,0xbbae90];
const cold=[0x8e8875,0xa19781,0xa29883,0x938a76,0xa79d85];
const mix=(p,q,t)=>({x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t});
const hash=(x,y,n=0)=>((Math.imul(x+73871,2654435761)^Math.imul(y+62169,1597334677)^Math.imul(n+31,2246822519))>>>0)/4294967296;
const fill=(g,p,col,k=1)=>g.fillStyle(col,k).fillPoints(p,true);
const line=(g,p,w,col,k=1)=>g.lineStyle(w,col,k).strokePoints(p,false);
const lift=(p,z)=>({x:p.x,y:p.y-z});
const localPoint=(c,ctx,x,y,h=0)=>lift(project(c.x+x,c.y+y,ctx.height),h);
const terraceDepth=-99050;

export function paintCitadelWater(g,content,chunk){
 const c=citadelFor(content);if(!c||Math.abs(c.x-chunk.x-chunk.width/2)>A.outerX+chunk.width/2+24||Math.abs(c.y-chunk.y-chunk.height/2)>A.outerY+chunk.height/2+24)return;
 const at=(u,v)=>({x:c.x+u-chunk.x,y:c.y+v-chunk.y});
 const polygon=(rx,ry)=>[[-rx,-ry*.84],[-rx*.84,-ry],[rx*.84,-ry],[rx,-ry*.84],[rx,ry*.84],[rx*.84,ry],[-rx*.84,ry],[-rx,ry*.84]].map(([u,v])=>at(u,v));
 fill(g,polygon(A.outerX+12,A.outerY+12),0x526755,.76);
 fill(g,polygon(A.outerX,A.outerY),0x326963);
 fill(g,polygon(A.outerX-7,A.outerY-7),0x45827a);
 fill(g,polygon(A.outerX-18,A.outerY-17),0x2d6466);
 fill(g,polygon(A.outerX-34,A.outerY-33),0x254e59);
 // The inner shore is edged in dark layered stone, like a low foundation.
 g.fillStyle(0x415b4c).fillRect(c.x+A.left-13-chunk.x,c.y+A.top-13-chunk.y,A.right-A.left+26,A.bottom-A.top+26);
 g.fillStyle(0x7d7b62).fillRect(c.x+A.left-chunk.x,c.y+A.top-chunk.y,A.right-A.left,A.bottom-A.top);
 // Eroded rock toes and vegetation under the masonry. These are part of
 // the baked water bed and do not extend walkable land.
 for(const side of ['east','west','south','north'])for(let n=0;n<27;n++){
  const eastwest=side==='east'||side==='west',sign=side==='east'||side==='south'?1:-1;
  const edge=eastwest?A.right:A.bottom,spread=eastwest?A.bottom:A.right;
  const run=-spread+30+n*(spread*2-60)/26+(hash(n,sign,2)-.5)*15;
  if(side==='east'&&Math.abs(run)<A.gate+21)continue;
  const out=edge+12+hash(n,sign,3)*22,u=eastwest?sign*out:run,v=eastwest?run:sign*out;
  const scale=7+hash(n,sign,4)*10,r=at(u,v);
  if(r.x<-24||r.y<-24||r.x>chunk.width+24||r.y>chunk.height+24)continue;
  g.fillStyle(0x1d3d3b,.38).fillEllipse(r.x+1,r.y+4,scale*2.85,scale*1.35);
  const a=pts([[-.95,.18],[-.65,-.62],[.25,-.87],[.77,-.53],[1.05,.17],[.53,.61],[-.68,.58]]);
  function pts(q){return q.map(([x,y])=>({x:r.x+x*scale,y:r.y+y*scale}));}
  fill(g,a,0x676851,.94);
  fill(g,[a[0],a[1],a[2],a[3],...pts([[.26,-.04],[-.44,.09]])],0xa7a17f,.91);
  line(g,[a[0],a[1],a[2]],1,0xc3b794,.73);
  line(g,pts([[.25,-.62],[.22,-.21],[.42,.19]]),.93,0x575a48,.85);
  if(hash(n,sign,23)>.35)for(let j=0;j<7;j++){
   const k=pts([[(hash(n,j,5)-.5),-.38+(hash(j,n,7)-.5)*.49]])[0];
   g.fillStyle([0x4a6138,0x78914d,0x829447][j%3],.93).fillEllipse(k.x,k.y,4.7,3.8);
  }
  line(g,pts([[-.92,.65],[-.46,.75],[.48,.76],[.91,.54]]),1,0xa5d4c2,.52);
 }
 const l=Math.max(-A.outerX,chunk.x-c.x-32),r=Math.min(A.outerX,chunk.x+chunk.width-c.x+32),t=Math.max(-A.outerY,chunk.y-c.y-24),b=Math.min(A.outerY,chunk.y+chunk.height-c.y+24);
 const water=(u,v)=>Math.abs(u)<A.outerX-6&&Math.abs(v)<A.outerY-7&&Math.abs(u)/A.outerX+Math.abs(v)/A.outerY<1.78&&(u<A.left-17||u>A.right+17||v<A.top-17||v>A.bottom+17);
 for(let j=Math.floor(t/12);j<=Math.floor(b/12);j++)for(let i=Math.floor(l/30);i<=Math.floor(r/30);i++){
  const u=i*30+hash(i,j)*18,v=j*12+hash(i,j,7)*11,w=5+hash(i,j,2)*19;
  if(!water(u-w,v)||!water(u+w,v))continue;
  const col=(i+j)%3===0?0xc0ebe1:(i+j)%2?0x73c1b5:0x183f4e;
  line(g,[at(u-w,v+.9),at(u-w*.37,v-1),at(u+w*.61,v+.9),at(u+w,v)],1.5,col,.20+hash(j,i,3)*.33);
  if((i+j)%7===0)line(g,[at(u-w*.43,v+3),at(u+w*.48,v+3.1)],.85,0xf2fbe1,.53);
 }
}
export function paintCitadelFloors(scene,content,chunk,key,textureKeys=[]){
 const c=citadelFor(content);
 if(!c||!scene.add?.graphics)return [];
 const left=Math.max(A.left,chunk.x-c.x),right=Math.min(A.right,chunk.x+chunk.width-c.x),
       top=Math.max(A.top,chunk.y-c.y),bottom=Math.min(A.bottom,chunk.y+chunk.height-c.y);
 const objects=[];
 const p=(u,v,z=0)=>localPoint(c,content,u,v,z),quad=(u,v,u2,v2,h)=>[p(u,v,h),p(u2,v,h),p(u2,v2,h),p(u,v2,h)];
 if(left<right&&top<bottom){
  const bake=key&&scene.make?.graphics&&scene.textures?.exists&&scene.add?.image;
  const g=bake?scene.make.graphics({add:false}):scene.add.graphics();
  const corners=[...quad(left,top,right,bottom,0),...quad(left,top,right,bottom,A.levelHeight)],
   ox=Math.floor(Math.min(...corners.map(p=>p.x)))-2,oy=Math.floor(Math.min(...corners.map(p=>p.y)))-2;
  const base=(u,v,u2,v2,h)=>quad(u,v,u2,v2,h).map(p=>bake?{x:p.x-ox,y:p.y-oy}:p);

  const tiles=(lx,rx,ty,by,z,upper)=>{
   if(lx>=rx||ty>=by)return;
   fill(g,base(lx,ty,rx,by,z),upper?0x827561:0x817563);
   for(let j=Math.floor(ty/23);j*23<by;j++)for(let i=Math.floor((lx-(j&1)*15)/30);i*30+(j&1)*15<rx;i++){
    const u=i*30+(j&1)*15,v=j*23,la=Math.max(lx,u+.55),ra=Math.min(rx,u+29.45),ta=Math.max(ty,v+.53),ba=Math.min(by,v+22.45);
    if(la>=ra||ta>=ba)continue;
    const q=base(la,ta,ra,ba,z),k=hash(i,j,3);
    const col=Math.abs(v)<53?stone[(i+j+700)%stone.length]:upper?stone[Math.floor(k*stone.length)]:cold[Math.floor(k*cold.length)];
    const ch=(u,v,n)=>mix(u,v,.055+.12*hash(i+n,j,9));
    const edges=q.flatMap((p,k)=>[ch(p,q[(k+3)%4],k),ch(p,q[(k+1)%4],k+5)]);
    fill(g,edges,col);
    line(g,[edges[6],edges[7],edges[0],edges[1],edges[2]],.68,0xe3d3ab,.36);
    for(let n=0;n<3;n++){const q0=mix(mix(q[0],q[1],hash(n,j,i)),mix(q[2],q[3],hash(j,n,i)),.29+.48*hash(i,n,j));g.fillStyle(n%2?0xcfc2a1:0x575544,.23).fillEllipse(q0.x,q0.y,2+3*hash(n,i,j),1.2);}
    if(k>.75)line(g,[mix(q[2],q[1],.17),mix(q[2],q[0],.37)],.7,0x514b3c,.43);
    if(k<.16){const o=mix(q[3],q[2],.54);g.fillStyle(0x789354,.37).fillEllipse(o.x,o.y-1,10,3);}
   }
  };
  tiles(left,Math.min(right,A.upperEdge),top,bottom,A.levelHeight,true);
  const a=Math.max(A.upperEdge,left),d=Math.min(right,A.stairFoot);
  tiles(a,d,top,Math.min(bottom,-A.stairHalf),0,false);
  tiles(a,d,Math.max(top,A.stairHalf),bottom,0,false);
  tiles(Math.max(left,A.stairFoot),right,top,bottom,0,false);
  // Worn brass inlay at the market and upper hall; clip every piece
  // to the current floor tile so streamed chunk boundaries stay seamless.
  for(const [u,v,z,r] of [[145,0,0,54],[-255,0,A.levelHeight,68]]){
   const emit=(a,b,color,width,opacity)=>{
    const dx=b[0]-a[0],dy=b[1]-a[1];let mn=0,mx=1;
    for(const [value,delta,lo,hi] of [[a[0],dx,left,right],[a[1],dy,top,bottom]]){
     if(!delta){if(value<lo||value>hi)return;}
     else{const loT=(lo-value)/delta,hiT=(hi-value)/delta;
      mn=Math.max(mn,Math.min(loT,hiT));mx=Math.min(mx,Math.max(loT,hiT));}
    }
    if(mn>=mx)return;
    const project=t=>{const q=p(a[0]+dx*t,a[1]+dy*t,z+.25);return bake?{x:q.x-ox,y:q.y-oy}:q;};
    line(g,[project(mn),project(mx)],width,color,opacity);
   };
   for(const [k,col,w] of [[1,0x4e493c,2.4],[.97,0xcdab69,1.35],[.84,0xa89366,.82]]){
    const points=Array.from({length:25},(_,i)=>[u+Math.cos(i*Math.PI/12)*r*k,v+Math.sin(i*Math.PI/12)*r*k]);
    for(let i=1;i<points.length;i++)emit(points[i-1],points[i],col,w,.82);
   }
   for(let i=0;i<8;i++){
    const a=i*Math.PI/4,pt=(d,b=0)=>[u+Math.cos(a+b)*r*d,v+Math.sin(a+b)*r*d];
    emit(pt(.12),pt(.78),0xe1bb74,1.44,.88);
    emit(pt(.78),pt(.24,-.25),0xb08f56,.94,.85);
    emit(pt(.78),pt(.24,.25),0xb08f56,.94,.85);
   }
  }
  if(bake){
   const texture=key+'-riverhaven-floor';
   g.generateTexture(texture,Math.ceil(Math.max(...corners.map(p=>p.x)))-ox+2,Math.ceil(Math.max(...corners.map(p=>p.y)))-oy+2);
   g.destroy();textureKeys.push(texture);
   objects.push(scene.add.image(ox,oy,texture).setOrigin(0).setName('riverhaven-floor-'+chunk.key).setDepth(terraceDepth));
  }else{g.setDepth(terraceDepth);objects.push(g);}
  // Course-by-course stone on either side of the central staircase.
  if(A.upperEdge>=left&&A.upperEdge<right)for(const [v0,v1] of [[top,Math.min(bottom,-A.stairHalf)],[Math.max(top,A.stairHalf),bottom]])if(v1>v0){
   const wall=scene.add.graphics().setName('riverhaven-retaining-'+chunk.key+'-'+v0).setDepth(terraceDepth+2);objects.push(wall);
   fill(wall,[p(A.upperEdge,v0,0),p(A.upperEdge,v1,0),p(A.upperEdge,v1,A.levelHeight),p(A.upperEdge,v0,A.levelHeight)],0x515649);
   for(let row=0;row<5;row++)for(let j=Math.floor((v0-(row%2)*12)/26);j*26+(row%2)*12<v1;j++){
    const v=j*26+(row%2)*12,lo=Math.max(v+.55,v0),hi=Math.min(v+25.25,v1);if(hi<=lo)continue;
    const z=row*A.levelHeight/5,zh=(row+1)*A.levelHeight/5-.65;
    const q=[p(A.upperEdge,lo,z),p(A.upperEdge,hi,z),p(A.upperEdge,hi,zh),p(A.upperEdge,lo,zh)];
    fill(wall,q,cold[Math.floor(hash(j,row,8)*cold.length)]);line(wall,[q[2],q[3]],.9,0xc0b796,.48);
   }
   for(let i=Math.ceil(v0/45);i*45+41<=v1;i++){
    const v=i*45,span=32,z=A.levelHeight;
    const q=[p(A.upperEdge,v+4,4),p(A.upperEdge,v+span+4,4),...Array.from({length:11},(_,n)=>p(A.upperEdge,v+4+span*(1-n/10),15+Math.sin(n*Math.PI/10)*(z-23)))];
    fill(wall,q,0x302d28,.40);line(wall,q.slice(1).concat(q[0]),2,0xa89977,.80);
   }
   line(wall,[p(A.upperEdge,v0,A.levelHeight+1),p(A.upperEdge,v1,A.levelHeight+1)],3,0xd7c8a4,.94);
  }
  const lo=Math.max(top,-A.stairHalf),hi=Math.min(bottom,A.stairHalf);
  if(a<d&&lo<hi){
   const n=14,step=(A.stairFoot-A.upperEdge)/n,h=A.levelHeight/n;
   const stairs=scene.add.graphics().setName('riverhaven-stairs-'+chunk.key).setDepth(terraceDepth+3);objects.push(stairs);
   // Rear steps first. Each tread has a vertical riser and a lit cap.
   for(let i=0;i<n;i++){
    const x=A.upperEdge+i*step,xx=x+step,u=Math.max(a,x),v=Math.min(d,xx),z=A.levelHeight-i*h;
    if(v<=u)continue;
    for(let j=Math.floor(lo/26);j*26<hi;j++){
     const y=Math.max(lo,j*26+.45),yy=Math.min(hi,(j+1)*26-.45);if(y>=yy)continue;
     fill(stairs,quad(u,y,v,yy,z),stone[(i+2*j+700)%stone.length]);
     if(xx<=d+.001)fill(stairs,[p(xx,y,z-h),p(xx,yy,z-h),p(xx,yy,z),p(xx,y,z)],cold[(j+i+700)%cold.length]);
    }
    if(xx<=d+.001)line(stairs,[p(xx,lo,z),p(xx,hi,z)],1.35,0xe2d2a7,.87);
   }
   for(const edge of [-A.stairHalf,A.stairHalf])if(edge>=top&&edge<bottom){
    const zz=u=>A.levelHeight*(A.stairFoot-u)/(A.stairFoot-A.upperEdge);
    const g=scene.add.graphics().setName('riverhaven-stair-edge-'+edge+'-'+chunk.key).setDepth(c.x+(a+d)/2+c.y+edge);objects.push(g);
    const z1=zz(a),z2=zz(d);
    fill(g,[p(a,edge,z1),p(d,edge,z2),p(d,edge,z2+13),p(a,edge,z1+13)],0x837a5e);
    line(g,[p(a,edge,z1+13),p(d,edge,z2+13)],3,0xd3c098);
    for(let j=Math.ceil(a/20);j*20<=d;j++){
     const x=j*20,z=zz(x),w=Math.min(d,x+6);if(w<=x)continue;
     const q=[p(x,edge,z),p(w,edge,zz(w)),p(w,edge,zz(w)+17),p(x,edge,z+17)];
     fill(g,q,0xafa180);line(g,[q[2],q[3]],1.3,0xd9c298);
    }
   }
  }
 }
 // A continuous structural base conceals the gap between the lifted
 // upper paving and the unraised moat. It is not affected by actor overlap.
 const lip=(axis,fixed,l,r,z)=>{
  if(l>=r)return;
  const e=axis==='x'?(t,z)=>p(t,fixed,z):(t,z)=>p(fixed,t,z);
  const raised=z+22,a=e(l,raised),b=e(r,raised),c=e(r,-9),d=e(l,-9);
  const toe=scene.add.graphics().setName('velaron-solid-ward-base-'+axis+'-'+fixed+'-'+l).setDepth(terraceDepth-1);
  objects.push(toe);
  fill(toe,[a,b,c,d],0x746953);
  for(let z0=-8;z0<raised;z0+=9){
   for(let j=Math.floor((l-(z0%2)*8)/24);j*24+(z0%2)*8<r;j++){
    const u=Math.max(l,j*24+(z0%2)*8+.58),v=Math.min(r,(j+1)*24+(z0%2)*8-.53);
    if(v<=u)continue;
    const h=Math.min(raised,z0+8.45),q=[e(u,z0),e(v,z0),e(v,h),e(u,h)];
    fill(toe,q,cold[Math.floor(hash(j,z0,fixed)*cold.length)]);
    line(toe,[q[2],q[3]],.7,0xd5c4a0,.49);
   }
  }
  line(toe,[a,b],1.9,0xc0ad89,.94);
 };
 const u0=chunk.x-c.x,u1=u0+chunk.width,v0=chunk.y-c.y,v1=v0+chunk.height;
 for(const v of [A.top,A.bottom])if(v>=v0&&v<v1){
  lip('x',v,Math.max(A.left,u0),Math.min(A.upperEdge,u1),A.levelHeight);
  lip('x',v,Math.max(A.upperEdge,u0),Math.min(A.right,u1),0);
 }
 if(A.left>=u0&&A.left<u1)lip('y',A.left,Math.max(A.top,v0),Math.min(A.bottom,v1),A.levelHeight);
 if(A.right>=u0&&A.right<u1){
  lip('y',A.right,Math.max(A.top,v0),Math.min(-A.gate,v1),0);
  lip('y',A.right,Math.max(A.gate,v0),Math.min(A.bottom,v1),0);
 }
 // The upper curtain wall and the lower wall stand at different levels.
 // A solid dressed-stone pier ties the two runs together at each level break.
 for(const v of [A.top,A.bottom]){
  const u=A.upperEdge+13,half=23;
  if(u<u0||u>=u1||v<v0||v>=v1)continue;
  const g=scene.add.graphics().setName('velaron-step-joint-'+v).setDepth(c.x+u+c.y+v+(v<0?-28:23));
  objects.push(g);
  const a=u-half,b=u+half,y=v-15,w=v+15,h=124;
  const footing=(scale,z)=>{
   const k=half*scale,d=17*scale;
   return [p(u-k,v-d,z),p(u+k,v-d,z),p(u+k,v+d,z),p(u-k,v+d,z)];
  };
  const walls=(bottom,top)=>{
   fill(g,[bottom[2],bottom[3],top[3],top[2]],0x71624c);
   fill(g,[bottom[1],bottom[2],top[2],top[1]],0x8c7c61);
  };
  walls(footing(1.11,-9),footing(1.02,0));
  walls(footing(1,0),footing(1,h));
  for(let row=0;row<12;row++){
   const j=row*10.4,z=Math.min(h,j+9.75);
   for(const [which,from,to] of [[0,a,b],[1,y,w]]){
    const sample=(t,zz)=>which?p(b,t,zz):p(t,w,zz);
    const cross=(from+to)/2+(row%2?7:-6);
    for(const [start,end] of [[from,cross-.5],[cross+.5,to]]){
     const q=[sample(start,j),sample(end,j),sample(end,z),sample(start,z)];
     const colours=which?stone:cold;
     fill(g,q,colours[Math.floor(hash(row,Math.round(start),which+v)*colours.length)]);
     line(g,[q[2],q[3]],.8,0xe2cca0,which?.75:.44);
    }
   }
  }
  const cap=footing(1.16,h+4);walls(footing(1.1,h-2),cap);fill(g,cap,0xb0a080);
  line(g,[cap[3],cap[2],cap[1]],1.3,0xe4d2a8,.91);
  for(const [i,t] of [0.19,.74].entries()){
   const x=a+(b-a)*t,block=footing(.34,0),q=block.map(pt=>({x:pt.x+p(x,v,h+13).x-p(u,v,0).x,y:pt.y+p(x,v,h+13).y-p(u,v,0).y}));
   walls(q.map(pt=>({x:pt.x,y:pt.y+10})),q);fill(g,q,i?0xbfaf8d:0xc9b894);
  }
 }
 const bx=c.x+(A.right+A.outerX+32)/2,by=c.y;
 if(bx>=chunk.x&&bx<chunk.x+chunk.width&&by>=chunk.y&&by<chunk.y+chunk.height){
  objects.push(...paintReferenceBridge(scene,content,{id:'riverhaven-only-bridge',x:bx,y:by,ux:1,uy:0,halfLength:(A.outerX+32-A.right)/2,halfDeck:A.gate,bend:0,peak:9,capitalBridge:true}));
 }
 return objects;
}
