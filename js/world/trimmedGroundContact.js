import {blocksPoint,lineClear} from '../combat/geometry.js';

const EPS=1e-7;
const polygonArea=p=>Math.abs(p.reduce((a,v,i)=>{const u=p[(i+1)%p.length];return a+v.x*u.y-u.x*v.y;},0))/2;
const side=(a,b,p)=>(b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x);
const same=(a,b)=>a&&b&&Math.hypot(a.x-b.x,a.y-b.y)<EPS;

function split(poly,a,b){
 const yes=[],no=[];
 const push=(list,p)=>{if(!same(list.at(-1),p))list.push(p);};
 for(let i=0;i<poly.length;i++){
  const p=poly[i],q=poly[(i+1)%poly.length],s=side(a,b,p),t=side(a,b,q);
  if(s>=-EPS)push(yes,p);
  if(s<=EPS)push(no,p);
  if(s>EPS&&t< -EPS||s< -EPS&&t>EPS){
   const f=s/(s-t),crossing={x:p.x+(q.x-p.x)*f,y:p.y+(q.y-p.y)*f};
   push(yes,crossing);push(no,crossing);
  }
 }
 for(const v of [yes,no])if(same(v[0],v.at(-1)))v.pop();
 return [yes,no];
}

// Convex polygon difference returned as convex disjoint sections, the format
// already used for two-pier buildings and compound ground traces.
function cut(poly,keepClear){
 const result=[];let inside=poly;
 for(let i=0;i<keepClear.length&&inside.length>=3;i++){
  const [yes,no]=split(inside,keepClear[i],keepClear[(i+1)%keepClear.length]);
  // Until every half-plane passes, these pieces are only provisional.
  // If the mask misses the base, keep its original polygon intact.
  if(yes.length<3)return [poly];
  if(no.length>=3&&polygonArea(no)>4)result.push(no);
  inside=yes;
 }
 return polygonArea(inside)<EPS?[poly]:result;
}
const circle=(p,r)=>{const n=12,outer=(r+.25)/Math.cos(Math.PI/n);return Array.from({length:n},(_,i)=>({x:p.x+outer*Math.cos(i*2*Math.PI/n),y:p.y+outer*Math.sin(i*2*Math.PI/n)}));};

function corridor(a,b,r){
 const length=Math.hypot(b.x-a.x,b.y-a.y);
 if(length<EPS)return [circle(a,r)];
 const x=-(b.y-a.y)/length*(r+.3),y=(b.x-a.x)/length*(r+.3);
 return [[{x:a.x+x,y:a.y+y},{x:a.x-x,y:a.y-y},{x:b.x-x,y:b.y-y},{x:b.x+x,y:b.y+y}],circle(a,r),circle(b,r)];
}
function withPolygons(original,polygons){
 const pts=polygons.flat();
 return {...original,polygons,contactTrimmed:true,minX:Math.min(...pts.map(p=>p.x)),minY:Math.min(...pts.map(p=>p.y)),maxX:Math.max(...pts.map(p=>p.x)),maxY:Math.max(...pts.map(p=>p.y)),r:Math.max(...pts.map(p=>Math.hypot(p.x-original.x,p.y-original.y)))};
}

/** Cut only the traced base's overlap with a pre-existing, previously open
 * approach. Never move the sprite, grow a hitbox outside its art, or turn a
 * nearly erased foundation into a tiny/floating obstacle. */
export function protectGroundContact(full,legacy,{points=[],roads=[],reportPoints=[],roadWidth=false}={}){
 const protectedPoints=points.filter(p=>blocksPoint(full,p.x,p.y,25)&&!blocksPoint(legacy,p.x,p.y,25)).map(p=>[p,25]);
 for(const p of reportPoints)if(blocksPoint(full,p.x,p.y,12))protectedPoints.push([p,12]);
 const protectedLanes=[];
 for(const r of roads){
  const half=roadWidth?Math.max(18,r.width/2):18;
  for(const clearance of half>18?[half,18]:[18]){
   if(!lineClear(r.from,r.to,[full],clearance)&&lineClear(r.from,r.to,[legacy],clearance)){
    protectedLanes.push([r,clearance]);break;
   }
  }
 }
 if(!protectedPoints.length&&!protectedLanes.length)return full;
 let polygons=full.polygons;
 const originalArea=polygons.reduce((n,p)=>n+polygonArea(p),0),minArea=Math.max(50,originalArea*.44);
 const blockers=[...protectedPoints.map(([p,r])=>circle(p,r)),...protectedLanes.flatMap(([p,r])=>corridor(p.from,p.to,r))];
 for(const blocker of blockers){
  polygons=polygons.flatMap(p=>cut(p,blocker));
  if(polygons.length>30||polygons.reduce((n,p)=>n+polygonArea(p),0)<minArea)return legacy;
 }
 const trimmed=withPolygons(full,polygons);
 if(protectedPoints.some(([p,r])=>blocksPoint(trimmed,p.x,p.y,r))||protectedLanes.some(([p,r])=>!lineClear(p.from,p.to,[trimmed],r)))return legacy;
 return trimmed;
}
