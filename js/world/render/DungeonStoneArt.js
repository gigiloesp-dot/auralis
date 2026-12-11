import {dungeonReliefPlan} from '../../dungeons/dungeonRelief.js';
import {projectSurface} from '../surface.js';
import {project} from '../projection.js';
import {dungeonInteriorStyle,dungeonPerimeter} from './DungeonInteriorArt.js';

const cache=new WeakMap();
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const up=(a,n)=>({x:a.x,y:a.y-n});
const seed=(a,b,c)=>{let x=Math.imul(a|0,1836311903)^Math.imul(b|0,2971215073)^Math.imul(c,617651);x=Math.imul(x^x>>>15,2246822507);return ((x^x>>>13)>>>0)/4294967296;};
const shade=(n,k)=>[16,8,0].reduce((v,s)=>v|Math.min(255,Math.round(((n>>s)&255)*k))<<s,0);
function poly(g,p,color,alpha=1){
 g.fillStyle(color,alpha).beginPath().moveTo(p[0].x,p[0].y);
 for(let i=1;i<p.length;i++)g.lineTo(p[i].x,p[i].y);
 g.closePath().fillPath();
}
const line=(g,a,b,w,k,alpha=1)=>g.lineStyle(w,k,alpha).lineBetween(a.x,a.y,b.x,b.y);
function wallSegments(c){
 if(cache.has(c.walkableRects))return cache.get(c.walkableRects);
 const segments=[];
 for(const [x,y,u,v,nx,ny]of dungeonPerimeter(c.walkableRects)){
  const length=Math.hypot(x-u,y-v),n=Math.max(1,Math.ceil(length/71));
  for(let i=0;i<n;i++){
   const a=mix({x,y},{x:u,y:v},i/n),b=mix({x,y},{x:u,y:v},(i+1)/n),m=mix(a,b,.5);
   segments.push({a,b,m,nx,ny});
  }
 }
 cache.set(c.walkableRects,segments);return segments;
}
const local=(p,chunk)=>p.x>=chunk.x&&p.x<chunk.x+chunk.width&&p.y>=chunk.y&&p.y<chunk.y+chunk.height;
const hue=(theme,key)=>parseInt(theme[key].slice(1),16);

function geology(c,t){
 if(c.theme==='frost'||['ice','rail'].includes(t.material))return {style:'glacial',height:101,crag:30,vault:39};
 if(c.theme==='shadow'||['slate','geode','obsidian'].includes(t.material))return {style:'shale',height:96,crag:37,vault:28};
 if(c.region==='desert')return {style:'eroded',height:76,crag:24,vault:32};
 return {style:c.region==='forest'&&!c.viperKeep?'rooted':'limestone',height:86,crag:37,vault:37};
}
function rawWall(g,c,t,rock,{a,b,m,nx,ny}){
 const back=nx<0||ny<0,kind=rock.style,wall=hue(t,'wall'),light=hue(t,'light'),aura=hue(t,'aura'),q=seed(m.x,m.y,1);
 const height=p=>back?rock.height+rock.crag*(seed(p.x,p.y,2)-.35):8+seed(p.x,p.y,2)*10;
 const A=projectSurface(a.x,a.y,c),B=projectSurface(b.x,b.y,c),HA=height(a),HB=height(b),Ap=up(A,HA),Bp=up(B,HB);
 const lean=back?rock.vault:9,off=(p,n)=>({x:p.x+(nx-ny)*n*.7071,y:p.y+(nx+ny)*n*.3535});
 const P=mix(A,B,.27+(q-.5)*.24),R=mix(A,B,.73+(q-.5)*.15);
 const ridge=off(up(mix(A,B,.51),back?(HA+HB)*(.49+(q-.5)*.25):8),lean*.33);
 const lipA=off(up(mix(A,B,.32),HA*(back?1.02+q*.17:.72)),lean*.38);
 const lipB=off(up(mix(A,B,.76),HB*(back?.95+(1-q)*.15:.81)),lean*.24);
 poly(g,[A,B,up(off(B,lean),-7),up(off(A,lean),-7)],0x16121b,back?.77:.51);
 poly(g,[A,P,ridge,lipA,Ap],shade(wall,back?(.72+q*.21):.66));
 poly(g,[P,R,lipB,ridge],shade(wall,back?.95:.70));
 poly(g,[R,B,Bp,lipB],shade(wall,back?.64+q*.23:.58));
 poly(g,[Ap,lipA,ridge,lipB,Bp,off(Bp,lean),off(lipA,lean*1.35),off(Ap,lean)],shade(wall,back?1.17+q*.12:.82));
 if(!back){line(g,Ap,lipA,1,light,.25);return;}
 // Individual rock fracture faces reach the crest, rather than forming horizontal
 // courses with mortar. The foot of a crack fades into the talus.
 const cleft=up(mix(P,R,.61),12+q*19),split=up(mix(A,B,.54),23+q*15);
 line(g,lipA,ridge,1.8,light,.37);line(g,ridge,split,1.7,0x15141c,.64);line(g,split,cleft,1.4,0x13121a,.48);
 for(let n=0;n<3;n++){
  const u=.13+.31*n,base=mix(A,B,u),top=up(base,Math.min(HA,HB)*(.19+seed(m.x,m.y,n+8)*.55));
  const tail=off(up(top,-10-q*8),-5-q*7),finish=off(up(top,8+q*6),5);
  line(g,tail,top,1.4,light,.15+q*.19);line(g,top,finish,.9,light,.12+q*.13);
 }
 if(kind==='glacial'&&q>.36){
  const n=1+Math.floor(q*4);
  for(let i=0;i<n;i++){
   const tooth=mix(lipA,Bp,(i+.2)/n),tip=up(off(tooth,-2+i*.9),-8-seed(m.x,m.y,i+13)*22);
   poly(g,[off(tooth,4),off(tooth,-4),tip],shade(aura,1.07),.51);line(g,tooth,tip,1,light,.63);
  }
 }else if(kind==='eroded'&&q>.24){
  for(let i=0;i<3;i++){
   const l=up(mix(A,Ap,.18+i*.12),q*3),r=up(mix(B,Bp,.23+i*.13),-q*3),mid=up(mix(l,r,.49),4-i*3);
   line(g,l,mid,2,light,.17);line(g,mid,r,1.5,light,.22);
  }
 }else if(kind==='shale'&&q>.67){
  for(let i=0;i<3;i++){
   const start=up(mix(A,B,.22+i*.18),3),tip=up(off(start,(i-1)*7),9+seed(m.x,i,21)*17);
   poly(g,[off(start,-6),tip,off(start,4),up(start,-3)],aura,.46);line(g,tip,off(start,4),.9,light,.62);
  }
 }else if(kind==='rooted'&&q>.63){
  const a=off(up(lipA,10),17),b=mix(lipA,ridge,.65),d=up(P,16),e=off(A,-10);
  for(const [w,c] of [[5,0x30271d],[2,shade(hue(t,'trim'),1.4)]]){
   line(g,a,b,w,c,.92);line(g,b,d,w,c,.92);line(g,d,e,w*.84,c,.88);
  }
 }
 if(q>.91){
  const lamp=up(mix(A,B,.53),Math.min(HA,HB)*.53);
  for(const [r,a] of [[24,.035],[13,.075],[7,.18]])g.fillStyle(aura,a).fillCircle(lamp.x,lamp.y,r);
  g.fillStyle(0x302721,1).fillEllipse(lamp.x,lamp.y+5,9,5);
  g.fillStyle(aura,.85).fillEllipse(lamp.x,lamp.y,5,9);
  g.fillStyle(0xffeed3,.8).fillCircle(lamp.x,lamp.y-2,1.8);
 }
}
const crossPoint=(c,p,u,v,useHeight=true,offset=0)=>{
 const x=p.cx+u*p.ux-v*p.uy,y=p.cy+u*p.uy+v*p.ux;
 return up(useHeight?projectSurface(x,y,c):project(x,y,c.height),offset);
};
function stairs(g,c,t,p){
 const {half,ramp,side}=p,base=hue(t,'trim'),lamp=hue(t,'light'),stone=hue(t,'wall');
 const point=(u,v)=>crossPoint(c,p,u,v);
 for(const sign of [-1,1]){
  const n=7,w=side*.97;
  for(let i=0;i<n;i++){
   const a=sign*(half-ramp*i/n),b=sign*(half-ramp*(i+1)/n),l=point(a,-w),r=point(a,w),c1=point(b,w),d=point(b,-w);
   poly(g,[l,r,c1,d],shade(base,i%2?1.12:.94),.82);
   poly(g,[l,r,up(r,-2.5),up(l,-2.5)],shade(stone,.61),.87);
   line(g,up(l,.5),up(r,.5),1.6,lamp,.57);
  }
 }
}
function slope(g,c,t,p){
 const point=(u,v)=>crossPoint(c,p,u,v),stone=hue(t,'trim'),light=hue(t,'light');
 for(let i=0;i<13;i++){
  const u=p.half*(seed(p.cx,p.cy,i+3)*1.94-.97),w=p.side*(seed(p.cy,p.cx,i+7)*1.8-.9);
  const a=point(u-22,w-11),b=point(u+9,w-8),d=point(u+23,w+3),e=point(u-6,w+12);
  poly(g,[a,b,d,e],shade(stone,.70+seed(p.cx,p.cy,i+10)*.6),.42);
  if(i%2)line(g,b,d,1,light,.24);
 }
 for(const s of [-1,1]){
  for(let i=0;i<7;i++){
   const a=p.half*(i/3.5-1),b=p.half*((i+1)/3.5-1),l=p.side*(.82+seed(p.cx,i,30)*.22),r=p.side*(.84+seed(p.cx,i+1,30)*.22);
   line(g,point(a,s*l),point(b,s*r),2.8,stone,.53);
  }
 }
}
function crossing(scene,g,c,t,p){
 const point=(u,v)=>crossPoint(c,p,u,v),water=(u,v)=>crossPoint(c,p,u,v,false,-8);
 const icy=t.material==='ice',wood=!icy&&c.region!=='desert',ink=icy?0x91cfde:wood?0x8c6947:0x9e8860;
 const waterBody=icy?0x174d68:c.region==='desert'?0x196159:0x133c54,shine=icy?0xb7f3ff:0x8cdeca;
 const span=p.half*.69,deck=Math.min(p.width*.5-5,p.side*1.42),shore=p.width*.5+80;
 const contours=[[-1,-.77],[-.83,-1],[-.17,-.87],[.41,-.98],[.92,-.62],[1,-.1],[.80,.73],[.32,.94],[-.39,1],[-.97,.59],[-.73,.19]];
 const basin=contours.map(([x,y])=>water(x*span,y*shore));
 poly(g,basin,0x101c23,.96);
 poly(g,contours.map(([x,y])=>water(x*span*.93,y*shore*.91)),waterBody,.97);
 poly(g,contours.map(([x,y])=>water(x*span*.81,y*shore*.76)),shade(waterBody,1.18),.76);
 const ripples=scene.add.graphics().setDepth(-99979).setData('dungeonWaterCrossing',true);
 // Keep reflective ribbons beneath the deck and out of the walking lane.
 for(const s of [-1,1])for(let i=0;i<10;i++){
  const q=seed(p.cx,p.cy,i+28),u=(q-.5)*span*1.32,v=s*(deck+10+seed(p.cy,p.cx,i+14)*(shore-deck-29));
  const a=water(u-6,v),b=water(u+6+q*8,v-1),d=water(u+18+q*10,v+2);
  line(g,a,b,1.6,shine,.28);line(g,b,d,.9,shine,.21);
  line(ripples,a,d,3.8,shine,.27);
 }
 if(!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches&&scene.tweens){
  const tween=scene.tweens.add({targets:ripples,alpha:{from:.15,to:.9},duration:1800+p.height*17,yoyo:true,repeat:-1,ease:'Sine.easeInOut'});
  ripples.once('destroy',()=>tween.remove());
 }
 const caps=[point(-span,-deck),point(span,-deck),point(span,deck),point(-span,deck)];
 poly(g,[caps[0],caps[1],caps[2],caps[3]],icy?0x3c6171:wood?0x443329:0x53463c);
 for(let i=0;i<16;i++){
  const u=i/16*span*2-span,v=(i+1)/16*span*2-span,l=point(u,-deck),r=point(u,deck),a=point(v,-deck),b=point(v,deck);
  poly(g,[l,r,b,a],shade(ink,.72+seed(p.cx,i,33)*.39));
  line(g,up(l,.5),up(r,.5),icy?1:1.55,0x292227,icy?.33:.66);
  if(i%3===0)line(g,mix(l,r,.15),mix(a,b,.32),.75,shine,.13);
 }
 for(const s of [-1,1]){
  for(let i=0;i<4;i++){
   const a=point(span*(i/2-1),s*deck),b=point(span*((i+1)/2-1),s*deck);
   line(g,a,b,4,shade(ink,.61));line(g,up(a,10),up(b,10),3.7,shade(ink,1.26),.91);
   line(g,a,up(a,13),4.3,shade(ink,1.11));
   if(i===3)line(g,b,up(b,13),4.3,shade(ink,1.11));
  }
 }
 return ripples;
}
export function paintDungeonStone(scene,c,chunk){
 const t=dungeonInteriorStyle(c);
 if(!t||c.arenaFloor||!c.walkableRects?.length)return [];
 const walls=wallSegments(c).filter(p=>local(p.m,chunk)),courses=dungeonReliefPlan(c).filter(p=>local({x:p.cx,y:p.cy},chunk));
 if(!walls.length&&!courses.length)return [];
 const terrain=geology(c,t),g=scene.add.graphics().setDepth(-99980).setData('dungeonStone',walls.length).setData('dungeonRockProfile',terrain.style)
  .setData('dungeonStairs',courses.filter(p=>p.mode==='stairs').length).setData('dungeonSlopes',courses.filter(p=>p.mode==='slope').length).setData('dungeonBridges',courses.filter(p=>p.mode==='bridge').length);
 const objects=[g];
 for(const p of walls)rawWall(g,c,t,terrain,p);
 for(const p of courses){
  if(p.mode==='bridge')objects.push(crossing(scene,g,c,t,p));
  else if(p.mode==='slope')slope(g,c,t,p);
  else stairs(g,c,t,p);
 }
 return objects;
}
