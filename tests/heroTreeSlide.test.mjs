import test from 'node:test';
import assert from 'node:assert/strict';
import {blocksPoint,segmentDistanceSquared} from '../js/combat/geometry.js';
import {describeChunk,worldWalkable} from '../js/world/chunkGeometry.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {moveHeroWithTreeSlide} from '../js/world/heroTreeSlide.js';
import {WorldRuntime} from '../js/world/WorldRuntime.js';

const samePoint=(a,b)=>a.x===b.x&&a.y===b.y;
const solid=(objects,x,y,r)=>!objects.some(o=>blocksPoint(o,x,y,r));
function advance(hero,obstacles,steps,{dx=8,dy=0,walk=(x,y,r)=>solid(obstacles,x,y,r)}={}){
 for(let i=0;i<steps;i++){
  const prev={...hero};
  moveHeroWithTreeSlide(hero,dx,dy,walk,obstacles);
  assert.ok(walk(hero.x,hero.y,12),'hero footprint remains walkable');
  assert.ok(Math.hypot(hero.x-prev.x,hero.y-prev.y)<=Math.hypot(dx,dy)+1e-8,'slide never accelerates the hero');
 }
 return hero;
}

test('direct head-on input naturally rounds a trunk, then resumes the stick direction',()=>{
 const tree={x:0,y:0,r:23,kind:'oak'},hero={x:-80,y:0};
 for(let i=0;i<56;i++){
  const prev={...hero};advance(hero,[tree],1,{dx:4});
  assert.ok(segmentDistanceSquared(prev,hero,tree)>=(23+12)**2-1,'cannot cross the trunk');
 }
 assert.ok(hero.x>25&&Math.abs(hero.y)>30,JSON.stringify(hero));
 const before={...hero};advance(hero,[tree],1);
 assert.ok(samePoint(hero,{x:before.x+8,y:before.y}));
});

test('angled stick inputs slide to the indicated side and stay inside their movement budget',()=>{
 const tree={x:0,y:0,r:25,kind:'oak'};
 for(const side of [-1,1]){
  const h={x:-70,y:-side*11};
  advance(h,[tree],16,{dx:8,dy:side*2});
  assert.ok(h.x>0&&h.y*side>30,JSON.stringify(h));
 }
});

test('a tree still cannot push the hero through another solid blocker or a bank',()=>{
 const tree={x:0,y:0,r:23,kind:'oak'},rock={x:-35,y:-32,r:16,kind:'rock'};
 const bank={x:-90,y:26,r:100,kind:'cliff',minX:-90,minY:26,maxX:90,maxY:50,
  polygons:[[{x:-90,y:26},{x:90,y:26},{x:90,y:50},{x:-90,y:50}]]};
 const h={x:-70,y:0};
 const walk=(x,y,r)=>y-r>=-20&&solid([tree,rock,bank],x,y,r);
 advance(h,[tree,rock,bank],25,{walk});
 assert.ok(h.x<0,'a blocked gap is not treated as an automatic bypass');
});

test('away from trunks, the original obstacle and facing behavior stays unchanged',()=>{
 const rock={x:0,y:0,r:20,kind:'rock'},hero={x:-32,y:0};
 const runtime={scene:{hero},chunkWorld:{obstacles:[rock]},isWalkable:(x,y,r)=>solid([rock],x,y,r)};
 assert.equal(WorldRuntime.prototype.move.call(runtime,{x:Math.SQRT1_2,y:Math.SQRT1_2/2},225,.04),0);
 assert.deepEqual(hero,{x:-32,y:0});
 assert.equal(WorldRuntime.prototype.move.call(runtime,{x:0,y:0},225,.04),0);
 assert.deepEqual(hero,{x:-32,y:0});
});

for(const [id,kind,centerX,centerY] of [
 ['forest','oak',3100,3800],
 ['north','snowPine',3400,4000],
 ['ancient','cypress',3600,4000],
 ['desert','palm',11700,7600],
]){
 test('runtime slides at a generated '+kind+' on '+id,()=>{
  const content=getRegionContent(id),tx=Math.floor(centerX/512),ty=Math.floor(centerY/512);
  const obstacles=[];
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)obstacles.push(...describeChunk(content,tx+i,ty+j).obstacles);
  const tree=obstacles.find(o=>o.kind===kind&&worldWalkable(content,o.x-90,o.y)&&[o.x-115,o.x+115].every(x=>[o.y-65,o.y,o.y+65].every(y=>worldWalkable(content,x,y))));
  assert.ok(tree,'need a generated isolated trunk');
  const h={x:tree.x-90,y:tree.y};
  const runtime={scene:{hero:h},chunkWorld:{obstacles},isWalkable:(x,y,r)=>worldWalkable(content,x,y,r)};
  const axis={x:Math.SQRT1_2,y:Math.SQRT1_2/2};
  for(let i=0;i<30;i++){
   WorldRuntime.prototype.move.call(runtime,axis,200,.035);
   assert.ok(worldWalkable(content,h.x,h.y),'runtime keeps the whole footprint walkable');
  }
  assert.ok(h.x>tree.x&&Math.abs(h.y-tree.y)>tree.r,JSON.stringify({tree,h}));
 });
}
