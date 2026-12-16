// Loading a save or arriving through a portal can place the hero inside a
// recently resized foundation. Relocate only XY, keeping the loaded save.
export function recoverPosition(point,walkable,fallback){
 if(walkable(point.x,point.y))return {x:point.x,y:point.y};
 const search=(start,limit)=>{
  for(let distance=12;distance<=limit;distance+=12)for(let direction=0;direction<24;direction++){
   const angle=direction*Math.PI/12,x=start.x+Math.cos(angle)*distance,y=start.y+Math.sin(angle)*distance;
   if(walkable(x,y))return {x,y};
  }
  return null;
 };
 return search(point,420)||(walkable(fallback.x,fallback.y)?fallback:search(fallback,120))||fallback;
}
