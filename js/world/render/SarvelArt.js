import {capitalSpriteKey} from '../../assets/capitalSpriteArt.js';
import {projectSurface} from '../surface.js';
import {SARVEL_CISTERNS,sarvelPoint,sarvelWaterPolygons} from '../sarvelTown.js';

const TAU=Math.PI*2;
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const lift=(p,z)=>({x:p.x,y:p.y-z});
const pt=(x,y)=>({x,y});
const hash=(n,s)=>{let x=Math.imul(n+39,8253729)^Math.imul(s+21,2396403);x=Math.imul(x^(x>>>13),0x5bd1e995);return ((x^(x>>>15))>>>0)/4294967296;};
function path(c,p,close=true){c.beginPath();p.forEach((v,i)=>c[i?'lineTo':'moveTo'](v.x,v.y));if(close)c.closePath();}
function fill(c,p,color,edge){path(c,p);c.fillStyle=color;c.fill();if(edge){c.strokeStyle=edge;c.lineWidth=.85;c.stroke();}}
function line(c,p,color,w=1){path(c,p,false);c.strokeStyle=color;c.lineWidth=w;c.stroke();}
function oval(c,x,y,rx,ry,color){c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fillStyle=color;c.fill();}
const sprite=type=>'sarvel-painted-'+type;
export const SARVEL_VARIANTS=['palace','house','workshop','palm'];
const deckOnly=new Set(['bridge','spring','boat','water','fountain']);
export const sarvelOccludes=d=>!deckOnly.has(d.style?.slice(7));

export function paintSarvelWater(g,content,chunk){
 const c=content.sarvel;if(!c||content.dungeon||content.arena||Math.abs(c.x-chunk.x-chunk.width/2)>chunk.width/2+950||Math.abs(c.y-chunk.y-chunk.height/2)>chunk.height/2+950)return;
 const local=p=>({x:p.x-chunk.x,y:p.y-chunk.y});
 const at=(a,b)=>local(sarvelPoint(c,a,b));
 const shape=(coords,col,alpha=1)=>g.fillStyle(col,alpha).fillPoints(coords,true);
 const trace=(coord,w,col,alpha=1,closed=false)=>g.lineStyle(w,col,alpha).strokePoints(coord,closed);
 // A small glazed tessellation is baked into the sandstone flooring.
 for(const [x,y,r] of [[74,112,62],[-298,-531,48],[226,-439,52]]){
  const ring=(radius,offset=.17)=>Array.from({length:12},(_,i)=>{const a=i*TAU/12+offset;return at(x+Math.cos(a)*radius,y+Math.sin(a)*radius*1.35);});
  shape(ring(r+14),0xcba778,.77);shape(ring(r),0xeed6aa);trace(ring(r-3),2,0xa57354,.7,true);
  shape(ring(r*.8),0x25867c,.7);shape(ring(r*.68),0xf0d4a0);
  const a=ring(r*.61),b=ring(r*.25,Math.PI/12+.17),star=a.flatMap((p,i)=>[p,b[i]]);
  shape(star,0xab724f);shape(ring(r*.23),0xe9d070);shape(ring(r*.15),0x44978a);
 }
 const rings=[1.11,1.052,1,.85,.67,.48].map(s=>sarvelWaterPolygons(c,s).map(p=>p.map(local)));
 const colors=[0xbea678,0xe2c699,0x459e93,0x168d8b,0x168183,0x0b6d79];
 // Foundation is painted across all polygons before the wet rim so a side
 // channel flows into the basin rather than a raised bank sealing it off.
 rings.slice(0,3).forEach((group,i)=>group.forEach(p=>shape(p,colors[i],i===0?.73:1)));
 const water=(j,scales)=>scales.forEach((_,i)=>shape(rings[i+3][j],colors[i+3],i===2?.77:.88));
 water(0,[0,1]);water(1,[0,1]);water(2,[0,1,2]);water(3,[0,1,2]);water(4,[0,1,2]);
 for(const [a,b,rx,ry] of SARVEL_CISTERNS)for(let i=0;i<16;i++){
  const t=i*TAU/16,q=(i+.93)*TAU/16;
  if(a>0&&i>=5&&i<=10||a<0&&i>=10&&i<=13)continue;
  const p=at(a+Math.cos(t)*rx,b+Math.sin(t)*ry),r=at(a+Math.cos(q)*rx,b+Math.sin(q)*ry);
  trace([p,r],5,i%2?0xd4aa83:0xe9c69a,.95);trace([p,r],1.2,0xf6e1ba);
 }
 const pond=rings[2][2];
 for(let i=0;i<pond.length;i++){
  const p=pond[i],q=pond[(i+1)%pond.length],a=mix(p,q,.07),b=mix(p,q,.92);
  // Interrupt masonry on the two canals, not across the mouth.
  if(i<=2||i>=45||i>=10&&i<=13)continue;
  trace([a,b],5,i%3===0?0xaf8b5e:0xd9b98a,.92);
  trace([a,b],1.3,0xffe6b5,.9);
 }
 for(let i=0;i<176;i++){
  const angle=i*2.39996323,ratio=Math.sqrt(hash(i,17))*.91,x=-116+Math.cos(angle)*198*ratio,y=-294+Math.sin(angle)*229*ratio;
  const w=4+hash(i,8)*17,h=hash(i,19)*7-3;
  const l=hash(i,3);
  trace([at(x-w,y),at(x-w*.27,y+h),at(x+w*.35,y+h-l*3),at(x+w,y+2-l*4)],i%4===0?1.8:1,i%3?0xabffe0:0x175c65,.17+hash(i,1)*.39);
  if(i%11===0){const v=at(x,y);g.fillStyle(0x67d3a0,.7).fillEllipse(v.x,v.y,8,7);}
 }
 for(let i=0;i<50;i++){
  const a=95+i*7.9,b=-274+(hash(i,10)-.5)*50,l=4+hash(i,73)*8;
  trace([at(a-l,b+2),at(a,b-3),at(a+l,b+2)],1,0x90ffd8,.18+hash(i,37)*.3);
 }
 for(let i=0;i<26;i++){
  const a=-146+(hash(i,55)-.5)*42,b=-64+i*10.8;
  trace([at(a-8,b+2),at(a,b-4),at(a+8,b)],1.3,0x90ffd8,.16+hash(i,67)*.32);
 }
}
function gradient(c,a,b,colors){
 const g=c.createLinearGradient(a.x,a.y,b.x,b.y);
 colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
}
function face(c,a,b,low,high,color,edge){fill(c,[lift(a,low),lift(b,low),lift(b,high),lift(a,high)],color,edge);}
function archShape(c,x,y,w,h){
 c.beginPath();c.moveTo(x-w,y);c.lineTo(x-w,y-h*.55);c.quadraticCurveTo(x-w,y-h*.81,x,y-h);
 c.quadraticCurveTo(x+w,y-h*.81,x+w,y-h*.55);c.lineTo(x+w,y);c.closePath();
}
function sandstone(c,a,b,h,light,seed){
 const skin=gradient(c,a,lift(b,h),light?['#aa7548','#e0b887','#f4ddb3']:['#825b45','#b0825b','#d8b587']);
 face(c,a,b,0,h,skin,'#956f54');
 for(let row=1;row<Math.ceil(h/9);row++){
  const l=lift(a,row*9),r=lift(b,row*9);
  line(c,[l,r],light?'rgba(130,92,69,.20)':'rgba(98,66,54,.24)',.65);
  const n=Math.max(2,Math.floor(Math.hypot(a.x-b.x,a.y-b.y)/18));
  for(let i=0;i<n;i++){const f=(i+(row%2)*.55)/n,p=mix(l,r,f);if(f>.04&&f<.96)line(c,[p,lift(p,-8)],'rgba(113,81,62,.13)',.64);}
 }
 for(const v of [.14,.43,.78]){
  const p=mix(a,b,v),y=p.y-h*.27,w=4+hash(seed,Math.floor(10*v))*3;
  archShape(c,p.x,y,w,Math.min(14,h*.43));c.fillStyle=light?'#6a5a52':'#655346';c.fill();c.strokeStyle='#e2bc82';c.lineWidth=1.5;c.stroke();
  line(c,[pt(p.x-w-2,y+2),pt(p.x+w+2,y+2)],'#edcb91',1.8);
 }
}
function house(c,p,h,type,seed){
 const palace=type==='palace',keep=type==='castle',work=type==='workshop';
 const roof=(palace?.53:keep?.68:.67)*h;
 const q=p.map(v=>lift(v,roof)),x=(q[0].x+q[2].x)/2,y=(q[0].y+q[2].y)/2;
 oval(c,p[2].x+8,p[2].y-4,56,11,'rgba(100,62,43,.2)');
 sandstone(c,p[1],p[2],roof,false,seed);sandstone(c,p[2],p[3],roof,true,seed+7);
 fill(c,q,'#eecfa1','#ac8467');
 for(const [i,j] of [[0,1],[0,3],[1,2],[3,2]]){
  line(c,[q[i],q[j]],'#a77955',4);line(c,[lift(q[i],2),lift(q[j],2)],'#f5dcad',3);
  const n=Math.max(2,Math.round(Math.hypot(q[i].x-q[j].x,q[i].y-q[j].y)/14));
  for(let k=0;k<n;k++){const a=mix(q[i],q[j],k/n),b=mix(q[i],q[j],(k+.62)/n);
   face(c,a,b,2,6,'#ebc48f','#c6976c');line(c,[lift(a,6.4),lift(b,6.4)],'#ffe1b3',1);}
 }
 const frame=mix(p[2],p[3],.53);
 archShape(c,frame.x,frame.y,Math.min(15,roof*.25),roof*.79);c.fillStyle='#336d72';c.fill();c.strokeStyle='#f9ddaf';c.lineWidth=3.4;c.stroke();
 if(work){
  const u=lift(mix(p[2],p[3],.24),roof*.63),v=lift(mix(p[2],p[3],.77),roof*.63);
  fill(c,[u,v,pt(v.x-6,v.y+15),pt(u.x+10,u.y+16)],'#a33e44','#7b3537');
  for(let i=0;i<6;i++)line(c,[mix(u,v,i/6),mix(pt(u.x+10,u.y+16),pt(v.x-6,v.y+15),i/6)],'#e5b07c',2);
 }
 if(palace||keep){
  const m=roof*.65,w=palace?Math.abs(p[2].x-p[0].x)*.31:41,dh=h*.47;
  oval(c,x,y-1,w+5,Math.max(7,m*.21),'#a17c54');
  oval(c,x,y-6,w+1,Math.max(7,m*.19),'#e8c178');
  c.beginPath();c.moveTo(x-w,y-7);c.bezierCurveTo(x-w*1.18,y-dh*.57,x-w*.23,y-dh*.70,x,y-dh);c.bezierCurveTo(x+w*.25,y-dh*.78,x+w*1.18,y-dh*.57,x+w,y-7);c.quadraticCurveTo(x,y+15,x-w,y-7);
  c.fillStyle=gradient(c,pt(x-w,y-dh*.45),pt(x+w,y),['#85e2d6','#28a7ac','#155c73']);c.fill();c.strokeStyle='#f9d189';c.lineWidth=2;c.stroke();
  for(let j=-4;j<=4;j++){c.beginPath();c.moveTo(x,y-dh+2);c.quadraticCurveTo(x+w*j*.29,y-dh*.57,x+w*j*.20,y-5);c.strokeStyle=j<0?'rgba(253,228,151,.47)':'rgba(16,87,104,.48)';c.lineWidth=1;c.stroke();}
  line(c,[pt(x,y-dh),pt(x,y-dh-12)],'#ad7337',2);
  oval(c,x,y-dh-12,2.4,2.4,'#ffe5a7');
 }
}
function palm(c,x,y,h,seed){
 const base=pt(x,y),top=pt(x-10+h*.14,y-h*.81);
 oval(c,x+18,y+3,h*.37,h*.08,'rgba(68,67,48,.22)');
 c.beginPath();c.moveTo(base.x,base.y);c.quadraticCurveTo(x-3,y-h*.50,top.x,top.y);c.strokeStyle='#8c613d';c.lineWidth=h*.08;c.stroke();
 c.beginPath();c.moveTo(base.x-1.6,base.y);c.quadraticCurveTo(x-5,y-h*.5,top.x-2,top.y);c.strokeStyle='#d3a365';c.lineWidth=h*.035;c.stroke();
 for(let i=1;i<=11;i++){
  const y0=y-h*.06*i,x0=x+h*.038*(i/11)**2;
  line(c,[pt(x0-3.5,y0),pt(x0+3,y0+2)],'rgba(83,61,44,.53)',.85);
 }
 for(let i=0;i<12;i++){
  const angle=i*TAU/12+hash(seed,i)*.41,dx=Math.cos(angle)*h*(.27+.23*hash(seed+7,i)),dy=Math.sin(angle)*h*.24;
  const cp=pt(top.x+dx*.53,top.y-14+dy*.43),tip=pt(top.x+dx,top.y+dy+9);
  for(let j=1;j<=9;j++){
   const t=j/10,m=mix(mix(top,cp,t),mix(cp,tip,t),t),w=(Math.sin(t*Math.PI)**.72)*h*.10*(1-t*.27);
   const lead=mix(m,tip,.30);
   fill(c,[pt(m.x-dy*.02,m.y-w*.6),pt(lead.x,lead.y-w),pt(m.x+dx*.15,m.y),pt(lead.x,lead.y+w*.69),pt(m.x,m.y+w*.58)],i%3===0?'#315f4b':i%3===1?'#588c4f':'#74a957');
  }
  c.beginPath();c.moveTo(top.x,top.y);c.quadraticCurveTo(cp.x,cp.y,tip.x,tip.y);c.strokeStyle=i%3?'#8aab61':'#a8b86d';c.lineWidth=1.25;c.stroke();
 }
}
function stall(c,p,seed,color){
 const swatches={teal:['#286a76','#50a3a4','#f3d9a8'],berry:['#984953','#b8686d','#f2ca89'],ochre:['#a35b36','#d38f4f','#e9c48e']};
 const [deep,light,pale]=swatches[color]||swatches.teal;
 for(let i=0;i<p.length;i++)line(c,[p[i],lift(p[i],33)],i<2?'#6b5543':'#9b7955',2.4);
 face(c,p[2],p[3],0,12,'#946549','#68493d');face(c,p[1],p[2],0,12,'#a98057','#68493d');
 for(let i=0;i<5;i++){
  const q=lift(mix(p[2],p[3],.12+.17*i),13);oval(c,q.x,q.y,2.8+hash(seed,i)*1.5,2.8,i%2?'#efaa43':'#c47045');
 }
 const q=p.map((v,i)=>lift(v,i<2?42:36)),r=mix(q[2],q[3],.5);
 for(let i=0;i<8;i++){
  const t=i/8,u=(i+1)/8;
  const a=mix(q[0],q[1],t),b=mix(q[0],q[1],u),d=mix(q[3],q[2],t),e=mix(q[3],q[2],u);
  const dip=3*Math.sin((t+u)*Math.PI*.5),mat=i%3===1?pale:light;
  fill(c,[a,b,lift(e,-dip),lift(d,-dip)],mat);
  fill(c,[lift(d,-dip),lift(e,-dip),lift(e,-dip-4),lift(mix(d,e,.47),-dip-7),lift(d,-dip-4)],i%3===1?'#cba77e':deep);
  line(c,[a,lift(d,-dip)],'rgba(255,244,218,.32)',.65);
 }
 line(c,[q[0],q[1]],'#efd2a3',1);
 line(c,[pt(r.x-13,r.y+4),pt(r.x+13,r.y+4)],'rgba(59,38,33,.31)',.8);
}
function canopy(c,p,color){
 const base=color==='teal'?['#155e6b','#338d90','#edc67f']:['#7c3d53','#ad6065','#f1c987'];
 const [a,b,e,f]=p,m=mix(a,b,.5),n=mix(f,e,.5),d=56;
 fill(c,p.map(q=>pt(q.x+14,q.y+8)),'rgba(85,59,46,.24)');
 for(const q of [a,b,e,f])line(c,[q,lift(q,d-9)],'#7e5439',2.2);
 for(let i=0;i<14;i++){
  const t=i/14,u=(i+1)/14;
  const l=lift(mix(a,b,t),d-4*Math.sin(t*Math.PI)),r=lift(mix(a,b,u),d-4*Math.sin(u*Math.PI));
  const z=lift(mix(f,e,t),d-13-4*Math.sin(t*Math.PI)),w=lift(mix(f,e,u),d-13-4*Math.sin(u*Math.PI));
  fill(c,[l,r,w,z],i%4<2?base[1]:base[2]);
  fill(c,[z,w,lift(w,-5),lift(mix(z,w,.51),-7.5),lift(z,-5)],i%4<2?base[0]:'#c59156');
  line(c,[l,z],'rgba(255,235,194,.37)',.9);
 }
 for(const v of [.17,.52,.86]){const k=lift(mix(f,e,v),d-23);oval(c,k.x,k.y,2.4,4.0,'#ffd69b');}
}
function bridge(c,content,d,p){
 const axis=d.bridgeAxis,axisA=axis==='a';
 const a0=p[0],a1=axisA?p[1]:p[3],b0=axisA?p[3]:p[1],b1=p[2];
 const up=t=>Math.sin(Math.PI*t)*7;
 for(let i=0;i<24;i++){
  const t=i/24,v=(i+1)/24,al=lift(mix(a0,a1,t),up(t)),ar=lift(mix(a0,a1,v),up(v)),bl=lift(mix(b0,b1,t),up(t)),br=lift(mix(b0,b1,v),up(v));
  fill(c,[lift(al,-3),lift(ar,-3),lift(br,-3),lift(bl,-3)],'#8d684f');
  face(c,bl,br,-7,0,i%3?'#ae805e':'#c18e67');
  fill(c,[al,ar,br,bl],i%4?'#dec49c':'#d2b58d','#bf9b76');
  line(c,[mix(al,bl,i%2?.24:.67),mix(ar,br,i%2?.24:.67)],'#b99777',.6);
 }
 for(const [a,b] of [[a0,a1],[b0,b1]]){
  const base=Array.from({length:25},(_,i)=>lift(mix(a,b,i/24),up(i/24))),rim=base.map(q=>lift(q,9));
  line(c,base,'#a37f5d',2.8);line(c,rim,'#af875e',3.3);line(c,rim.map(q=>lift(q,1)),'#efd5ac',1.7);
  for(let i=0;i<base.length;i+=3)line(c,[base[i],lift(rim[i],.5)],'#cfab87',3.2);
 }
}
function rock(c,p,h,seed){
 const m=mix(p[0],p[2],.54),q=p.map((v,i)=>lift(mix(v,m,.27+hash(seed,i)*.22),h*(.67+hash(seed+1,i)*.29)));
 for(let i=0;i<p.length;i++){const j=(i+1)%p.length;fill(c,[p[i],p[j],q[j],q[i]],i%2?'#98745a':'#bd946d','#946f56');}
 fill(c,q,'#d7b58d','#ae8a6c');line(c,[q[0],q[1],q[2]],'#efd1a1',1.15);
}
function spring(c,x,y,h){
 const bands=['#2d7f79','#58baac','#9ce5d2','#cef8de','#66d2c0'];
 for(let i=0;i<9;i++){
  const w=4+i*3.1,dx=(i-4)*4.3;
  const a=pt(x+dx,y-h+i%3*3),b=pt(x+dx-1.6,y-h*.53),d=pt(x+dx+3.1,y-3+i%2*4);
  line(c,[a,b,d],bands[i%bands.length],2.2+i%3*.55);
  oval(c,d.x,d.y,w*.45,2.2+i%3,bands[(i+1)%bands.length]);
 }
}
function fountain(c,x,y,h){
 const p=pt(x-13,y+1),q=pt(x+13,y+3);
 face(c,p,q,0,h*.68,'#b88d65','#916f53');
 fill(c,[lift(p,h*.68),lift(q,h*.68),pt(q.x+6,q.y-h*.78),pt(p.x+6,p.y-h*.80)],'#dec39c','#b6916c');
 face(c,q,pt(q.x+6,q.y-4),0,h*.64,'#9b795e','#85614a');
 oval(c,x,y-h*.46,6,6,'#7b695c');
 for(let i=0;i<5;i++){
  const d=i-2;c.beginPath();c.moveTo(x+d,y-h*.42);c.quadraticCurveTo(x-7+d*1.1,y-h*.22,x-18+d*2.2,y+5);
  c.strokeStyle=['#65b9ac','#c3f6e8','#94e3d3'][i%3];c.lineWidth=1.6;c.stroke();
 }
 oval(c,x-18,y+6,10,2.4,'rgba(170,245,218,.65)');
}
function portal(c,x,y,h){
 oval(c,x,y,32,12,'#aa845d');oval(c,x,y-5,28,10,'#d9b685');
 archShape(c,x,y-4,24,h*.92);c.fillStyle=gradient(c,pt(x-25,y-h),pt(x+25,y),['#c6f3e5','#2a8587','#246c82']);c.fill();c.lineWidth=7;c.strokeStyle='#d5ad79';c.stroke();
 archShape(c,x,y-3,26,h*.96);c.strokeStyle='#ffe2a5';c.lineWidth=2;c.stroke();
 for(let i=0;i<7;i++){const a=i/7,dx=(i-3)*5.2;line(c,[pt(x+dx,y-12),pt(x+dx+1.9,y-21-a*31),pt(x+dx+2,y-27-a*34)],'#a5f8e3',i%2?1.2:.68);}
}
function boat(c,x,y){
 oval(c,x+1,y+1,23,4,'rgba(13,73,71,.45)');
 fill(c,[pt(x-18,y),pt(x-10,y+5),pt(x+11,y+3),pt(x+19,y-5),pt(x+4,y-8),pt(x-10,y-4)],'#875841','#63463c');
 line(c,[pt(x-16,y),pt(x-7,y+1),pt(x+16,y-5)],'#dfb081',1.7);
 line(c,[pt(x-1,y-10),pt(x+8,y+5)],'#c3925a',1.2);
}

export function paintSarvelProp(scene,content,d,depth,key){
 const type=d.style.slice(7);if(type==='water')return null;
 const at=p=>projectSurface(p.x,p.y,content),base=at(d),raw=d.groundFootprint.map(at);
 const bottom=Math.max(...raw.map(p=>p.y)),span=Math.max(...raw.map(p=>p.x))-Math.min(...raw.map(p=>p.x)),pure=deckOnly.has(type);
 const drawDepth=type==='bridge'?-99010:type==='boat'?-98990:type==='spring'||type==='fountain'?-98970:depth;
 const art=type==='castle'?capitalSpriteKey('desert','castle'):sprite(type);
 if(scene.textures.exists(art)){
  const src=scene.textures.get(art).getSourceImage();
  const h=d.height*(type==='palm'?1.04:type==='palace'?1.22:1.10),w=type==='palm'?h*.91:span*(type==='palace'?1.13:1.05);
  const image=scene.add.image(base.x,bottom+1,art).setOrigin(.5,.976).setScale(w/src.width,h/src.height).setDepth(drawDepth);
  image.setData('sarvelStyle',type);image.setData('sarvelBuilding',d.id);
  return {image,bounds:image.getBounds()};
 }
 const w=Math.ceil(Math.max(95,span+33,type==='palm'?d.height*1.27:0)),h=Math.ceil(d.height*1.37+65),ox=w*.5,oy=h-28,res=2;
 const texture=scene.textures.createCanvas(key,w*res,h*res),c=texture.context;
 c.scale(res,res);c.translate(ox-base.x,oy-base.y);c.lineJoin='round';c.lineCap='round';
 const seed=[...d.id].reduce((n,k)=>Math.imul(n,33)+k.charCodeAt(0)|0,9);
 if(type==='palm')palm(c,base.x,base.y,d.height,seed);
 else if(type==='stall')stall(c,raw,seed,d.color);
 else if(type==='canopy')canopy(c,raw,d.color);
 else if(type==='bridge')bridge(c,content,d,raw);
 else if(type==='rock')rock(c,raw,d.height,seed);
 else if(type==='portal')portal(c,base.x,base.y,d.height);
 else if(type==='boat')boat(c,base.x,base.y);
 else if(type==='spring')spring(c,base.x,base.y,d.height);
 else if(type==='fountain')fountain(c,base.x,base.y,d.height);
 else house(c,raw,d.height,type,seed);
 texture.refresh();
 const image=scene.add.image(base.x-ox,base.y-oy,key).setOrigin(0).setScale(1/res).setDepth(drawDepth);
 image.setData('sarvelStyle',type);if(!pure)image.setData('sarvelBuilding',d.id);
 return {image,bounds:image.getBounds(),textureKey:key};
}
