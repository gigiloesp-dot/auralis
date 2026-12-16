import {lineClear} from '../combat/geometry.js';

const STEP=4;
const PLAYER_RADIUS=12;

function surfaceNormal(point,obstacle){
 if(!obstacle.polygons)return {x:point.x-obstacle.x,y:point.y-obstacle.y};
 let best=null,nearest=Infinity;
 for(const vertices of obstacle.polygons)for(let i=0;i<vertices.length;i++){
  const a=vertices[i],b=vertices[(i+1)%vertices.length],dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy;
  const t=len?Math.max(0,Math.min(1,((point.x-a.x)*dx+(point.y-a.y)*dy)/len)):0;
  const x=point.x-a.x-dx*t,y=point.y-a.y-dy*t,d=x*x+y*y;
  if(d<nearest){nearest=d;best={x,y};}
 }
 return best||{x:0,y:0};
}

// Slide only along real obstacles; keep the existing axis fallback on terrain
// boundaries (river banks, bridge entries and floor edges are not props).
export function moveHeroWithObstacleSlide(hero,dx,dy,isWalkable,obstacles=[],radius=PLAYER_RADIUS){
 const distance=Math.hypot(dx,dy);
 if(!distance||!Number.isFinite(distance))return;
 const reach=distance+radius,nearby=obstacles.filter(o=>{
  if(o.polygons)return hero.x>=o.minX-reach&&hero.x<=o.maxX+reach&&hero.y>=o.minY-reach&&hero.y<=o.maxY+reach;
  return o.r>0&&Math.abs(hero.x-o.x)<=reach+o.r&&Math.abs(hero.y-o.y)<=reach+o.r;
 });
 if(!nearby.length){
  // Keep the original open-ground axes, but sample long input before crossing
  // a narrow blocked terrain edge.
  const steps=Math.ceil(distance/STEP);
  for(let n=0;n<steps;n++){
   const mx=dx/steps,my=dy/steps;
   if(isWalkable(hero.x+mx,hero.y,radius))hero.x+=mx;
   if(isWalkable(hero.x,hero.y+my,radius))hero.y+=my;
  }
  return;
 }

 const steps=Math.ceil(distance/STEP),sx=dx/steps,sy=dy/steps,step=distance/steps;
 const blockerInPath=(from,to)=>nearby.find(o=>!lineClear(from,to,[o],radius));
 const tryStep=(mx,my)=>{
  if(Math.abs(mx)+Math.abs(my)<1e-7)return false;
  const to={x:hero.x+mx,y:hero.y+my};
  if(blockerInPath(hero,to)
    ||!isWalkable(hero.x+mx/2,hero.y+my/2,radius)
    ||!isWalkable(to.x,to.y,radius))return false;
  hero.x=to.x;hero.y=to.y;return true;
 };

 for(let n=0;n<steps;n++){
  const blocker=blockerInPath(hero,{x:hero.x+sx,y:hero.y+sy});
  if(!blocker&&tryStep(sx,sy))continue;
  if(blocker){
   const {x:nx,y:ny}=surfaceNormal(hero,blocker),d=Math.hypot(nx,ny);
   if(d){
    const tx=-ny/d,ty=nx/d,along=sx*tx+sy*ty;
    // At head-on contact choose one side consistently. Keep that tangent
    // around rounded corners; a second solid cannot be crossed en route.
    const delta=step*.6,symmetric=Math.abs(along)<1e-5;
    const slide=(along< -1e-5?-1:1)*Math.max(Math.abs(along),delta);
    if(tryStep(tx*slide,ty*slide)||tryStep(tx*slide*.5,ty*slide*.5))continue;
    if(symmetric&&tryStep(-tx*delta,-ty*delta))continue;
   }
  }
  const xMoved=tryStep(sx,0),yMoved=tryStep(0,sy);
  if(!xMoved&&!yMoved)break;
 }
}

// Compatibility with existing test and diagnostic callers.
export const moveHeroWithTreeSlide=moveHeroWithObstacleSlide;
