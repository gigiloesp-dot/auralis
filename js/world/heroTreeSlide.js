import {segmentDistanceSquared} from '../combat/geometry.js';

const TREES = new Set(['oak','pine','cypress','palm','charredTree','snowPine']);
const STEP = 4;
const PLAYER_RADIUS = 12;

// Only activate the new motion near a trunk. The obstacle list is the same
// streamed list used by regular collision, not a second map of decorations.
export function moveHeroWithTreeSlide(hero,dx,dy,isWalkable,obstacles=[],radius=PLAYER_RADIUS){
 const distance=Math.hypot(dx,dy);
 if(!distance||!Number.isFinite(distance))return;
 const trees=obstacles.filter(o=>{
  if(!TREES.has(o.kind)||o.polygons||!(o.r>0))return false;
  const reach=distance+o.r+radius;
  return Math.abs(hero.x-o.x)<=reach&&Math.abs(hero.y-o.y)<=reach;
 });
 if(!trees.length){
  if(isWalkable(hero.x+dx,hero.y,radius))hero.x+=dx;
  if(isWalkable(hero.x,hero.y+dy,radius))hero.y+=dy;
  return;
 }

 const steps=Math.ceil(distance/STEP),sx=dx/steps,sy=dy/steps,step=distance/steps;
 const trunkInPath=(from,to)=>trees.find(o=>segmentDistanceSquared(from,to,o)<(o.r+radius)**2-1e-8);
 const tryStep=(mx,my)=>{
  if(Math.abs(mx)+Math.abs(my)<1e-7)return false;
  const to={x:hero.x+mx,y:hero.y+my};
  if(trunkInPath(hero,to)
    ||!isWalkable(hero.x+mx/2,hero.y+my/2,radius)
    ||!isWalkable(to.x,to.y,radius))return false;
  hero.x=to.x;hero.y=to.y;return true;
 };

 for(let n=0;n<steps;n++){
  const trunk=trunkInPath(hero,{x:hero.x+sx,y:hero.y+sy});
  if(!trunk&&tryStep(sx,sy))continue;
  if(trunk){
   const nx=hero.x-trunk.x,ny=hero.y-trunk.y,d=Math.hypot(nx,ny);
   if(d){
    const tx=-ny/d,ty=nx/d,along=sx*tx+sy*ty;
    // At a head-on hit the projection is zero. Pick one side consistently;
    // once off-center the stick's tangential component keeps that same side.
    const delta=step*.6;
    const symmetric=Math.abs(along)<1e-5;
    const slide=(along< -1e-5?-1:1)*Math.max(Math.abs(along),delta);
    if(tryStep(tx*slide,ty*slide)||tryStep(tx*slide*.5,ty*slide*.5))continue;
    if(symmetric&&tryStep(-tx*delta,-ty*delta))continue;
   }
  }
  // The slide cannot cut through a second trunk, a foundation or a river.
  // If that tangent is walled off, try the old axis directions instead.
  const xMoved=tryStep(sx,0),yMoved=tryStep(0,sy);
  if(!xMoved&&!yMoved)break;
 }
}
