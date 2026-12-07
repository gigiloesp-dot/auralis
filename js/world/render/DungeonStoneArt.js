import {dungeonReliefPlan} from '../../dungeons/dungeonRelief.js';
import {projectSurface} from '../surface.js';
import {dungeonInteriorStyle,dungeonPerimeter} from './DungeonInteriorArt.js';

const cache=new WeakMap();
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const up=(a,n)=>({x:a.x,y:a.y-n});
const seed=(a,b,c)=>((Math.imul(a|0,1836311903)+Math.imul(b|0,2971215073)+Math.imul(c,617651))>>>0)/4294967296;
const shade=(n,k)=>[[16,255],[8,255],[0,255]].reduce((v,[shift])=>v|Math.min(255,Math.round(((n>>shift)&255)*k))<<shift,0);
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
  const n=Math.max(1,Math.ceil(Math.hypot(x-u,y-v)/48));
  for(let i=0;i<n;i++){
   const a=mix({x,y},{x:u,y:v},i/n),b=mix({x,y},{x:u,y:v},(i+1)/n),m=mix(a,b,.5);
   segments.push({a,b,m,nx,ny});
  }
 }
 cache.set(c.walkableRects,segments);return segments;
}
const local=(p,chunk)=>p.x>=chunk.x&&p.x<chunk.x+chunk.width&&p.y>=chunk.y&&p.y<chunk.y+chunk.height;
const hue=(theme,key)=>parseInt(theme[key].slice(1),16);
function stoneWall(g,c,t,{a,b,m,nx,ny}){
 const back=nx<0||ny<0,kind=c.farmCatacomb?'carved':c.region==='forest'&&!c.viperKeep?'carved':t.material==='sandstone'?'ashlar':t.material==='marble'?'ashlar':t.material==='ice'?'crystal':'mixed';
 const q=seed(m.x,m.y,1),h=back?(kind==='crystal'?72:kind==='ashlar'?68:84)+q*21:10+q*7;
 const A=projectSurface(a.x,a.y,c),B=projectSurface(b.x,b.y,c),topA=up(A,h-(kind==='ashlar'?0:7*seed(a.x,a.y,2))),topB=up(B,h-(kind==='ashlar'?0:7*seed(b.x,b.y,2)));
 const cap=back?(kind==='ashlar'?17:24):12,off=p=>({x:p.x+(nx-ny)*cap*.7071,y:p.y+(nx+ny)*cap*.3535});
 const wall=hue(t,'wall'),light=hue(t,'light'),cut=back?.87:.60;
 poly(g,[A,B,up(off(B),-6),up(off(A),-6)],0x120e16,.62);
 poly(g,[A,B,topB,topA],shade(wall,cut*(.90+q*.17)));
 poly(g,[topA,topB,off(topB),off(topA)],shade(wall,back?1.27:.85));
 const rows=back?kind==='ashlar'?5:kind==='crystal'?3:4:1;
 for(let j=0;j<rows;j++){
  const lo=j/rows,hi=(j+1)/rows,a0=mix(A,topA,lo),b0=mix(B,topB,lo),a1=mix(A,topA,hi),b1=mix(B,topB,hi);
  const mid=(j%2?.34:.59)+(q-.5)*.12,p=mix(a0,b0,mid),r=mix(a1,b1,1-mid*.75),lip=mix(p,r,.48);
  poly(g,[a0,p,lip,r,a1],shade(wall,cut*(.94+seed(m.x,m.y,j+4)*.26)));
  poly(g,[p,b0,b1,r,lip],shade(wall,cut*(.82+seed(m.x,m.y,j+10)*.24)));
  line(g,a0,b0,1.3,0x151218,.60);
  line(g,up(a0,1),up(b0,1),.85,light,.20);
  line(g,p,lip,1.3,0x1b171b,.55);
  line(g,lip,r,1.3,0x18161b,.46);
  if(kind==='crystal'&&back&&q>.66&&j===1){const tip=up(lip,13);poly(g,[tip,up(lip,-5),mix(p,b0,.28)],hue(t,'aura'),.40);}
 }
 line(g,topA,topB,back?1.3:1,light,back?.44:.25);
 if(back&&q>.91){
  const lantern=up(mix(A,B,.52),h*.63),glow=hue(t,'aura');
  for(const [r,a] of [[15,.035],[11,.07],[7,.18]])g.fillStyle(glow,a).fillCircle(lantern.x,lantern.y,r);
  g.fillStyle(0x302721,1).fillEllipse(lantern.x,lantern.y+5,9,5);
  g.fillStyle(glow,.85).fillEllipse(lantern.x,lantern.y,5,9);
  g.fillStyle(0xffeed3,.8).fillCircle(lantern.x,lantern.y-2,1.8);
 }
}
function stairs(g,c,t,p){
 const {cx,cy,ux,uy,half,ramp,side}=p,base=hue(t,'trim'),lamp=hue(t,'light'),stone=hue(t,'wall');
 const point=(u,v)=>projectSurface(cx+u*ux-v*uy,cy+u*uy+v*ux,c);
 for(const sign of [-1,1]){
  const n=9,w=side*.97;
  for(let i=0;i<n;i++){
   const a=sign*(half-ramp*i/n),b=sign*(half-ramp*(i+1)/n),l=point(a,-w),r=point(a,w),c1=point(b,w),d=point(b,-w);
   poly(g,[l,r,c1,d],shade(base,i%2?1.12:.94),.82);
   poly(g,[l,r,up(r,-2.5),up(l,-2.5)],shade(stone,.61),.87);
   line(g,up(l,.5),up(r,.5),1.6,lamp,.57);
   line(g,l,d,3,shade(base,1.35),.86);line(g,r,c1,3,shade(base,1.35),.86);
  }
 }
}
export function paintDungeonStone(scene,c,chunk){
 const t=dungeonInteriorStyle(c);
 if(!t||c.arenaFloor||!c.walkableRects?.length)return [];
 const walls=wallSegments(c).filter(p=>local(p.m,chunk)),courses=dungeonReliefPlan(c).filter(p=>local({x:p.cx,y:p.cy},chunk));
 if(!walls.length&&!courses.length)return [];
 const g=scene.add.graphics().setDepth(-99980).setData('dungeonStone',walls.length).setData('dungeonStairs',courses.length);
 for(const p of walls)stoneWall(g,c,t,p);
 for(const p of courses)stairs(g,c,t,p);
 return [g];
}
