// The surveyed routes stay immutable. This plan only changes the ribbon of
// paint around them; it never feeds the navigation or collision systems.
const pointsKey=p=>Math.round(p.x*100)+':'+Math.round(p.y*100);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const dot=(a,b)=>a.x*b.x+a.y*b.y;
const sub=(a,b)=>({x:a.x-b.x,y:a.y-b.y});
const mul=(a,n)=>({x:a.x*n,y:a.y*n});
const add=(a,b)=>({x:a.x+b.x,y:a.y+b.y});
const unit=(a,b)=>mul(sub(b,a),1/dist(a,b));
const cross=(a,b)=>a.x*b.y-a.y*b.x;
const clamp=t=>Math.max(0,Math.min(1,t));
export const isTrail=road=>road.secondary||road.accessTrail;
export const roadDisplayWidth=road=>road.width*(isTrail(road)?1.4:1.2);

const GRID=256,key=(i,j)=>i+':'+j;
const cell=n=>Math.floor(n/GRID);
function addToGrid(grid,r){
 // Sample a long main line rather than filling the area of its entire bbox.
 const len=dist(r.from,r.to),steps=Math.max(1,Math.ceil(len/(GRID/2))),seen=new Set();
 for(let i=0;i<=steps;i++){
  const p=lerp(r.from,r.to,i/steps),x=cell(p.x),y=cell(p.y);
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   const k=key(x+dx,y+dy);if(seen.has(k))continue;seen.add(k);
   if(!grid.has(k))grid.set(k,[]);grid.get(k).push(r);
  }
 }
}
const pointAtDistance=(p,v,d)=>add(p,mul(v,d));

// Fill the inward notch between two real corridors with a tangent curve.
// The segment edges (not an arbitrary round cap) define the tangent points.
const left=v=>({x:-v.y,y:v.x});
function shoulder(a,b){
 const gap=Math.atan2(cross(a.dir,b.dir),dot(a.dir,b.dir));
 if(gap<.15||gap>Math.PI-.17)return null;
 const wa=roadDisplayWidth(a.r)/2,wb=roadDisplayWidth(b.r)/2,w=Math.min(wa,wb);
 const x=pointAtDistance(a.p,left(a.dir),wa-4);
 const y=pointAtDistance(b.p,left(b.dir),4-wb);
 const delta=sub(y,x),det=cross(a.dir,b.dir),ta=cross(delta,b.dir)/det,tb=cross(delta,a.dir)/det;
 // A distant cross on almost-parallel lanes is not a turn-off.
 if(ta< -wa*.45||tb< -wb*.45||ta>a.len||tb>b.len||Math.max(ta,tb)>w*4.8)return null;
 const corner=pointAtDistance(x,a.dir,ta),round=Math.max(20,Math.min(126,w*(gap<1.2?2.45:1.75)));
 const reachA=Math.min(round,a.len-ta),reachB=Math.min(round,b.len-tb);
 if(Math.min(reachA,reachB)<7)return null;
 return {corner,a:pointAtDistance(corner,a.dir,reachA),b:pointAtDistance(corner,b.dir,reachB),
  fill:lerp(a.p,b.p,.5)};
}
const ray=(p,other,r)=>({p,r,dir:unit(p,other),len:dist(p,other)});
function roundNode(rays,parts){
 rays=rays.filter(a=>a.len>8).sort((a,b)=>Math.atan2(a.dir.y,a.dir.x)-Math.atan2(b.dir.y,b.dir.x));
 for(let i=0;i<rays.length;i++){
  const a=rays[i],b=rays[(i+1)%rays.length];if(a.r===b.r)continue;
  const shape=shoulder(a,b);if(!shape)continue;
  // Sand or dirt fills a mixed join, then paving overlays its feathered edge.
  const owner=!!isTrail(a.r)!==!!isTrail(b.r)?(isTrail(a.r)?a.r:b.r):a.r;
  parts.get(owner).fillets.push(shape);
 }
}

// Two surveyed segments can cross without sharing an authored vertex.
function roundCrossing(a,b,parts){
 const u=sub(a.to,a.from),v=sub(b.to,b.from),d=sub(b.from,a.from),den=cross(u,v);
 if(Math.abs(den)<.20*dist(a.from,a.to)*dist(b.from,b.to))return;
 const t=cross(d,v)/den,k=cross(d,u)/den;
 if(t<=0||t>=1||k<=0||k>=1)return;
 const p=lerp(a.from,a.to,t),arms=[ray(p,a.from,a),ray(p,a.to,a),ray(p,b.from,b),ray(p,b.to,b)];
 if(arms.some(q=>q.len<20))return; // handled as an endpoint/turn-off
 roundNode(arms,parts);
}

export function buildRoadRoundPlan(roads){
 const nodes=new Map(),parts=new Map(),grid=new Map(),paintGrid=new Map();
 for(const r of roads){
  parts.set(r,{cuts:{},curves:[],fillets:[]});
  if(dist(r.from,r.to)<.02)continue;
  if(!isTrail(r))addToGrid(grid,r);
  for(const [at,other] of [['from','to'],['to','from']]){
   const p=r[at],k=pointsKey(p);if(!nodes.has(k))nodes.set(k,[]);
   nodes.get(k).push({r,p,at,other:r[other]});
  }
 }
 for(const list of nodes.values()){
  let roundedBend=false;
  if(list.length===2){
   const [a,b]=list,ua=unit(a.p,a.other),ub=unit(b.p,b.other);
   if(!!isTrail(a.r)===!!isTrail(b.r)&&Math.abs(cross(ua,ub))>.14){
    const p=a.p,w=Math.min(roadDisplayWidth(a.r),roadDisplayWidth(b.r)),
     reach=Math.min(105,w*.95,w*.45/Math.max(.15,Math.sqrt((1+dot(ua,ub))/2)),.36*dist(p,a.other),.36*dist(p,b.other));
    if(reach>=3){
     const x=pointAtDistance(p,ua,reach),y=pointAtDistance(p,ub,reach);
     parts.get(a.r).cuts[a.at]=x;parts.get(b.r).cuts[b.at]=y;
     const n=Math.max(3,Math.ceil(reach/4)),values=[];
     for(let i=0;i<=n;i++){const t=i/n;values.push(lerp(lerp(x,p,t),lerp(p,y,t),t));}
     const curves=values.slice(1).map((to,i)=>({...a.r,from:values[i],to,width:a.r.width+(b.r.width-a.r.width)*(i+.5)/n}));
     parts.get(a.r).curves.push(...curves);parts.get(b.r).curves.push(...curves);roundedBend=true;
    }
   }
  }
  const rays=list.map(e=>ray(e.p,e.other,e.r));
  if(!roundedBend&&rays.length>1)roundNode(rays,parts);
  for(const end of list){
   const near=grid.get(key(cell(end.p.x),cell(end.p.y)))||[];
   let match=null,best=15;
   for(const r of near){
    if(list.some(e=>e.r===r))continue;
    const line=sub(r.to,r.from),t=clamp(dot(sub(end.p,r.from),line)/dot(line,line)),anchor=lerp(r.from,r.to,t),distance=dist(end.p,anchor);
    // End-on-end connections are handled above, not as spurious T branches.
    if(distance<best&&dist(anchor,r.from)>20&&dist(anchor,r.to)>20&&Math.abs(cross(unit(end.p,end.other),unit(r.from,r.to)))>.21){
     match={r,anchor};best=distance;
    }
   }
   if(match)roundNode([ray(end.p,end.other,end.r),ray(match.anchor,match.r.from,match.r),ray(match.anchor,match.r.to,match.r)],parts);
  }
 }
 const mainRank=new Map(roads.map((r,i)=>[r,i]));
 for(const a of roads){
  if(dist(a.from,a.to)<40)continue;
  const steps=Math.ceil(dist(a.from,a.to)/(GRID/2)),scan=new Set(),seen=new Set();
  for(let i=0;i<=steps;i++){const p=lerp(a.from,a.to,i/steps);scan.add(key(cell(p.x),cell(p.y)));}
  for(const k of scan)for(const b of grid.get(k)||[]){
   if(a===b||seen.has(b)||a.id&&a.id===b.id||(!isTrail(a)&&mainRank.get(a)>=mainRank.get(b)))continue;
   seen.add(b);roundCrossing(a,b,parts);
  }
 }
 for(const [road,{fillets}] of parts)for(const f of fillets){
  const vertices=[f.a,f.b,f.corner,f.fill];
  for(let y=cell(Math.min(...vertices.map(p=>p.y))-12);y<=cell(Math.max(...vertices.map(p=>p.y))+12);y++)
   for(let x=cell(Math.min(...vertices.map(p=>p.x))-12);x<=cell(Math.max(...vertices.map(p=>p.x))+12);x++){
    const k=key(x,y);if(!paintGrid.has(k))paintGrid.set(k,new Map());
    paintGrid.get(k).set(f,road);
   }
 }
 parts.paintGrid=paintGrid;
 return parts;
}
const plans=new WeakMap();
export function paintedRoadPlan(allRoads,chunkRoads,chunk){
 let plan=plans.get(allRoads);if(!plan){plan=buildRoadRoundPlan(allRoads);plans.set(allRoads,plan);}
 if(chunkRoads.length&&!plan.has(chunkRoads[0]))plan=buildRoadRoundPlan(chunkRoads);
 const seen=new Set(),out=[];
 for(const r of chunkRoads){
  const entry=plan.get(r);
  if(!entry){out.push({road:r,fillets:[]});continue;}
  const {cuts,curves,fillets}=entry;
  out.push({road:cuts.from||cuts.to?{...r,...cuts}:r,fillets:chunk?[]:fillets});
  for(const c of curves)if(!seen.has(c)){seen.add(c);out.push({road:c,fillets:[]});}
 }
 if(chunk){
  const groups=new Map(),shapes=new Set();
  for(let y=cell(chunk.y);y<=cell(chunk.y+chunk.height);y++)for(let x=cell(chunk.x);x<=cell(chunk.x+chunk.width);x++)
   for(const [shape,road] of plan.paintGrid.get(key(x,y))||[]){
    if(shapes.has(shape))continue;shapes.add(shape);
    if(!groups.has(road))groups.set(road,[]);groups.get(road).push(shape);
   }
  for(const [road,fillets] of groups)out.push({road,fillets,filletOnly:true});
 }
 return out;
}

// Close the curve back through the corner inside the two joined surfaces.
// Keep a positive winding so a Path2D union never punches out a road cap.
export function appendRoadFillet(path,shape,chunk,extra=0){
 const {a,b,corner,fill=corner}=shape;
 const s=1+extra/Math.max(12,dist(a,corner));
 const middle=lerp(a,b,.5),control=add(corner,mul(sub(corner,middle),extra/110));
 let first=pointAtDistance(corner,sub(a,corner),s),last=pointAtDistance(corner,sub(b,corner),s);
 if(cross(sub(last,first),sub(fill,first))<0)[first,last]=[last,first];
 path.moveTo(first.x-chunk.x,first.y-chunk.y);
 path.quadraticCurveTo(control.x-chunk.x,control.y-chunk.y,last.x-chunk.x,last.y-chunk.y);
 path.lineTo(fill.x-chunk.x,fill.y-chunk.y);path.closePath();
}
