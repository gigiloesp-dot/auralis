// World-space circle and convex foundation collision, shared by targeting, projectiles and movement.
export function segmentDistanceSquared(a,b,p){
 const dx=b.x-a.x,dy=b.y-a.y,length=dx*dx+dy*dy;
 const t=length?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/length)):0;
 return (a.x+dx*t-p.x)**2+(a.y+dy*t-p.y)**2;
}
const cross=(a,b,p)=>(b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x);
function insidePolygon(p,vertices){
 let sign=0;
 for(let i=0;i<vertices.length;i++){
  const side=Math.sign(cross(vertices[i],vertices[(i+1)%vertices.length],p));
  if(!side)continue;if(sign&&sign!==side)return false;sign=side;
 }
 return true;
}
export function blocksPoint(obstacle,x,y,radius=0){
 if(!obstacle.polygons)return (x-obstacle.x)**2+(y-obstacle.y)**2<((obstacle.r||0)+radius)**2;
 if(x<obstacle.minX-radius||x>obstacle.maxX+radius||y<obstacle.minY-radius||y>obstacle.maxY+radius)return false;
 const p={x,y};
 return obstacle.polygons.some(vertices=>insidePolygon(p,vertices)||radius>0&&vertices.some((a,i)=>segmentDistanceSquared(a,vertices[(i+1)%vertices.length],p)<radius**2));
}
function blocksLine(o,a,b,radius){
 if(!o.polygons)return segmentDistanceSquared(a,b,o)<((o.r||0)+radius)**2;
 if(Math.max(a.x,b.x)<o.minX-radius||Math.min(a.x,b.x)>o.maxX+radius||Math.max(a.y,b.y)<o.minY-radius||Math.min(a.y,b.y)>o.maxY+radius)return false;
 if(blocksPoint(o,a.x,a.y,radius)||blocksPoint(o,b.x,b.y,radius))return true;
 return o.polygons.some(vertices=>vertices.some((p,i)=>{
  const q=vertices[(i+1)%vertices.length];
  if(Math.max(a.x,b.x)>=Math.min(p.x,q.x)&&Math.min(a.x,b.x)<=Math.max(p.x,q.x)&&Math.max(a.y,b.y)>=Math.min(p.y,q.y)&&Math.min(a.y,b.y)<=Math.max(p.y,q.y)&&cross(a,b,p)*cross(a,b,q)<=0&&cross(p,q,a)*cross(p,q,b)<=0)return true;
  return radius>0&&Math.min(segmentDistanceSquared(a,b,p),segmentDistanceSquared(p,q,a),segmentDistanceSquared(p,q,b))<radius**2;
 }));
}
export function lineClear(a,b,obstacles=[],radius=0){return !obstacles.some(o=>blocksLine(o,a,b,radius));}
export function walkable(point,obstacles=[],radius=12){return !obstacles.some(o=>blocksPoint(o,point.x,point.y,radius));}
export function moveWithCollision(entity,tx,ty,distance,obstacles=[],radius=12,allowed=()=>true){
 const dx=tx-entity.x,dy=ty-entity.y,length=Math.hypot(dx,dy);if(!length)return;
 const steps=Math.ceil(Math.min(length,distance)/4),step=Math.min(length,distance)/Math.max(1,steps);
 for(let i=0;i<steps;i++){
  const x=entity.x+dx/length*step,y=entity.y+dy/length*step;
  if(allowed(x,y)&&walkable({x,y},obstacles,radius)){entity.x=x;entity.y=y;}
  else{if(allowed(x,entity.y)&&walkable({x,y:entity.y},obstacles,radius))entity.x=x;if(allowed(entity.x,y)&&walkable({x:entity.x,y},obstacles,radius))entity.y=y;}
 }
}

// Stop a dash at the first contact, applying the same foundations as walking.
export function clearDashPosition(hero,target,obstacles=[],clearance=12){
 const dx=target.x-hero.x,dy=target.y-hero.y,d=Math.hypot(dx,dy),length=Math.max(0,d-55);
 let result={x:hero.x,y:hero.y};if(!d)return result;
 for(let step=4;step<=length+4;step+=4){
  const t=Math.min(step,length),x=hero.x+dx/d*t,y=hero.y+dy/d*t;
  if(obstacles.some(o=>blocksPoint(o,x,y,clearance)))break;
  result={x,y};
 }
 return result;
}
