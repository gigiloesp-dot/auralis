import {eldorasPoint,ELDORAS_STAIR,ELDORAS_BRIDGE} from '../eldorasTown.js';
import {projectSurface} from '../surface.js';
export const ELDORAS_SPRITE_VARIANTS=['house','forge','temple','castle','rockwide','rocktall'];
const p=(x,y)=>({x,y}),up=(a,h)=>p(a.x,a.y-h);
const mix=(a,b,t)=>p(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t);
const rnd=(a,b)=>{let n=Math.imul(a+3743,7155171)^Math.imul(b+618,18451473);n=Math.imul(n^(n>>>9),711121);return ((n^(n>>>11))>>>0)/4294967296;};
function path(c,ps,close=true){c.beginPath();for(let i=0;i<ps.length;i++)c[i?'lineTo':'moveTo'](ps[i].x,ps[i].y);if(close)c.closePath();}
function fill(c,ps,color,edge,w=.8){path(c,ps);c.fillStyle=color;c.fill();if(edge){c.strokeStyle=edge;c.lineWidth=w;c.stroke();}}
function line(c,ps,color,w=1){path(c,ps,false);c.strokeStyle=color;c.lineWidth=w;c.stroke();}
function oval(c,x,y,rx,ry,color){if(rx<=0||ry<=0)return;c.beginPath();c.ellipse(x,y,rx,ry,0,0,6.284);c.fillStyle=color;c.fill();}
function grad(c,x,y,x1,y1,stops){const g=c.createLinearGradient(x,y,x1,y1);stops.forEach(([s,color])=>g.addColorStop(s,color));return g;}
function glow(c,x,y,r){
 const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(255,176,77,.61)');g.addColorStop(.4,'rgba(242,112,39,.2)');g.addColorStop(1,'rgba(225,82,28,0)');oval(c,x,y,r,r,g);
}
function stoneVeneer(c,a,b,h,seed,dark=false){
 const v=mix(a,b,.5),near=dark?'#4e4b45':'#746653';
 fill(c,[a,b,up(b,h),up(a,h)],grad(c,v.x,v.y-h,v.x,v.y,[[0,dark?'#9b8c71':'#cab38b'],[1,near]]),'#4d483e');
 const rows=Math.ceil(h/9),cols=Math.max(2,Math.ceil(Math.abs(b.x-a.x)/15));
 for(let j=0;j<rows;j++){
  const bot=j/rows*h,top=(j+1)/rows*h;
  for(let i=-1;i<cols;i++){
   const shift=(j%2)*.5,l=Math.max(0,(i+shift)/cols),r=Math.min(1,(i+shift+.94)/cols);
   if(l>=r)continue;
   const shade=rnd(seed+j,i),q=mix(a,b,l),f=mix(a,b,r);
   fill(c,[up(q,bot+.7),up(f,bot+.7),up(f,top-.58),up(q,top-.58)],shade>.6?'rgba(246,215,154,.16)':'rgba(32,34,32,.09)');
   if(shade>.67)line(c,[up(q,top-1),up(f,top-1)],'rgba(246,219,160,.25)',.75);
  }
 }
}
function rampart(c,ps,h,seed,pier){
 const [a,b,d,e]=ps;
 // Shaded inner and outer faces, with a bright wide limestone cap.
 stoneVeneer(c,a,e,h,seed,true);stoneVeneer(c,a,b,h,seed+7,true);
 stoneVeneer(c,b,d,h,seed+11,true);stoneVeneer(c,e,d,h,seed+22);
 const top=ps.map(q=>up(q,h));fill(c,top,'#a49e88','#524c43',1);
 line(c,[top[0],top[1]],'#e4d7b6',1.8);line(c,[top[3],top[2]],'#c8b797',1.9);
 const merlons=pier?3:Math.max(3,Math.round(Math.hypot(d.x-e.x,d.y-e.y)/17));
 for(let i=0;i<merlons;i++){
  const j=(i+.05)/merlons,k=(i+(pier?.85:.58))/merlons,aa=mix(a,b,j),bb=mix(a,b,k),ee=mix(e,d,j),dd=mix(e,d,k),r=pier?8:7;
  const start=[mix(ee,aa,.18),mix(dd,bb,.18),ee,dd].map(q=>up(q,h));
  fill(c,[start[2],start[3],up(start[3],r),up(start[2],r)],i%2?'#8f856e':'#9b9077','#605749',.7);
  fill(c,[start[0],start[1],start[3],start[2]].map(q=>up(q,r)),i%2?'#beb39a':'#d1c5a5','#8b8068',.7);
 }
 for(let i=0;i<5;i++){
  const t=rnd(seed,i),q=up(mix(e,d,t),h*(.2+.49*rnd(seed+4,i)));
  line(c,[q,p(q.x+(i%2?-4:5),q.y+5),p(q.x+1,q.y+8)],i%2?'rgba(75,88,51,.65)':'rgba(36,38,33,.43)',1.15);
 }
 if(pier)glow(c,up(mix(e,d,.5),h-9).x,up(mix(e,d,.5),h-9).y,8);
}
function foliage(c,x,y,r,seed){
 const tone=['#252f24','#374326','#4a592b','#657443','#7e8847','#85964b'];
 for(let i=0;i<48;i++){
  const an=rnd(seed,i)*6.284,ra=Math.sqrt(rnd(seed+9,i))*r,px=x+Math.cos(an)*ra,py=y+Math.sin(an)*ra*.57,sz=2+rnd(seed+71,i)*5;
  oval(c,px,py,sz,sz*.54,tone[Math.floor(rnd(seed+15,i)*tone.length)]);
  if(i%9===1)oval(c,px-1,py-2,sz*.44,sz*.21,'rgba(204,200,129,.7)');
 }
}
function rock(c,ps,h,seed){
 const [a,b,d,e]=ps,w=Math.abs(b.x-a.x),m=mix(a,b,.5),baseFront=mix(e,d,.5);
 const n=Math.max(4,Math.min(11,Math.floor(w/31))),front=[],crest=[];
 for(let i=0;i<=n;i++){
  const t=i/n,px=mix(e,d,t),back=mix(a,b,t),z=Math.min(1,Math.sin(t*Math.PI)*.37+.58+rnd(seed,i)*.28)*h;
  front.push({bottom:p(px.x,px.y+(rnd(seed+17,i)-.5)*12),top:p(px.x+(rnd(seed+7,i)-.5)*12,px.y-z)});
  crest.push(p(back.x+(rnd(seed+8,i)-.5)*14,back.y-z*.88-8));
 }
 const hues=['#645f54','#807765','#918773','#716b5e','#aca38a','#736d63','#8c8069'];
 for(let i=0;i<n;i++){
  const a=front[i],b=front[i+1],poly=[a.bottom,b.bottom,b.top,a.top],x=(a.top.x+b.top.x)*.5,depth=(a.top.y+b.top.y)*.5;
  fill(c,poly,grad(c,x,depth,x,baseFront.y+5,[[0,hues[Math.floor(rnd(seed+43,i)*hues.length)]],[.52,'#706c60'],[1,'#494940']]),'#58564c');
  c.save();path(c,poly);c.clip();
  const levels=7;
  for(let j=0;j<levels;j++){
   const t=(j+.4)/levels,q=mix(a.top,a.bottom,t),f=mix(b.top,b.bottom,Math.min(.99,t+(rnd(seed+j,i)-.5)*.11)),m=mix(q,f,.3+rnd(seed,i+j)*.4);m.y+=5+rnd(seed+11,i+j)*10;
   line(c,[q,m,f],'rgba(41,42,37,.67)',2);line(c,[up(q,-1.7),up(m,-1.7),up(f,-1.7)],'rgba(226,209,171,.32)',1.15);
   const v=mix(m,f,.38),l=p(v.x+4,v.y+7+rnd(seed+9,j)*11);
   line(c,[v,l,p(l.x-2,l.y+8)],'rgba(41,42,37,.53)',.9);
  }
  for(let j=0;j<26;j++){
   const v=mix(mix(a.top,a.bottom,rnd(seed+i,j)),mix(b.top,b.bottom,rnd(seed+i,j)),rnd(seed+i+56,j));
   oval(c,v.x,v.y,1+rnd(seed+7,j)*3,.55+rnd(seed+4,j),j%3?'rgba(37,34,30,.19)':'rgba(232,221,187,.23)');
  }
  c.restore();
 }
 for(let i=0;i<n;i++){
  const q=front[i].top,f=front[i+1].top;
  fill(c,[q,f,crest[i+1],crest[i]],i%2?'#9b9b7c':'#a9a282','#717361');
  line(c,[q,f],'#bdb595',1.65);
  if(rnd(seed+6,i)>.23){const v=mix(mix(q,f,.46),mix(crest[i],crest[i+1],.46),.32);foliage(c,v.x,v.y,Math.min(20,w/(n*1.35)),seed+i);}
  if(rnd(seed+7,i)>.42){const a=mix(q,f,.35),j=i%2;line(c,[up(a,3),p(a.x+3,a.y+11),p(a.x+j*7,a.y+23),p(a.x-2,a.y+33+(i%3)*7)],'#444e30',1.65);for(let t=0;t<7;t++)oval(c,a.x+(rnd(seed+i,t)-.5)*12,a.y+t*5,3.8-t*.34,1.8,'#647343');}
 }
 for(const i of [1,n-1]){const v=front[i].bottom;foliage(c,v.x,v.y,Math.min(18,w*.12),seed+i+19);}
}
function fire(c,x,y,h=42){
 glow(c,x,y-h+5,23);line(c,[p(x,y),p(x+1,y-h+9)],'#352d27',3.3);
 line(c,[p(x-1,y),p(x,y-h+8)],'#998365',1);
 const v=y-h+6;c.fillStyle='#be6722';c.beginPath();c.moveTo(x-6,v+9);c.quadraticCurveTo(x-9,v-2,x-2,v-5);c.quadraticCurveTo(x+2,v-8,x+4,v-14);c.quadraticCurveTo(x+9,v-3,x+6,v+9);c.closePath();c.fill();
 oval(c,x,v+3,3.7,7,'#ffd56e');oval(c,x+1,v+4,1.9,4,'#fff2ba');line(c,[p(x-6,v+9),p(x+6,v+9)],'#514137',2.2);
}
function cypress(c,x,y,h,seed){
 line(c,[p(x,y+3),p(x,y-h*.78)],'#51462f',3);const palette=['#36472c','#516340','#637851','#75865a'];
 oval(c,x,y-h*.53,h*.12,h*.43,palette[0]);
 for(let i=0;i<34;i++){
  const t=i/34,yy=y-h*(.18+t*.82),w=Math.sin((1-t)*Math.PI*.82)*h*.11;
  oval(c,x+(rnd(seed,i)-.45)*w*1.62,yy,2+w*.57,3+h*.039,palette[i%4]);
 }
}
function stall(c,ps,seed){
 let [a,b,d,e]=ps;
 const colors=[['#ac5556','#ddab63','#9a4443'],['#8e6241','#d9bd87','#a26344'],['#566c82','#d5aa64','#50627a']];
 const pal=colors[Math.floor(rnd(seed,4)*3)],roof=ps.map((v,i)=>up(v,i<2?43:32));
 for(const v of ps)line(c,[v,up(v,38)],'#60442f',2.6);
 fill(c,[up(e,17),up(d,17),up(b,17),up(a,17)],'#bc9567','#70513d');
 stoneVeneer(c,e,d,12,seed);
 for(let i=0;i<9;i++){
  const t=i/9,n=(i+1)/9,ca=mix(roof[0],roof[1],t),cb=mix(roof[0],roof[1],n),cd=mix(roof[3],roof[2],n),ce=mix(roof[3],roof[2],t);
  fill(c,[ca,cb,cd,ce],i%2?pal[1]:pal[0],'#8c6b51',.44);
  fill(c,[ce,cd,up(cd,-4),up(mix(ce,cd,.5),-6),up(ce,-3)],i%2?pal[1]:pal[2]);
 }
}
function house(c,ps,h,seed){
 const [a,b,d,e]=ps,w= Math.abs(e.x-d.x),peak=up(mix(a,b,.53),h),ridge=up(mix(e,d,.53),h-4);
 stoneVeneer(c,a,e,h*.57,seed,true);stoneVeneer(c,b,d,h*.56,seed+7,true);stoneVeneer(c,e,d,h*.56,seed+2);
 const left=[up(a,h*.59),peak,ridge,up(e,h*.59)],right=[peak,up(b,h*.58),up(d,h*.58),ridge];
 for(const [idx,roof] of [left,right].entries()){
  fill(c,roof,idx?'#805046':'#ac6150','#443830');
  for(let j=1;j<11;j++){const t=j/11;
   line(c,[mix(roof[0],roof[3],t),mix(roof[1],roof[2],t)],'#6b4740',1.15);
   for(let i=1;i<8;i++){const u=(i+rnd(seed+j,i)*.4)/9;
    line(c,[mix(mix(roof[0],roof[3],t),mix(roof[1],roof[2],t),u),mix(mix(roof[0],roof[3],t-.075),mix(roof[1],roof[2],t-.075),u)],'rgba(237,164,103,.26)',.8);
   }
  }
 }
 const m=mix(e,d,.5);oval(c,m.x,m.y-13,Math.min(w*.15,11),15,'#504433');
 for(const t of [.22,.74]){const v=mix(e,d,t),g=grad(c,v.x,v.y-37,v.x,v.y-14,[[0,'#ffec9b'],[1,'#bb6f35']]);oval(c,v.x,v.y-23,5,8,g);line(c,[p(v.x,v.y-15),p(v.x,v.y-31)],'#655035',1);}
}
function stair(c,content){
 const {center,top,bottom,width,risers}=ELDORAS_STAIR;
 const at=(a,b)=>{const w=eldorasPoint(content.eldoras,a,b);return projectSurface(w.x,w.y,content);};
 const l=center-width*.5,r=center+width*.5,dt=(bottom-top)/risers;
 for(const [side,a] of [[-1,l],[1,r]]){
  // Mortared retaining cheeks are wider at the foot and shorter on the landings.
  // Their footsteps follow the same rise as the terrain instead of forming a flat rim.
  for(let i=0;i<risers;i++){
   const y=top+i*dt,q=y+dt,out=a+side*(12+(i>risers-4?7:0));
   const bi=at(a,y),bo=at(out,y),fi=at(a,q),fo=at(out,q);
   const shade=side===-1?'#5c5649':'#635b4c',cap=side===-1?'#a49373':'#c0ab85';
   fill(c,[bo,fo,up(fo,11),up(bo,11)],shade,'#514c40',1);
   fill(c,[fi,fo,up(fo,11),up(fi,11)],'#655b49','#51493b',1);
   fill(c,[up(bi,11),up(bo,11),up(fo,11),up(fi,11)],cap,'#796c55',.8);
   line(c,[up(fi,11),up(fo,11)],side===-1?'#bcaa87':'#d6c3a0',1.45);
   const seam=mix(bo,fo,.48+rnd(41,i)*.12);
   line(c,[up(seam,1),up(seam,10)],'#716650',.8);
   if(i%5===3){const v=mix(bo,fo,.6);oval(c,v.x+side*2,v.y-1,4,2,'#586643');oval(c,v.x+side*6,v.y,2.4,1.3,'#7c8152');}
  }
 }
 for(let i=0;i<risers;i++){
  const y=top+i*dt,q=y+dt,la=at(l,y),ra=at(r,y),lf=at(l,q),rf=at(r,q);
  const lip=3.5+rnd(8,i)*2.1,fl=up(lf,lip),fr=up(rf,lip),shade=rnd(13,i);
  fill(c,[la,ra,fr,fl],grad(c,la.x,la.y,la.x,lf.y,[[0,shade<.5?'#b8a98a':'#c8ba9d'],[1,shade<.5?'#a89b81':'#b0a084']]),'#877859',.65);
  fill(c,[fl,fr,rf,lf],shade>.5?'#6c634e':'#746a55','#615842',.65);
  line(c,[fl,fr],shade>.5?'#e7d5b4':'#cbb794',1.15);
  for(const [j,u] of [.18+(i%3)*.039,.47+(i%2)*.07,.79-(i%3)*.06].entries()){
   const t=mix(la,ra,u),v=mix(fl,fr,u+.014);
   line(c,[t,mix(t,v,.58),v,mix(lf,rf,u+.012)],'#8b7b63',.78);
   const f=mix(t,v,.42);oval(c,f.x+3,f.y,1.5+rnd(i,j)*2.35,.67,'rgba(100,91,73,.4)');
  }
  for(let j=0;j<11;j++){
   const u=rnd(91+i,j),v=rnd(31+i,j),q=mix(mix(la,ra,u),mix(fl,fr,u),v);
   oval(c,q.x,q.y,.8+rnd(i,j)*1.6,.47,j%3?'rgba(75,70,53,.13)':'rgba(249,231,197,.31)');
  }
 }
 // The outer edges are capped above the treads, with separate piers at both landings.
 for(const a of [l-9,r+9])for(const b of [top+11,bottom-12]){
  const v=at(a,b);
  fill(c,[p(v.x-6,v.y+1),p(v.x+6,v.y+1),p(v.x+6,v.y-18),p(v.x-6,v.y-18)],'#7b6e56','#524a3b');
  fill(c,[p(v.x-7,v.y-17),p(v.x+7,v.y-17),p(v.x+7,v.y-23),p(v.x-7,v.y-23)],'#ad9976','#70614d');
  fill(c,[p(v.x-7,v.y-23),p(v.x+7,v.y-23),p(v.x+4,v.y-27),p(v.x-5,v.y-27)],'#d0bd9b','#857457');
 }
}
function bridge(c,content){
 const {center,back,front,width}=ELDORAS_BRIDGE;
 const at=(a,b)=>{const w=eldorasPoint(content.eldoras,a,b);return projectSurface(w.x,w.y,content);};
 const n=19,l=center-width*.5,r=center+width*.5;
 for(let i=0;i<n;i++){
  const b=back+(front-back)*i/n,q=back+(front-back)*(i+1)/n;
  const ps=[at(l,b),at(r,b),at(r,q),at(l,q)];
  fill(c,ps,i%2?'#a49373':'#af9f80','#75674c',.85);
  line(c,[mix(ps[0],ps[1],.4+(i%2)*.15),mix(ps[3],ps[2],.4+(i%2)*.15)],'#78654d',.87);
 }
 for(const a of [l,r]){
  const points=Array.from({length:10},(_,i)=>at(a,back+(front-back)*i/9));
  line(c,points,'#645a46',9);
  for(const v of points)line(c,[v,up(v,9)],'#807259',3.5);
  line(c,points.map(v=>up(v,8)),'#897a61',5);line(c,points.map(v=>up(v,10)),'#d2bd94',2.1);
 }
}
function rosette(c,base){
 const {x,y}=base;
 oval(c,x,y,44,21,'#8e7c61');oval(c,x,y,41,19,'#c7b38f');oval(c,x,y,38,17.5,'#898c74');oval(c,x,y,35,16,'#a39474');
 for(let i=0;i<48;i++){
  const t=Math.PI*2*i/48,px=x+Math.cos(t)*39,py=y+Math.sin(t)*18.3;
  oval(c,px,py,i%4===0?2.3:1.55,i%4===0?1.32:.78,i%4===0?'#ead6a9':'#75634d');
 }
 for(let i=0;i<8;i++){
  const a=Math.PI*i/4,to=(r,t)=>p(x+Math.cos(t)*r,y+Math.sin(t)*r*.46);
  fill(c,[to(7,a-.54),to(30,a),to(7,a+.54),p(x,y)],i%2?'#aa805d':'#667f76','#d1b592',.75);
 }
 oval(c,x,y,5,2.4,'#debd8b');
}
export function paintEldorasProp(scene,content,d,depth,key){
 const type=d.style.slice(8),base=projectSurface(d.x,d.y,content),ps=d.groundFootprint.map(a=>projectSurface(a.x,a.y,content));
 const flat=type==='steps'||type==='bridge'||type==='rosette',masonry=type==='wall'||type==='pier',w=Math.ceil(Math.max(masonry?48:100,Math.max(...ps.map(a=>Math.abs(a.x-base.x)))*2+(masonry?27:72)));
 const sprite='eldoras-painted-'+(type==='rock'?(d.id.includes('-wall')?'rockwide':'rocktall'):type);
 if((ELDORAS_SPRITE_VARIANTS.includes(type)||type==='rock')&&scene.textures.exists(sprite)){
  const src=scene.textures.get(sprite).getSourceImage(),span=Math.max(...ps.map(v=>v.x))-Math.min(...ps.map(v=>v.x));
  const size=type==='rock'?span*1.08:type==='house'||type==='forge'?span*1.16:type==='temple'?Math.min(span*1.04,205*src.width/src.height):Math.min(span,226*src.width/src.height);
  const foot=Math.max(...ps.map(v=>v.y));
  const image=scene.add.image(base.x,foot+3,sprite).setOrigin(.5,.996).setScale(size/src.width,type==='rock'?Math.min(d.height*(d.id.includes('-wall')?1.38:1.13),size*src.height/src.width)/src.height:size/src.width).setDepth(depth);
  if(type==='rock'&&(d.id.includes('-east-wall')||(!d.id.includes('-west-wall')&&d.id.split('').reduce((sum,ch)=>sum+ch.charCodeAt(0),0)%2)))image.setFlipX(true);
  image.setData('eldorasStyle',type);return {image,bounds:image.getBounds()};
 }
 const ht=type==='rosette'?90:flat?426:Math.ceil(Math.max(100,d.height+Math.max(...ps.map(a=>Math.abs(a.y-base.y)))*2+68)),ox=w/2,oy=flat?ht*.55:ht-39,scale=masonry?1.25:w>300?1.35:2;
 const texture=scene.textures.createCanvas(key,Math.ceil(w*scale),Math.ceil(ht*scale)),c=texture.context;
 c.scale(scale,scale);c.translate(ox-base.x,oy-base.y);
 c.lineJoin='round';c.lineCap='round';
 const seed=[...d.id].reduce((n,k)=>Math.imul(n,33)+k.charCodeAt(0)|0,9);
 if(flat){
  if(type==='steps')stair(c,content);else if(type==='bridge')bridge(c,content);else rosette(c,base);
 }else{
  if(!masonry)oval(c,base.x+3,base.y+8,Math.min(w*.45,211),type==='rock'?23:12,'rgba(48,44,31,.21)');
  switch(type){
   case 'wall':rampart(c,ps,d.height,seed,false);break;
   case 'pier':rampart(c,ps,d.height,seed,true);break;
   case 'rock':rock(c,ps,d.height,seed);break;
   case 'cypress':cypress(c,base.x,base.y,d.height,seed);break;
   case 'torch':fire(c,base.x,base.y,d.height);break;
   case 'stall':stall(c,ps,seed);break;
   default:house(c,ps,d.height,seed);
  }
 }
 texture.refresh();
 const image=scene.add.image(base.x-ox,base.y-oy,key).setOrigin(0).setScale(1/scale).setDepth(flat?-98999:depth);
 image.setData('eldorasStyle',type);
 return {image,textureKey:key,bounds:image.getBounds()};
}
