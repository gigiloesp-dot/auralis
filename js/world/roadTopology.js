// Authoring/audit geometry only; this is not the player's navigation AI.
export function segmentPointDistance(p,a,b){const dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);}
export function projectOnSegment(p,a,b){const dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));return{x:a.x+t*dx,y:a.y+t*dy};}
export function segmentsMeet(a,b,tolerance=.01){
 const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x),d1=cross(a.from,a.to,b.from),d2=cross(a.from,a.to,b.to),d3=cross(b.from,b.to,a.from),d4=cross(b.from,b.to,a.to);
 if(d1*d2<0&&d3*d4<0)return true;
 return Math.min(segmentPointDistance(a.from,b.from,b.to),segmentPointDistance(a.to,b.from,b.to),segmentPointDistance(b.from,a.from,a.to),segmentPointDistance(b.to,a.from,a.to))<=tolerance;
}
export function roadComponents(segments,tolerance=.01){
 const parent=segments.map((_,i)=>i),root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
 for(let i=0;i<segments.length;i++)for(let j=0;j<i;j++){const a=segments[i],b=segments[j];if(Math.max(a.from.x,a.to.x)+tolerance<Math.min(b.from.x,b.to.x)||Math.max(b.from.x,b.to.x)+tolerance<Math.min(a.from.x,a.to.x)||Math.max(a.from.y,a.to.y)+tolerance<Math.min(b.from.y,b.to.y)||Math.max(b.from.y,b.to.y)+tolerance<Math.min(a.from.y,a.to.y))continue;if(segmentsMeet(a,b,tolerance))parent[root(i)]=root(j);}
 const groups=new Map();for(let i=0;i<segments.length;i++){const r=root(i);if(!groups.has(r))groups.set(r,[]);groups.get(r).push(segments[i]);}return [...groups.values()];
}
