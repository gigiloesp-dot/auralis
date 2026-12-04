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
 const len=dist(r.from,r.to),steps=Math.ceil(len/(GRID/2)),seen=new Set();
 for(let i=0;i<=steps;i++){
  const p=lerp(r.from,r.to,i/steps),x=cell(p.x),y=cell(p.y);
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   const k=key(x+dx,y+dy);if(seen.has(k))continue;seen.add(k);
   if(!grid.has(k))grid.set(k,[]);grid.get(k).push(r);
  }
 }
}
const pointAtDistance=(p,v,d)=>add(p,mul(v,d));

function fillet(end,main,anchor){
 const p=end.p,r=end.r,d=unit(p,end.other),u=unit(main.from,main.to),left={x:-u.y,y:u.x};
 const out=dot(d,left)<0?mul(left,-1):left,bearing=dot(d,out);
 if(bearing<.30)return [];
 const offset={x:-d.y,y:d.x},trail=roadDisplayWidth(r)/2,through=roadDisplayWidth(main)/2;
 const mouth=pointAtDistance(anchor,out,through-2.6),round=Math.max(16,Math.min(39,trail*.88));
 return [-1,1].flatMap(side=>{
  const along=mul(u,side),flank=dot(offset,along)<0?mul(offset,-1):offset;
  const foot=pointAtDistance(p,flank,trail-2.6),s=dot(sub(mouth,foot),out)/bearing;
  // Close-by caps at a dead end, acute parallel lanes and distant joins are
  // not extended. For a real join keep added paint close to both corridors.
  if(s<0||s>dist(p,end.other)+36)return [];
  const corner=pointAtDistance(foot,d,s),a=pointAtDistance(corner,along,round),
   b=pointAtDistance(corner,d,Math.min(round,Math.max(12,dist(p,end.other)-s)));
  return [{corner,a,b}];
 });
}

export function buildRoadRoundPlan(roads){
 const nodes=new Map(),parts=new Map(),grid=new Map();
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
  if(list.length===2){
   const [a,b]=list,ua=unit(a.p,a.other),ub=unit(b.p,b.other);
   if(!!isTrail(a.r)===!!isTrail(b.r)&&Math.abs(cross(ua,ub))>.14){
    const p=a.p,reach=Math.min(64,roadDisplayWidth(a.r)*.67,roadDisplayWidth(b.r)*.67,.35*dist(p,a.other),.35*dist(p,b.other));
    if(reach>=3){
     const x=pointAtDistance(p,ua,reach),y=pointAtDistance(p,ub,reach);
     parts.get(a.r).cuts[a.at]=x;parts.get(b.r).cuts[b.at]=y;
     const n=Math.max(3,Math.ceil(reach/4)),values=[];
     for(let i=0;i<=n;i++){const t=i/n;values.push(lerp(lerp(x,p,t),lerp(p,y,t),t));}
     const curves=values.slice(1).map((to,i)=>({...a.r,from:values[i],to,width:a.r.width+(b.r.width-a.r.width)*(i+.5)/n}));
     parts.get(a.r).curves.push(...curves);parts.get(b.r).curves.push(...curves);
    }
   }
  }
  for(const endpoint of list){
   if(!isTrail(endpoint.r))continue;
   const near=grid.get(key(cell(endpoint.p.x),cell(endpoint.p.y)))||[];
   let match=null,best=15;
   for(const r of near){
    const line=sub(r.to,r.from),t=clamp(dot(sub(endpoint.p,r.from),line)/dot(line,line)),anchor=lerp(r.from,r.to,t),distance=dist(endpoint.p,anchor);
    const bearing=Math.abs(cross(unit(endpoint.p,endpoint.other),unit(r.from,r.to)));
    if(distance<best&&bearing>.30){
     const shape=fillet(endpoint,r,anchor);
     if(shape.length){match=shape;best=distance;}
    }
   }
   if(match)parts.get(endpoint.r).fillets.push(...match);
  }
 }
 return parts;
}
const plans=new WeakMap();
export function paintedRoadPlan(allRoads,chunkRoads){
 let plan=plans.get(allRoads);if(!plan){plan=buildRoadRoundPlan(allRoads);plans.set(allRoads,plan);}
 if(chunkRoads.length&&!plan.has(chunkRoads[0]))plan=buildRoadRoundPlan(chunkRoads);
 const seen=new Set(),out=[];
 for(const r of chunkRoads){
  const entry=plan.get(r);
  if(!entry){out.push({road:r,fillets:[]});continue;}
  const {cuts,curves,fillets}=entry;
  out.push({road:cuts.from||cuts.to?{...r,...cuts}:r,fillets});
  for(const c of curves)if(!seen.has(c)){seen.add(c);out.push({road:c,fillets:[]});}
 }
 return out;
}

// Close the curve back through the corner inside the two joined surfaces.
// Keep a positive winding so a Path2D union never punches out a road cap.
export function appendRoadFillet(path,shape,chunk,extra=0){
 const {a,b,corner}=shape;
 const s=1+extra/Math.max(12,dist(a,corner));
 const middle=lerp(a,b,.5),control=add(corner,mul(sub(corner,middle),extra/110));
 let first=pointAtDistance(corner,sub(a,corner),s),last=pointAtDistance(corner,sub(b,corner),s);
 if(cross(sub(last,first),sub(control,first))<0)[first,last]=[last,first];
 path.moveTo(first.x-chunk.x,first.y-chunk.y);
 path.quadraticCurveTo(control.x-chunk.x,control.y-chunk.y,last.x-chunk.x,last.y-chunk.y);
 path.lineTo(corner.x-chunk.x,corner.y-chunk.y);path.closePath();
}
