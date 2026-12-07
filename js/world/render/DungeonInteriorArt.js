import {paintArenaInterior} from './ArenaInteriorArt.js';
import {CATACOMB_INTERIORS,DUNGEON_INTERIORS,VIPER_INTERIORS,GALA_INTERIORS} from './DungeonInteriorThemes.js';

export const DUNGEON_VOID='#100e17';
const TAU=Math.PI*2;
const color=(c,a=1)=>a>=1?c:`rgba(${parseInt(c.slice(1,3),16)},${parseInt(c.slice(3,5),16)},${parseInt(c.slice(5,7),16)},${a})`;
const hash=(x,y,n=0)=>{let h=Math.imul(x|0,1836311903)^Math.imul(y|0,2971215073)^Math.imul(n+1,1597334677);h=Math.imul(h^h>>>15,2246822507);return ((h^h>>>13)>>>0)/4294967296;};
function path(ctx,pts,close=false){ctx.beginPath();for(let i=0;i<pts.length;i++)(i?ctx.lineTo:ctx.moveTo).apply(ctx,pts[i]);if(close)ctx.closePath();}
function fill(ctx,pts,c){path(ctx,pts,true);ctx.fillStyle=c;ctx.fill();}
function stroke(ctx,pts,c,w=1){path(ctx,pts);ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke();}
function rect(ctx,x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,h);}
function ellipse(ctx,x,y,rx,ry,c){ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,TAU);ctx.fillStyle=c;ctx.fill();}
function ring(ctx,x,y,rx,ry,c,w=1){ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,TAU);ctx.lineWidth=w;ctx.strokeStyle=c;ctx.stroke();}
function circleLight(ctx,x,y,r,c,a){const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color(c,a));g.addColorStop(.38,color(c,a*.55));g.addColorStop(1,color(c,0));rect(ctx,x-r,y-r,r*2,r*2,g);}
function polygon(n,r,angle=0){return Array.from({length:n},(_,i)=>{const a=angle+i*TAU/n;return [Math.cos(a)*r,Math.sin(a)*r];});}
const fits=(r,x,y)=>x>r.x&&x<r.x+r.width&&y>r.y&&y<r.y+r.height;
const hits=(c,x,y,w,h,pad=0)=>x+w+pad>=c.x&&y+h+pad>=c.y&&x-pad<=c.x+c.width&&y-pad<=c.y+c.height;
export function dungeonInteriorStyle(c){return c.dungeon?(c.arenaFloor?{id:'round-trial'}:c.farmCatacomb?CATACOMB_INTERIORS[c.theme]:c.viperKeep?VIPER_INTERIORS[c.theme]:c.galaSanctum?GALA_INTERIORS[c.theme]:DUNGEON_INTERIORS[c.dungeonId]):null;}

// Sample the rectangular union once per world instance. Only true perimeter
// edges survive, so no wall or floor seam crosses a room/corridor junction.
export function dungeonPerimeter(rects){
 const xs=[...new Set(rects.flatMap(r=>[r.x,r.x+r.width]))].sort((a,b)=>a-b);
 const ys=[...new Set(rects.flatMap(r=>[r.y,r.y+r.height]))].sort((a,b)=>a-b);
 const edges=[],cells=ys.slice(1).map((b,j)=>xs.slice(1).map((d,i)=>rects.some(r=>fits(r,(xs[i]+d)/2,(ys[j]+b)/2))));
 for(let j=0;j<cells.length;j++)for(let i=0;i<cells[j].length;i++)if(cells[j][i]){
  const x=xs[i],y=ys[j],u=xs[i+1],v=ys[j+1];
  if(!cells[j-1]?.[i])edges.push([x,y,u,y,0,-1]);
  if(!cells[j+1]?.[i])edges.push([x,v,u,v,0,1]);
  if(!cells[j][i-1])edges.push([x,y,x,v,-1,0]);
  if(!cells[j][i+1])edges.push([u,y,u,v,1,0]);
 }
 const runs=new Map();
 for(const [x,y,u,v,nx,ny] of edges){const k=`${nx}/${ny}/${nx?x:y}`,a=runs.get(k)||[];a.push([nx?y:x,nx?v:u]);runs.set(k,a);}
 return [...runs].flatMap(([k,a])=>{
  const [nx,ny,f]=k.split('/').map(Number),spans=[];
  for(const [i,j] of a.sort((a,b)=>a[0]-b[0])){const prev=spans.at(-1);if(prev?.[1]===i)prev[1]=j;else spans.push([i,j]);}
  return spans.map(([a,b])=>nx?[f,a,f,b,nx,ny]:[a,f,b,f,nx,ny]);
 });
}
const roomsCache=new WeakMap();
function plan(content){
 if(roomsCache.has(content))return roomsCache.get(content);
 const p={edges:dungeonPerimeter(content.walkableRects),rooms:content.sideRooms?.length?[...content.rooms.slice(0,-1),...content.sideRooms,content.rooms.at(-1)]:content.rooms,rects:content.walkableRects};
 roomsCache.set(content,p);return p;
}

const TILE=Object.freeze({
 loam:[60,48,'organic'],cobble:[34,28,'organic'],wood:[83,15,'board'],ice:[86,72,'shard'],
 rail:[58,38,'brick'],ashlar:[79,47,'brick'],slate:[54,39,'shard'],mosaic:[24,24,'diamond'],
 marble:[67,56,'brick'],bands:[86,32,'brick'],basalt:[48,42,'shard'],geode:[75,65,'shard'],
 bricks:[36,27,'brick'],sand:[96,59,'ripple'],polished:[69,69,'diamond'],sandstone:[82,45,'brick'],obsidian:[63,63,'diamond']
});
function tile(ctx,x,y,w,h,kind,t,i,j){
 const a=hash(i,j,7),b=hash(i,j,8),top=color(t.light,.055+a*.13),base=color(a<.53?t.wall:t.trim,.13+a*.27);
 const pts=kind==='diamond'?[[x+w/2,y+1],[x+w-1,y+h/2],[x+w/2,y+h-1],[x+1,y+h/2]]:
  kind==='organic'||kind==='shard'?[[x+2,y+h*.18],[x+w*(.18+a*.18),y+1],[x+w-4,y+h*.1],[x+w-2,y+h*(.6+b*.18)],[x+w*.78,y+h-2],[x+w*.16,y+h-1],[x+2,y+h*.69]]:
  [[x+2,y+1],[x+w-2,y+1],[x+w-2,y+h-2],[x+2,y+h-2]];
 fill(ctx,pts,base);stroke(ctx,pts.slice(0,3),top,1);
 if(kind==='shard'){
  const cx=x+w*(.4+a*.25),cy=y+h*(.35+b*.22);
  fill(ctx,[pts[1],pts[2],[cx,cy],pts[0]],color(t.light,.045+b*.10));
  stroke(ctx,[[x+w*.17,y+h*.2],[cx,cy],[x+w*.7,y+h*.43],pts[4]],color(t.light,.11+a*.13),1);
 }else if(kind==='ripple'){
  for(let k=0;k<4;k++){const y0=y+h*.25+k*h*.15;stroke(ctx,[[x+w*.16,y0+3],[x+w*.42,y0],[x+w*.69,y0-2],[x+w*.87,y0+2]],color(t.light,.08+a*.08),1.2);}
 }else if(kind==='board'){
  stroke(ctx,[[x+6,y+h*.53],[x+w*.48,y+h*.41],[x+w-7,y+h*.58]],color(t.light,.13),1);
  ellipse(ctx,x+w*.79,y+h/2,1.3,1.3,color(t.light,.25));
 }else if(kind==='diamond'){
  const cx=x+w/2,cy=y+h/2;fill(ctx,[[cx,y+4],[cx+w*.32,cy],[cx,cy+h*.21],[cx-w*.32,cy]],color(t.light,.05+a*.14));
  if(a>.72)stroke(ctx,[[cx-5,cy+4],[cx+6,cy-5]],color(t.aura,.38),1.3);
 }else if(a>.46){
  const u=x+w*.43,v=y+h*.59;stroke(ctx,[[u-11,v+6],[u-2,v],[u+11,v-1]],color(t.light,.12),1.35);
 }
}
function material(ctx,c,t){
 const [w,h,kind]=TILE[t.material];
 rect(ctx,c.x,c.y,c.width,c.height,t.ground);
 for(let j=Math.floor(c.y/h)-1;j<=Math.ceil((c.y+c.height)/h);j++)for(let i=Math.floor(c.x/w)-1;i<=Math.ceil((c.x+c.width)/w);i++){
  tile(ctx,i*w+(j%2?w*.5:0),j*h,w,h,kind,t,i,j);
 }
 // Globally anchored grain: no repeated 512-unit tile and no seams at chunks.
 for(let j=Math.floor(c.y/13)-1;j<=Math.ceil((c.y+c.height)/13);j++)for(let i=Math.floor(c.x/13)-1;i<=Math.ceil((c.x+c.width)/13);i++){
  const n=hash(i,j,22);if(n<.54)continue;const x=13*i+hash(i,j,23)*12,y=13*j+hash(i,j,24)*12;
  rect(ctx,x,y,.75+n*1.65,n+.75,color(n>.77?t.light:'#131019',.12+n*.14));
 }
}
function masonryEdge(ctx,e,t){
 const [x,y,u,v,nx,ny]=e,dx=u===x?0:1,dy=v===y?0:1,length=u-x+v-y,origin=dx?x:y,back=nx<0||ny<0,step=t.material==='ice'||t.material==='geode'?42:32;
 const p=(s,d)=>[x+dx*s+nx*d,y+dy*s+ny*d];
 // Tall far-side facets, low broken near-side curbs. Everything is baked below
 // sprites; facade paint never becomes a wall, LOS blocker, or prop occluder.
 const w=back?37:16,h=back?17:8;
 fill(ctx,[p(0,-2),p(length,-2),p(length,w+19),p(0,w+19)],color(t.wall,.35));
 for(let grid=Math.floor(origin/step);grid*step<origin+length;grid++){
  const a=Math.max(0,grid*step-origin),b=Math.min(length,(grid+1)*step-origin);
  const k=hash(grid,nx?x:y,ny+3),d=w+4+k*(back?15:5),mid=(a+b)*.5;
  fill(ctx,[p(a,0),p(b,0),p(b,h+k*7),p(mid,h+4+k*5),p(a,h+k*6)],color('#11101a',.67));
  fill(ctx,[p(a,h+k*6),p(mid,h+4+k*5),p(b,h+k*7),p(b-1,d-8),p(mid,d+4),p(a+1,d-4)],color(t.wall,.93));
  stroke(ctx,[p(a+1,d-4),p(mid,d+4),p(b-1,d-8)],color(t.light,.30+k*.16),1.3);
  if(back&&k>.56&&b-a>15){
   stroke(ctx,[p(mid+3,h+3),p(mid-3,h+9),p(mid+5,d-3)],color(t.light,.22),1.2);
   if(t.motif==='frost'||t.motif==='heart'||t.motif==='mine')fill(ctx,[p(mid-6,h+7),p(mid+1,d+6),p(mid+8,h+9)],color(t.aura,.40));
  }
 }
}
function wearEdge(ctx,e,t){
 const [x,y,u,v,nx,ny]=e,dx=u===x?0:1,dy=v===y?0:1,length=u-x+v-y;
 const shade=ctx.createLinearGradient(x,y,x-nx*29,y-ny*29);
 shade.addColorStop(0,'rgba(9,8,15,.71)');shade.addColorStop(.28,'rgba(9,8,15,.46)');shade.addColorStop(1,'rgba(9,8,15,0)');
 fill(ctx,[[x,y],[u,v],[u-nx*29,v-ny*29],[x-nx*29,y-ny*29]],shade);
 stroke(ctx,[[x-nx*4,y-ny*4],[u-nx*4,v-ny*4]],color(t.light,.36),1);
 for(let o=16;o<length-15;o+=26){const a=hash(x+dx*o,y+dy*o,37);if(a<.26)continue;
  const px=x+dx*o-nx*6,py=y+dy*o-ny*6;
  stroke(ctx,[[px,py],[px+dx*5-nx*(8+a*8),py+dy*5-ny*(8+a*8)],[px+dx*(10+a*11)-nx*12,py+dy*(10+a*11)-ny*12]],color(a>.75?t.aura:t.light,.20+a*.14),1.30);
 }
}
// Designed emblems, inlays and remnants. Shapes are intentionally different,
// not just a common recolor; their size and highest contrast stay below mobs.
function motif(ctx,t,x,y,size,variant){
 ctx.save();ctx.translate(x,y);ctx.scale(size/90,size/90);
 const ink=color(t.light,.54),dim=color(t.light,.28),gold=color(t.aura,.55),shade=color(t.wall,.87),under=color('#101019',.6);
 const line=(p,c=ink,w=2)=>stroke(ctx,p,c,w);
 const shape=(p,c=shade)=>fill(ctx,p,c);
 const coin=(r,c=dim,w=2)=>ring(ctx,0,0,r,r,c,w);
 const gl=(x,y,r,a=.25)=>circleLight(ctx,x,y,r,t.aura,a);
 const T=t.motif;
 switch(T){
  case 'roots':
   for(let i=0;i<7;i++){const a=i*TAU/7+variant*.2;ctx.save();ctx.rotate(a);line([[0,0],[12,11],[22,4],[32,14],[46,12],[56,20]],under,10);line([[0,0],[12,11],[22,4],[32,14],[46,12],[56,20]],color(t.trim,.93),5);line([[21,4],[29,-8],[40,-14]],ink,1.7);ellipse(ctx,45,13,9,5,color(t.aura,.28));ctx.restore();}
   coin(21,ink,2.4);break;
  case 'web':
   coin(23,ink,4);coin(17,under,7);for(let n=0;n<8;n++){ctx.save();ctx.rotate(n*TAU/8);line([[19,0],[47,0]],ink,1.4);ctx.restore();}
   for(const r of [30,39,47])line([...polygon(8,r),polygon(8,r)[0]],dim,1.5);break;
  case 'oak':
   shape([[-46,30],[-46,-19],[0,-44],[46,-19],[46,30],[0,50]],under);line([[-46,30],[-46,-19],[0,-44],[46,-19],[46,30],[0,50],[-46,30]],gold,2.6);
   line([[0,28],[0,-28],[-12,-16],[0,-9],[17,-24]],ink,3);line([[-22,23],[0,14],[22,23]],ink,2.5);
   for(const s of [-1,1]){ellipse(ctx,s*23,-13,8,5,color(t.aura,.28));ellipse(ctx,s*12,-23,6,9,dim);}break;
  case 'frost':
   gl(0,0,62,.24);for(let i=0;i<6;i++){ctx.save();ctx.rotate(i*TAU/6);line([[0,0],[44,0]],ink,2.7);for(const n of [22,34])line([[n+7,-7],[n,0],[n+7,7]],gold,1.5);ctx.restore();}coin(14,ink);break;
  case 'mine':
   for(const s of [-1,1])line([[s*13,-54],[s*13,-19],[s*28,22],[s*28,54]],ink,3);
   for(let i=-48;i<=48;i+=13){const w=i<-10?20:i<20?28:34;line([[-w,i],[w,i]],color(t.trim,.77),3);}
   for(const [x,y,r] of [[-43,4,8],[42,-9,10],[40,24,7]]){gl(x,y,26);shape([[x-r,y],[x,y-r*2],[x+r,y],[x+2,y+r]],gold);}break;
  case 'fortress':
   shape([[-40,-32],[40,-32],[40,21],[0,49],[-40,21]],under);line([[-40,-32],[40,-32],[40,21],[0,49],[-40,21],[-40,-32]],ink,4);
   for(const s of [-1,1])line([[s*26,16],[s*26,-14],[s*16,-14],[s*16,16]],gold,2.5);
   line([[-9,24],[0,-22],[9,24]],ink,3);break;
  case 'watch':
   coin(46,dim,3);coin(34,dim);for(let i=0;i<8;i++){const a=i*TAU/8;ctx.save();ctx.rotate(a);shape([[12,-4],[i%2?34:51,0],[12,4]],i%2?dim:gold);ctx.restore();}
   shape(polygon(4,17,Math.PI/4),ink);break;
  case 'archive':
   for(const s of [-1,1]){shape([[s*4,-32],[s*44,-43],[s*44,26],[s*4,40]],under);line([[0,-31],[s*43,-43],[s*43,26],[0,42]],ink,3);
    for(let i=-25;i<=26;i+=10)line([[s*11,i],[s*36,i-8]],dim,1.5);}line([[0,-31],[0,42]],gold,2.7);break;
  case 'moon':
   gl(0,0,62,.20);ctx.beginPath();ctx.arc(0,0,39,.2,TAU-.35);ctx.arc(-15,-6,32,1.05,5.08,true);ctx.closePath();ctx.fillStyle=gold;ctx.fill();
   for(const [a,b] of [[31,-31],[41,-8],[25,24],[-40,27]])shape(polygon(4,5).map(([m,n])=>[a+m,b+n]),ink);break;
  case 'crypt':
   for(const s of [-1,1])for(let n=0;n<3;n++){const x=s*(23+n*9),y=(n-1)*25;shape([[x-8,y-10],[x+8,y-10],[x+8,y+7],[x,y+12],[x-8,y+7]],under);line([[x-5,y+4],[x-5,y-7],[x+5,y-7],[x+5,y+4]],ink,1.8);}
   shape(polygon(4,25,Math.PI/4),gold);shape(polygon(4,16,Math.PI/4),under);gl(0,0,23,.32);break;
  case 'judgment':
   line([[-44,-17],[0,-24],[44,-17]],gold,3);line([[0,-35],[0,30],[-19,38],[19,38]],ink,2.6);
   for(const s of [-1,1]){line([[s*34,-18],[s*21,11],[s*47,11],[s*34,-18]],ink,1.8);shape([[s*21,11],[s*47,11],[s*41,20],[s*27,20]],gold);}break;
  case 'heart':
   gl(0,0,71,.34);for(let i=0;i<6;i++){ctx.save();ctx.rotate(i*TAU/6);shape([[0,-4],[27,-10],[49,0],[22,7]],i%2?dim:gold);ctx.restore();}
   shape([[0,-36],[25,-6],[13,26],[0,39],[-13,26],[-25,-6]],ink);
   shape([[0,-36],[8,-7],[0,39],[-10,9]],gold);line([[0,-33],[-18,-5],[0,30]],color(t.light,.84),2);break;
  case 'cistern':
   ellipse(ctx,0,0,47,38,under);ring(ctx,0,0,46,37,ink,3);
   for(let i=0;i<4;i++){const y=(i-1.5)*12;line([[-32,y],[ -15,y+3],[0,y],[15,y-3],[32,y]],gold,2.3);}
   for(const s of [-1,1])shape([[s*37,-7],[s*51,-10],[s*51,10],[s*37,7]],dim);gl(0,0,39,.24);break;
  case 'venom':
   line([[-29,36],[-11,34],[12,18],[17,0],[-13,-11],[-17,-24],[5,-34],[24,-25]],under,15);
   line([[-29,36],[-11,34],[12,18],[17,0],[-13,-11],[-17,-24],[5,-34],[24,-25]],gold,4.7);
   shape([[17,-34],[38,-27],[23,-16]],ink);for(let i=0;i<5;i++)ellipse(ctx,-35+i*16,25,3,2,dim);break;
  case 'mirror':
   for(const [m,n,a] of [[-26,-8,-.4],[2,4,.2],[27,-13,.5]]){ctx.save();ctx.translate(m,n);ctx.rotate(a);
    shape([[-11,-26],[12,-24],[14,20],[0,28],[-11,18]],under);
    shape([[-9,-22],[9,-19],[10,15],[0,24],[-9,15]],dim);
    line([[-7,-6],[2,-10],[0,2],[8,8]],gold,1.8);ctx.restore();}
   gl(8,3,44,.18);break;
  case 'aqueduct':
   for(const s of [-1,1])for(let i=-2;i<=2;i++){const tx=i*19;shape([[tx-8,s*26-5],[tx+7,s*26-5],[tx+8,s*26+5],[tx-7,s*26+5]],ink);}
   for(let i=-2;i<=2;i++){const x=i*18;line([[x-7,17],[x-7,-3],[x,-12],[x+7,-3],[x+7,17]],dim,2.9);}
   line([[-44,12],[-15,8],[10,10],[42,8]],gold,2.4);break;
  case 'orrery':
   gl(0,0,65,.18);for(const r of [14,29,43])coin(r,r===29?gold:dim,2);
   for(let i=0;i<12;i++){const a=i*TAU/12;ctx.save();ctx.rotate(a);line([[39,0],[52,0]],i%3?ink:gold,i%3?1.5:3);ctx.restore();}
   ellipse(ctx,0,0,12,12,under);ellipse(ctx,29,0,5,5,gold);ellipse(ctx,-24,36,4,4,ink);break;
 }
 ctx.restore();
}
function decorateRoom(ctx,r,t,index,last){
 const x=r.x+r.width/2,y=r.y+r.height/2,rx=r.width*.5-20,ry=r.height*.5-20;
 const a=index===0?.12:last?.30:.20;
 circleLight(ctx,x,y,Math.min(rx*1.38,ry*1.7),t.aura,a);
 const tint=index===0?color(t.trim,.32):color(t.light,last?.38:.23);
 if(['roots','web','frost','mine','venom','heart'].includes(t.motif)){
  const q=(t.motif==='roots'||t.motif==='venom')?4:8;
  const p=polygon(q,1,Math.PI/8).map(([u,v])=>[x+rx*.77*u,y+ry*.75*v]);
  stroke(ctx,[...p,p[0]],color(t.light,.15),1);
 }else{
  const fr=[[x-rx*.82,y-ry*.77],[x+rx*.82,y-ry*.77],[x+rx*.82,y+ry*.77],[x-rx*.82,y+ry*.77]];
  stroke(ctx,[...fr,fr[0]],tint,last?3:2);
 }
 const sigma=last?1.32:index===0?.91:1.04;
 motif(ctx,t,x,y,Math.min(rx,ry)*sigma,index);
 // Different edge dressing by material: frost/obsidian crystals, bone candles,
 // rooted ruins, and low-stakes old storage. These are all flat render details.
 for(const [k,[sx,sy]] of [[-1,-1],[1,-1],[-1,1],[1,1]].entries()){
  const u=x+sx*rx*.84,v=y+sy*ry*.81,n=hash(index,k,19),bright=k%2===0;
  if(bright)circleLight(ctx,u,v,42+n*15,t.aura,last?.29:.20);
  if(['ice','rail','slate','geode','obsidian'].includes(t.material)){
   for(let j=0;j<3;j++){const h=11+j*5,m=u+j*7*sx,nn=v+j*2;
    fill(ctx,[[m-6,nn+7],[m-5,nn-1],[m+sx*2,nn-h],[m+7,nn+2],[m+3,nn+9]],color(t.wall,.89));
    fill(ctx,[[m+sx*2,nn-h],[m+7,nn+2],[m+3,nn+9]],color(t.aura,.46+j*.08));}
  }else if(['loam','wood','sand'].includes(t.material)){
   for(let j=0;j<4;j++){const f=u+j*4*sx,g=v-j*5;
    stroke(ctx,[[u-sx*11,v+7],[u,v],[f+sx*7,g-5],[f+sx*18,g-11]],color(t.trim,.79),2.3);
    ellipse(ctx,f+sx*10,g-7,3,2.6,color(t.aura,.47));}
  }else{
   ellipse(ctx,u,v+3,12,8,color('#101019',.74));fill(ctx,[[u-8,v+3],[u-7,v-9],[u+7,v-9],[u+8,v+3]],color(t.trim,.80));
   ellipse(ctx,u,v-10,7,5,color(t.aura,bright?.65:.28));
   if(bright)ellipse(ctx,u,v-12,3,2.4,color(t.light,.93));
  }
 }
}
// Paint elevated scenery in projected coordinates rather than stretching a
// flat icon along the floor. Anchors are outside the union on the back wall.
function backdrop(ctx,t,x,y,side,heroRoom){
 const size=heroRoom?1.13:.88,d=size*Math.SQRT1_2;
 ctx.save();ctx.transform(d*side,-d*side,2*d,2*d,x,y);
 const dark=color('#100e17',.90),edge=color(t.light,.73),base=t.wall,mid=t.trim,bright=color(t.aura,.74);
 const line=(p,c=edge,w=1.6)=>stroke(ctx,p,c,w);
 const shape=(p,c=base)=>fill(ctx,p,c);
 const pane=(x,y,w,h)=>{shape([[x,y],[x+w,y-4],[x+w,y+h-4],[x,y+h]],base);line([[x,y+h],[x,y],[x+w,y-4]],edge,1.4);};
 const jewel=(x,y,h)=>{
  shape([[x-8,y+1],[x-10,y-h*.51],[x+2,y-h],[x+11,y-h*.48],[x+6,y+3]],base);
  shape([[x+2,y-h],[x+11,y-h*.48],[x+6,y+3],[x-1,y-h*.34]],bright);
  line([[x-10,y-h*.51],[x+2,y-h],[x-1,y-h*.34]],edge,1.7);
 };
 ellipse(ctx,0,1,25,9,color('#100d15',.68));
 switch(t.motif){
  case 'roots':
   line([[-22,5],[-10,1],[0,-9],[-8,-29],[1,-56]],dark,16);
   line([[-22,5],[-10,1],[0,-9],[-8,-29],[1,-56]],mid,9);
   line([[-8,-29],[-20,-34],[-31,-29]],mid,5);line([[0,-9],[14,-13],[24,-28]],mid,4);
   for(const [u,v] of [[-19,-29],[13,-16],[0,-42],[-12,-2],[20,-25]]){ellipse(ctx,u,v,5,3,bright);ellipse(ctx,u+3,v-3,3,2,edge);}
   break;
  case 'web':
   line([[-30,-33],[-5,1],[26,-20]],dimInk(t),2.6);
   for(let i=0;i<5;i++){const u=(i+1)/6;line([[-30,-33],[-30+56*u,-20+51*u*(1-u)]],edge,.9);line([[-30+31*u,-33+34*u],[-30+56*u,-33+13*u]],dimInk(t),1);}
   break;
  case 'oak': case 'crypt':
   pane(-15,-27,30,30);shape([[-15,-26],[-8,-38],[15,-37],[15,-13],[8,-6],[-15,-8]],mid);
   line([[-10,-25],[-7,-32],[10,-32],[13,-20]],edge);
   if(t.motif==='oak')line([[0,-14],[0,-29],[-6,-22],[0,-20],[7,-26]],bright,1.4);
   else for(const i of [-8,8]){rect(ctx,i-1,-31,2,8,edge);ellipse(ctx,i,-33,2,4,bright);}
   break;
  case 'frost': case 'heart':
   for(const [u,v,h] of [[-13,1,39],[3,-1,56],[17,2,27]])jewel(u,v,h);
   break;
  case 'mine':
   jewel(-16,-1,32);jewel(21,-2,41);
   shape([[-15,-22],[17,-22],[13,-7],[-10,-7]],mid);line([[-15,-22],[17,-22],[13,-7]],edge,2);
   for(const i of [-9,11]){ellipse(ctx,i,-5,4,5,dark);ring(ctx,i,-5,3,3,edge,1.3);}
   break;
  case 'fortress': case 'watch':
   pane(-19,-46,38,47);shape([[-20,-48],[-20,-54],[-9,-54],[-9,-48],[-1,-48],[-1,-54],[8,-54],[8,-48],[19,-48],[19,-39],[-20,-36]],mid);
   if(t.motif==='fortress'){shape([[-10,-38],[11,-40],[11,-13],[0,-7],[-10,-12]],bright);line([[-2,-33],[-2,-18],[4,-23]],dark,1.8);}
   else{ellipse(ctx,0,-29,11,7,dark);ellipse(ctx,0,-35,7,10,bright);ellipse(ctx,0,-31,4,5,edge);}
   break;
  case 'archive':
   pane(-23,-46,46,48);
   for(let k=0;k<3;k++){
    const v=-38+k*13;rect(ctx,-19,v,38,10,dark);
    for(let i=0;i<8;i++){const n=hash(i,k,83);rect(ctx,-17+i*4.5,v+n*3,2+n,8-n*2,i%3===0?bright:color(t.light,.36+n*.33));}
    line([[-21,v+9],[21,v+9]],edge,1.4);
   }break;
  case 'moon': case 'judgment': {
   pane(-16,-44,32,46);shape([[-13,-42],[0,-51],[13,-42],[13,-6],[-13,-6]],mid);
   if(t.motif==='moon'){ellipse(ctx,1,-29,10,11,bright);ellipse(ctx,5,-32,7,8,mid);ellipse(ctx,-8,-39,1.5,2,edge);}
   else{line([[-10,-29],[0,-33],[10,-29]],bright,2);line([[0,-37],[0,-16],[-6,-13],[6,-13]],edge);}
   break;
  }
  case 'cistern':
   ellipse(ctx,0,-4,23,9,mid);rect(ctx,-23,-13,46,10,mid);ellipse(ctx,0,-14,23,10,edge);
   ellipse(ctx,0,-15,19,7,base);ellipse(ctx,2,-15,16,5,bright);
   for(const u of [-12,0,11])line([[u-5,-14],[u+2,-16]],edge,1.2);
   break;
  case 'venom':
   for(let j=0;j<5;j++){const u=-16+j*8,v=j%2*4;line([[u-7,1],[u-5,-9-v],[u,-16-v],[u+7,-17-v]],edge,2.4);}
   shape([[10,0],[16,-6],[24,-4],[28,2],[24,4]],bright);line([[-24,4],[25,-1]],dimInk(t),1.2);
   break;
  case 'mirror':
   for(const [u,h] of [[-17,31],[0,53],[17,40]]){
    shape([[u-7,0],[u-8,8-h],[u, -h],[u+7,7-h],[u+6,3]],mid);
    shape([[u-5,-1],[u-6,9-h],[u,3-h],[u+5,9-h],[u+4,0]],edge);
    line([[u+3,10-h],[u-4,17-h],[u-1,24-h],[u-4,30-h]],bright,2);
   }break;
  case 'aqueduct':
   for(const i of [-1,1]){pane(i*16-7,-28,14,30);for(const y of [-20,-11,-2])line([[i*16-7,y],[i*16+6,y-2]],dimInk(t),1.1);}
   for(let n=0;n<9;n++){const q=Math.PI+n*Math.PI/8,u=20*Math.cos(q),v=-23+15*Math.sin(q);shape([[u-4,v-4],[u+4,v-5],[u+4,v+4],[u-4,v+4]],mid);ellipse(ctx,u,v-2,3,2,edge);}
   line([[0,-35],[3,-23],[-1,-10],[3,-2]],bright,3);break;
  case 'orrery':
   pane(-5,-28,10,31);ring(ctx,0,-34,18,17,edge,2.5);
   for(let i=0;i<8;i++){const a=i*TAU/8,ux=Math.cos(a),uy=Math.sin(a);line([[ux*12,-34+uy*12],[ux*20,-34+uy*20]],bright,1.8);}
   ellipse(ctx,0,-34,8,8,dark);ring(ctx,0,-34,6,6,bright,1.6);ellipse(ctx,15,-42,3,3,bright);break;
 }
 ctx.restore();
}
const dimInk=t=>color(t.light,.36);
const backdropsCache=new WeakMap();
function dungeonBackdrops(content){
 if(backdropsCache.has(content))return backdropsCache.get(content);
 const {rooms,rects}=plan(content),result=[];
 for(const [i,r] of rooms.entries()){
  const anchors=[[r.x+r.width*.21,r.y-7,1],[r.x-7,r.y+r.height*.22,-1]];
  for(const [k,[x,y,side]] of anchors.entries()){
   if(k===1&&i===0)continue;
   const samples=side===1?[[-30,-6],[0,0],[30,-6],[-25,-25]]:[[-6,-30],[0,0],[-6,30],[-25,-25]];
   if(samples.some(([u,v])=>rects.some(a=>fits(a,x+u,y+v))))continue;
   result.push({x,y,side,heroRoom:i===rooms.length-1});
  }
 }
 backdropsCache.set(content,result);
 return result;
}
export function dungeonWaterBasins(content){
 const theme=dungeonInteriorStyle(content);
 if(theme?.motif!=='cistern')return [];
 return dungeonBackdrops(content).map(a=>({...a,color:parseInt(theme.aura.slice(1),16)}));
}
function paintBackdrops(ctx,content,chunk,t){
 for(const {x,y,side,heroRoom} of dungeonBackdrops(content)){
  if(hits(chunk,x,y,0,0,116))backdrop(ctx,t,x,y,side,heroRoom);
 }
}
export function paintDungeonInterior(ctx,content,chunk){
 if(content.arenaFloor){paintArenaInterior(ctx,content.arenaFloor,chunk,DUNGEON_VOID);return true;}
 const t=dungeonInteriorStyle(content);if(!t)return false;
 const {edges,rooms,rects}=plan(content),envelope=edges
  .filter(e=>hits(chunk,e[0],e[1],e[2]-e[0],e[3]-e[1],80));
 ctx.save();ctx.translate(-chunk.x,-chunk.y);
 rect(ctx,chunk.x,chunk.y,chunk.width,chunk.height,DUNGEON_VOID);
 // Edge lights pull the eye to the playable area without hiding room exits.
 for(const [x,y,u,v] of envelope){
  const a=u-x+v-y,n=Math.ceil(a/81);
  for(let i=0;i<=n;i++){const f=n?i/n:0;circleLight(ctx,x+(u-x)*f,y+(v-y)*f,80,t.wall,.24);}
 }
 for(const e of envelope)masonryEdge(ctx,e,t);
 ctx.save();ctx.beginPath();
 for(const r of rects)if(hits(chunk,r.x,r.y,r.width,r.height))ctx.rect(r.x,r.y,r.width,r.height);
 ctx.clip();material(ctx,chunk,t);
 for(const [i,r] of rooms.entries())if(hits(chunk,r.x,r.y,r.width,r.height,35))decorateRoom(ctx,r,t,i,i===rooms.length-1);
 for(const e of envelope)wearEdge(ctx,e,t);
 ctx.restore();paintBackdrops(ctx,content,chunk,t);ctx.restore();return true;
}
export function bakeDungeonInterior(scene,content,chunk,key){
 const t=scene.textures.createCanvas(key,chunk.width,chunk.height);
 if(!t)return false;
 if(!paintDungeonInterior(t.context,content,chunk)){scene.textures.remove(key);return false;}
 t.refresh();return true;
}
