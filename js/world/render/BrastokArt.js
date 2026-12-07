import {brastokSpriteKey} from '../../assets/capitalSpriteArt.js';
import {climateFrame} from '../../assets/climateArt.js';
import {brastokPoint} from '../brastokTown.js';
import {project} from '../projection.js';
import {projectSurface,walkingSurfaceHeight} from '../surface.js';

const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const lift=(p,z)=>({x:p.x,y:p.y-z});
const pt=(x,y)=>({x,y});
const hash=(n,s)=>{let x=Math.imul(n+39,8253729)^Math.imul(s+21,2396403);x=Math.imul(x^(x>>>13),0x5bd1e995);return ((x^(x>>>15))>>>0)/4294967296;};
function path(c,p,close=true){c.beginPath();p.forEach((v,i)=>c[i?'lineTo':'moveTo'](v.x,v.y));if(close)c.closePath();}
function fill(c,p,color,edge){path(c,p);c.fillStyle=color;c.fill();if(edge){c.strokeStyle=edge;c.lineWidth=.85;c.stroke();}}
function line(c,p,color,w=1){path(c,p,false);c.strokeStyle=color;c.lineWidth=w;c.stroke();}
function oval(c,x,y,rx,ry,color){c.beginPath();c.ellipse(x,y,rx,ry,0,0,2*Math.PI);c.fillStyle=color;c.fill();}
function glow(c,x,y,r,color='rgba(255,154,54,'){
 const g=c.createRadialGradient(x,y,0,x,y,r);
 g.addColorStop(0,color+'.56)');g.addColorStop(.33,color+'.23)');g.addColorStop(1,color+'0)');
 oval(c,x,y,r,r,g);
}
function face(c,a,b,lo,hi,color,edge,t0=0,t1=1){const p=mix(a,b,t0),q=mix(a,b,t1);fill(c,[lift(p,lo),lift(q,lo),lift(q,hi),lift(p,hi)],color,edge);}
function stone(c,a,b,h,seed){
 face(c,a,b,0,h,'#4e4e53','#332f32');
 for(let row=0;row<Math.ceil(h/8);row++){
  const n=Math.max(2,Math.ceil(Math.hypot(a.x-b.x,a.y-b.y)/12));
  for(let i=0;i<n;i++){
   const l=(i+(row%2)*.3)/n,r=(i+.94+(row%2)*.3)/n,lo=row*8;
   if(l<1)face(c,a,b,lo+.8,Math.min(h,lo+7.5),['#666775','#807875','#545867','#918680','#747482'][Math.floor(hash(seed+row,i)*5)],null,l,Math.min(r,1));
  }
 }
}
function window(c,a,b,t,z,w,h,style){
 const l=Math.max(.02,t-w/2),r=Math.min(.98,t+w/2),p=mix(a,b,l),q=mix(a,b,r),m=mix(p,q,.5);
 face(c,a,b,z-2,z+h+2,'#242329','#2e2222',l-.016,r+.016);
 const g=c.createLinearGradient(m.x,m.y-z-h,m.x,m.y-z);
 g.addColorStop(0,'#fff0aa');g.addColorStop(.58,'#e7a04d');g.addColorStop(1,'#a64a25');
 face(c,a,b,z,z+h,g,null,l,r);
 line(c,[lift(m,z),lift(m,z+h)],'#603924',1.45);
 line(c,[lift(p,z+h*.5),lift(q,z+h*.5)],'#603924',1.45);
 line(c,[lift(mix(a,b,l-.022),z-3),lift(mix(a,b,r+.022),z-3)],'#978076',2.5);
 if(style==='hall')line(c,[lift(p,z+h+4),lift(m,z+h+7),lift(q,z+h+4)],'#a97b54',1.6);
}
function roofPlane(c,a,b,ra,rb,light,seed){
 fill(c,[a,b,rb,ra],light?'#455264':'#303746','#263243');
 c.save();path(c,[a,b,rb,ra]);c.clip();
 const cols=Math.ceil(Math.hypot(a.x-b.x,a.y-b.y)/10),rows=10;
 for(let j=0;j<rows;j++){
  const l=mix(a,ra,j/rows),r=mix(b,rb,j/rows),l1=mix(a,ra,(j+1)/rows),r1=mix(b,rb,(j+1)/rows);
  for(let i=-1;i<cols;i++){
   const t=(i+(j%2)*.46)/cols,k=t+.89/cols;
   const shade=(light?76:49)+hash(seed+j,i)*27;
   fill(c,[mix(l,r,t),mix(l,r,k),mix(l1,r1,k),mix(l1,r1,t)],`rgb(${shade|0},${shade+5|0},${shade+15|0})`,'#2d3747');
  }
 }
 // The snow follows the pitched surface and recedes irregularly at the eaves.
 const edge=Array.from({length:cols+1},(_,i)=>mix(mix(a,b,i/cols),mix(ra,rb,i/cols),.106+hash(seed,i)*.17+(Math.sin(i*.65)**2)*.085));
 const snow=c.createLinearGradient((ra.x+rb.x)*.5,(ra.y+rb.y)*.5,(a.x+b.x)*.5,(a.y+b.y)*.5);
 snow.addColorStop(0,light?'#f8f6fa':'#dce4f1');snow.addColorStop(1,light?'#b9cbdf':'#8fa6c3');
 fill(c,[...edge,rb,ra],snow);
 line(c,edge,light?'#e7f0f8':'#cad9e8',1.7);
 for(let i=0;i<cols*2;i++){
  const t=hash(seed+53,i),v=.42+hash(seed+51,i)*.5,m=mix(mix(a,b,t),mix(ra,rb,t),v);
  oval(c,m.x,m.y,1+hash(seed,i)*4,.65,'rgba(249,249,255,.32)');
 }
 c.restore();
 line(c,[a,b],'#292735',3.3);
}
function house(c,p,h,type,seed){
 const tall=type==='hall',forge=type==='forge',blue=type==='bluehouse',body=h*.58,peak=h*(tall?.58:.57),low=13+(tall?5:0);
 const roofP=p.map(v=>mix(p.reduce((a,b)=>pt(a.x+b.x*.25,a.y+b.y*.25),pt(0,0)),v,1.10));
 const a=roofP.map(v=>lift(v,body+3)),r0=lift(mix(roofP[0],roofP[3],.5),body+peak),r1=lift(mix(roofP[1],roofP[2],.5),body+peak);
 const wall=(j,k)=>{
  const x=p[j],y=p[k],span=Math.hypot(x.x-y.x,x.y-y.y);
  const wood=c.createLinearGradient(x.x,x.y-body,y.x,y.y);
  wood.addColorStop(0,blue?'#625d5e':'#715648');wood.addColorStop(1,j===1?'#493b39':'#594135');
  face(c,x,y,0,body,wood,'#392c2d');stone(c,x,y,low,seed+j);
  for(let i=1;i<Math.floor(span/5);i++){const m=mix(x,y,i/Math.floor(span/5));line(c,[lift(m,low+1),lift(m,body)],i%2?'rgba(26,22,25,.31)':'rgba(220,162,100,.12)',1);}
  for(const t of [0,.48,1]){const m=mix(x,y,t);line(c,[lift(m,0),lift(m,body+1)],'#312729',4.5);line(c,[lift(pt(m.x-1,m.y),low),lift(pt(m.x-1,m.y),body)],'#977156',1.4);}
  line(c,[lift(x,body-3),lift(y,body-3)],'#33282b',4.6);
  if(j===2&&(forge||tall)){
   const t=.51,w=forge?.21:.14,m=mix(x,y,t);
   face(c,x,y,0,body*.78,'#261e20','#c28a53',t-w,t+w);
   if(forge){
    glow(c,m.x,m.y-13,30);
    oval(c,m.x,m.y-16,9,10,'#b34c24');oval(c,m.x,m.y-17,6,9,'#f88b33');oval(c,m.x,m.y-18,3,7,'#ffde87');
   }else{
    face(c,x,y,2,body*.7,'#65432e','#2f2023',t-w+.025,t+w-.025);
    window(c,x,y,t,body*.45,w*1.35,body*.21,type);
    line(c,[lift(mix(x,y,t-.025),3),lift(mix(x,y,t-.025),body*.44)],'#b98454',1.25);
   }
   for(const t0 of [.16,.84])window(c,x,y,t0,low+3,.16,body*.35,type);
  }else{
   const count=span>95?3:2;
   for(let i=0;i<count;i++)window(c,x,y,(i+.5)/count,low+2,Math.min(.24,19/span),Math.max(9,body*.33),type);
  }
  for(const [u,v] of [[.04,.42],[.53,.95]]){
   const f=mix(x,y,u),q=mix(x,y,v);
   line(c,[lift(f,body-4),lift(q,low+6)],'rgba(47,32,31,.64)',2);
  }
 };
 wall(1,2);wall(2,3);
 fill(c,[a[1],a[2],r1],blue?'#625c5a':'#6d5647','#392d30');
 line(c,[a[1],r1,a[2]],'#382b2b',3.5);
 line(c,[mix(a[1],a[2],.50),r1],'#453031',2.5);
 roofPlane(c,a[0],a[1],r0,r1,false,seed+20);
 roofPlane(c,a[3],a[2],r0,r1,true,seed+30);
 line(c,[r0,r1],'#f0f4fc',3.1);
 if(seed%3===0||forge||tall){
  const m=mix(r0,a[3],.33),x=m.x,y=m.y+9;
  fill(c,[pt(x-8,y),pt(x+6,y+3),pt(x+6,y-29),pt(x-8,y-32)],'#6a6362','#48434b');
  fill(c,[pt(x+6,y+3),pt(x+13,y-2),pt(x+13,y-33),pt(x+6,y-29)],'#454650','#35313a');
  fill(c,[pt(x-9,y-32),pt(x-2,y-39),pt(x+14,y-34),pt(x+7,y-28)],'#dce5f1','#b9cedd');
  for(let i=0;i<3;i++)line(c,[pt(x-7,y-i*8-4),pt(x+5,y-i*8-1)],'#413e49',.9);
 }
}
function flame(c,x,y,scale=1){
 c.save();c.translate(x,y);c.scale(scale,scale);
 glow(c,0,-12,24);line(c,[pt(-7,-3),pt(5,9),pt(0,-5),pt(-5,9),pt(8,-3)],'#403339',2.2);
 oval(c,0,-4,9,4,'#463741');oval(c,0,-5,7,2.1,'#bc6330');
 fill(c,[pt(-6,-5),pt(-5,-12),pt(-2,-15),pt(-1,-23),pt(3,-15),pt(5,-16),pt(6,-6)],'#f28736');
 fill(c,[pt(-3,-6),pt(0,-15),pt(2,-11),pt(3,-6)],'#ffe1a0');c.restore();
}
function timber(c,x,y,h){
 fill(c,[pt(x-6,y+2),pt(x+4,y+4),pt(x+4,y-h),pt(x-6,y-h-2)],'#785640','#362b2d');
 fill(c,[pt(x+4,y+4),pt(x+9,y),pt(x+9,y-h-3),pt(x+4,y-h)],'#413137','#352c35');
 line(c,[pt(x-4,y-8),pt(x-4,y-h+5)],'#b38b66',1.4);stone(c,pt(x-9,y+3),pt(x+9,y+6),15,4);
}
function arch(c,x,y,supports){
 const [l,r]=supports||[pt(x-60,y-8),pt(x+60,y+8)],a=lift(l,75),b=lift(r,75),mid=lift(mix(l,r,.5),108);
 timber(c,l.x,l.y,74);timber(c,r.x,r.y,74);
 for(const [p,q] of [[a,mid],[mid,b]]){line(c,[p,q],'#3e2d31',13);line(c,[lift(p,4),lift(q,4)],'#7e5843',8);line(c,[lift(p,9),lift(q,9)],'#d9e3f0',6);}
 line(c,[lift(l,58),a,pt(l.x+25,a.y-7)],'#624639',5);
 line(c,[lift(r,58),b,pt(r.x-25,b.y-8)],'#624639',5);
 line(c,[lift(l,66),lift(r,66)],'#543a36',6.5);
 fill(c,[pt(x-18,y-72),pt(x+18,y-69),pt(x+15,y-43),pt(x,y-36),pt(x-15,y-43)],'#3f6185','#aebbd2');
 line(c,[pt(x-8,y-57),pt(x,y-65),pt(x+8,y-56),pt(x,y-48),pt(x-8,y-57)],'#d9e8f4',1.1);
 for(const [p,sign] of [[l,1],[r,-1]]){
  const q=pt(p.x+sign*17,p.y-40);line(c,[lift(p,58),pt(q.x,q.y-12),pt(q.x,q.y-7)],'#342d32',2);
  glow(c,q.x,q.y,24);fill(c,[pt(q.x-4,q.y-7),pt(q.x+4,q.y-7),pt(q.x+5,q.y+5),pt(q.x-5,q.y+5)],'#ffc56e','#3d3035');
 }
}
function palisade(c,content,d,seed){
 const [first,last]=d.stakes;
 const length=Math.hypot(first.x-last.x,first.y-last.y),n=Math.max(2,Math.ceil(length/12));
 const stake=(t)=>{const a=mix(first,last,t);return projectSurface(a.x,a.y,content);};
 const a=stake(0),b=stake(1);
 line(c,[lift(a,-4),lift(b,-4)],'rgba(53,61,83,.24)',13);
 const positions=Array.from({length:n},(_,i)=>stake((i+.5)/n)).sort((a,b)=>a.y-b.y);
 for(let i=0;i<positions.length;i++){
  const {x,y}=positions[i],j=hash(seed,i),h=61+j*9,w=6.9+j*1.1;
  const tip=pt(x+j*1.4,y-h-12),l=pt(x-w,y-h),r=pt(x+w,y-h+1);
  fill(c,[pt(x-w,y+1),l,tip,r,pt(x+w,y+2),pt(x,y+5)],'#644a3c','#372b2d');
  fill(c,[pt(x,y+5),pt(x,y-h+3),tip,r,pt(x+w,y+2)],'#493a38');
  fill(c,[l,tip,pt(x+4,y-h+1)],j>.5?'#b58e63':'#947352');
  fill(c,[tip,pt(x+2,y-h+4),r],'#725344');
  for(let k=1;k<5;k++){
   const off=-w+2+k*2.35,v=x+off;
   line(c,[pt(v,y-h+4),pt(v-.8,y-h*.51),pt(v+.6,y-h*.24),pt(v-.4,y)],k%2?'rgba(181,129,79,.45)':'rgba(40,26,26,.42)',.7+j*.55);
  }
  if(i%4===0)oval(c,x-1,y-h*.54,1.3,2.4,'#35292b');
  line(c,[pt(x-w,y-9),pt(x+w,y-7)],'#a5a9b5',1.8);
  line(c,[pt(l.x+2,l.y-2),tip,pt(tip.x+2,tip.y+3)],'#dce7f1',1.65);
 }
 for(const level of [22,44]){
  const rail=[lift(a,level),lift(mix(a,b,.33),level),lift(mix(a,b,.66),level),lift(b,level)];
  line(c,rail,'#3f2f32',3.3);line(c,rail.map(p=>lift(p,.75)),'#8e6e52',1.1);
  for(let i=0;i<positions.length;i+=3){const p=lift(positions[i],level);oval(c,p.x-1,p.y,1,.95,'#b1a0a0');}
 }
}
function portal(c,x,y){
 oval(c,x,y-1,39,14,'#5d677c');oval(c,x,y-4,36,13,'#abb8cc');oval(c,x,y-6,29,10,'#5d708c');
 const ring=(w,h)=>{c.beginPath();c.moveTo(x-w,y-7);c.lineTo(x-w,y-45);c.bezierCurveTo(x-w,y-h*.78,x-w*.58,y-h,x,y-h-7);c.bezierCurveTo(x+w*.58,y-h,x+w,y-h*.78,x+w,y-45);c.lineTo(x+w,y-7);};
 ring(29,88);c.lineWidth=7;c.strokeStyle='#46536d';c.stroke();c.closePath();c.fillStyle='#203c65';c.fill();
 c.save();c.clip();const g=c.createLinearGradient(x-20,y-7,x+20,y-78);g.addColorStop(0,'#77c6fa');g.addColorStop(.5,'#295db2');g.addColorStop(1,'#9bdaff');oval(c,x,y-40,25,48,g);
 glow(c,x,y-39,39,'rgba(109,196,255,');
 for(let k=0;k<8;k++){const a=hash(230,k),px=x+(a-.5)*36,py=y-16-hash(231,k)*60;line(c,[pt(px-4,py+10),pt(px+3,py+3),pt(px,py-6)],k%2?'#b6efff':'#72cbff',k%3*.55+.7);}
 c.restore();ring(28,85);c.strokeStyle='#67718a';c.lineWidth=12;c.stroke();ring(31,90);c.strokeStyle='#a5afc1';c.lineWidth=3.6;c.stroke();
 for(const sign of [-1,1])for(let i=0;i<6;i++)line(c,[pt(x+sign*(i<4?23:19-i*2),y-13-i*11),pt(x+sign*(i<4?34:38-i*2),y-13-i*12)],'#4a5368',1.6);
 line(c,[pt(x-14,y-92),pt(x,y-100),pt(x+13,y-92)],'#ebf2fa',3.4);
}
function rock(c,p,h,seed){
 const mid=p.reduce((a,b)=>pt(a.x+b.x*.25,a.y+b.y*.25),pt(0,0));
 const cut=p.map((q,i)=>lift(mix(q,mid,.33+hash(seed,i)*.22),h*(.58+hash(seed+1,i)*.42)));
 const inner=lift(pt(mid.x+8,mid.y-1),h*1.04);
 for(const i of [0,1,2,3]){
  const j=(i+1)%4;
  fill(c,[p[i],p[j],cut[j],cut[i]],['#556078','#687383','#7b7f88','#5f687a'][i],'#505b6e');
  for(let k=1;k<7;k++){
   const t=k/7;const a=mix(p[i],p[j],t),b=mix(cut[i],cut[j],t+.05);
   line(c,[a,mix(a,b,.47),pt(b.x+3,b.y)],k%2?'#5c687c':'#a0a9b5',.8+hash(seed,k)*1.3);
  }
  fill(c,[cut[i],cut[j],inner],['#b1bece','#d3deec','#aab7ca','#dce5f3'][i],'#a2afc5');
 }
 for(const i of [1,2]){const j=(i+1)%4,a=p[i],b=p[j],u=cut[i],v=cut[j],edge=[u,v,mix(b,v,.49),mix(mix(a,b,.83),mix(u,v,.83),.73),mix(mix(a,b,.45),mix(u,v,.45),.60),mix(a,u,.78)];fill(c,edge,i===2?'#dce6f4':'#c1d3e7');}
}
function pine(c,x,y,h,seed){
 line(c,[pt(x,y),pt(x-2,y-h*.78)],'#64504a',Math.max(4,h*.065));
 for(let row=0;row<8;row++){
  const t=row/8,bot=y-13-h*.78*t,top=bot-h*(.29-.12*t),spread=h*(.33-.27*t),shape=[pt(x,top)];
  for(let i=0;i<8;i++){const f=i/7,dx=(f-.5)*spread*2,dy=(1-Math.abs(2*f-1))*h*.091;shape.push(pt(x+dx,bot+dy+hash(seed+row,i)*h*.026));}
  fill(c,shape,row%2?'#314951':'#3b555e','#25383f');
  for(const sign of [-1,1])for(let i=0;i<5;i++){
   const k=i/5,cr=x+sign*spread*(.1+.83*k),z=top+(bot-top)*(.29+k*.61),w=spread*(.22-.08*k);
   fill(c,[pt(cr-sign*w,z-4),pt(cr+sign*w,z+2),pt(cr+sign*w*.43,z+5),pt(cr-sign*w*.55,z+2)],i%2?'#bdd0df':'#e0e9f2');
  }
 }
}
function stall(c,p,seed){
 for(const i of [0,1,2,3])line(c,[p[i],lift(p[i],31)],i<2?'#5c4034':'#8b6145',2.5);
 face(c,p[2],p[3],0,15,'#654632','#3f2a2a');face(c,p[1],p[2],0,15,'#8e6245','#3f2a2a');
 const q=p.map((v,i)=>lift(v,i<2?41:33));
 for(let k=0;k<7;k++){
  const t=k/7,u=(k+1)/7;
  fill(c,[mix(q[0],q[1],t),mix(q[0],q[1],u),mix(q[3],q[2],u),mix(q[3],q[2],t)],k%2?'#d4b68f':seed%2?'#864b46':'#526782','#685b5e');
  const a=mix(q[3],q[2],t),b=mix(q[3],q[2],u);
  fill(c,[a,b,lift(b,-3),lift(mix(a,b,.5),-6),lift(a,-4)],k%2?'#baa188':seed%2?'#803e3e':'#4a607d');
 }
}
function steps(c,content){
 const center=content.brastok,to=(a,b)=>{const p=brastokPoint(center,a,b);return projectSurface(p.x,p.y,content);};
 const left=-157,right=-75,top=-155,foot=32,num=13;
 for(let i=0;i<num;i++){
  const b=top+(foot-top)*i/num,q=top+(foot-top)*(i+1)/num;
  const a=to(left,b),r=to(right,b),d=to(right,q),e=to(left,q);
  fill(c,[a,r,d,e],i%2?'#939cab':'#a4a9b5','#697689');
  line(c,[e,d],'#5b6374',2);line(c,[mix(e,a,.2),mix(d,r,.2)],'#c4cedb',1.3);
  const seam=.2+hash(13,i)*.55;line(c,[mix(a,r,seam),mix(e,d,seam)],'#737d8c',.85);
 }
 for(const a of [left-5,right+5]){
  const points=Array.from({length:12},(_,i)=>to(a,top+(foot-top)*i/11));
  line(c,points,'#586577',7);line(c,points.map(p=>lift(p,3)),'#d7e2ee',3.2);
 }
}
export function paintBrastokProp(scene,content,d,depth,key){
 const type=d.style.slice(8),base=projectSurface(d.x,d.y,content),z=walkingSurfaceHeight(content,d.x,d.y),raw=d.groundFootprint.map(p=>lift(project(p.x,p.y,content.height),z));
 const painted=brastokSpriteKey(type);
 if(scene.textures.exists(painted)){
  const src=scene.textures.get(painted).getSourceImage();
  const foot=Math.max(...raw.map(p=>p.y)),span=Math.max(...raw.map(p=>p.x))-Math.min(...raw.map(p=>p.x));
  const image=scene.add.image(base.x,foot+1,painted).setOrigin(.5,.976)
   .setScale((span*(type==='hall'?1.13:1.04))/src.width,Math.min(span*1.10,d.height*1.37)/src.height).setDepth(depth);
  image.setData('brastokStyle',type);image.setData('brastokBuilding',d.id);
  return {image,bounds:image.getBounds()};
 }
 const natural=type==='rock'||type==='pine'?climateFrame(type==='rock'?'snowRock':'snowPine'):null;
 if(natural&&scene.textures.exists(natural.texture)){
  const ridged=d.id.includes('ridge'),size=d.height*(type==='pine'?1.22:ridged?1.49:1.61);
  const image=scene.add.image(base.x,base.y+(type==='rock'?10:2),natural.texture,natural.frame)
   .setOrigin(natural.originX,natural.originY).setScale(size/384).setDepth(depth);
  image.setData('brastokStyle',type);image.setData('brastokBuilding',d.id);
  return {image,bounds:image.getBounds()};
 }
 const flat=type==='steps',w=flat?160:Math.ceil(Math.max(100,Math.max(...raw.map(p=>Math.abs(p.x-base.x)))*2+45,type==='arch'?173:0));
 const ht=flat?185:Math.ceil(Math.max(85,d.height*1.42+70)),ox=w/2,oy=ht-37,res=2;
 const texture=scene.textures.createCanvas(key,w*res,ht*res),c=texture.context;
 c.scale(res,res);c.translate(ox-base.x,oy-base.y);
 c.lineJoin='round';c.lineCap='round';
 const seed=[...d.id].reduce((n,k)=>Math.imul(n,33)+k.charCodeAt(0)|0,9);
 if(flat){
  // The staircase shares the exact walking height with the world mesh.
  steps(c,content);
 }else{
  oval(c,base.x+7,base.y+9,Math.min(w*.44,72),type==='rock'?19:14,'rgba(45,53,79,.24)');
  switch(type){
   case 'rock':rock(c,raw,d.height,seed);break;
   case 'pine':pine(c,base.x,base.y,d.height,seed);break;
   case 'fire':flame(c,base.x,base.y,1.25);break;
   case 'portal':portal(c,base.x,base.y);break;
   case 'arch':arch(c,base.x,base.y,d.gateSupports?.map(p=>projectSurface(p.x,p.y,content)));break;
   case 'palisade':palisade(c,content,d,seed);break;
   case 'stall':stall(c,raw,seed);break;
   default:house(c,raw,d.height,type,seed);
  }
 }
 texture.refresh();
 const image=scene.add.image(base.x-ox,base.y-oy,key).setOrigin(0).setScale(1/res).setDepth(flat?-99000:depth);
 image.setData('brastokStyle',type);image.setData('brastokBuilding',d.id);
 return {image,textureKey:key,bounds:image.getBounds()};
}
