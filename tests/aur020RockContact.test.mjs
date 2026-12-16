import test from 'node:test';
import assert from 'node:assert/strict';
import {environmentFrame} from '../js/assets/environmentArt.js';
import {climateFrame} from '../js/assets/climateArt.js';
import {blocksPoint,lineClear} from '../js/combat/geometry.js';
import {projectSurface,unprojectSurface} from '../js/world/surface.js';
import {rockObstacle} from '../js/world/rockFootprints.js';
import {describeChunk,regionRoads} from '../js/world/chunkGeometry.js';

test('AUR-020: atlas stone contacts block wide feet, not shadows or upper faces',()=>{
 const content={id:'flat-qa',width:4096,height:4096},decoration={x:1700,y:1700,scale:1};
 const inputs=[
  ['rock',512,environmentFrame('rock'),[[144,441,true],[341,450,true],[253,295,false],[79,454,false]]],
  ['snowRock',384,climateFrame('snowRock'),[[61,292,true],[311,287,true],[278,93,false],[190,370,false]]],
  ['lavaRock',384,climateFrame('lavaRock'),[[60,285,true],[310,282,true],[202,163,false],[185,367,false]]]
 ];
 for(const [kind,size,frame,samples] of inputs){
  const d={...decoration,kind},legacy={x:d.x,y:d.y,kind,r:19},solid=rockObstacle(content,d,legacy);
  const a=projectSurface(d.x,d.y,content),point=(px,py)=>unprojectSurface(a.x+(px-frame.originX*size)*frame.scale,a.y+(py-frame.originY*size)*frame.scale,content);
  let widened=false;
  for(const [px,py,blocked] of samples){
   const q=point(px,py);
   assert.equal(blocksPoint(solid,q.x,q.y),blocked,kind+' atlas point '+px+','+py);
   if(blocked&&!blocksPoint(legacy,q.x,q.y))widened=true;
  }
  assert.ok(widened,kind+' previously walk-through side');
  assert.equal(lineClear(point(15,438),point(size-15,438),[solid],12),kind!=='rock');
 }
});

test('AUR-020: a new path opening uses the historical safe obstacle instead of stealing the lane',()=>{
 const c={id:'forest',width:12000,height:12000},x=7,y=2,chunk=describeChunk(c,x,y);
 const d=chunk.decorations.find(p=>p.kind==='rock'&&p.rockContactDepth!==undefined&&p.x%512>110&&p.x%512<400);
 assert.ok(d);
 const o=chunk.obstacles.find(p=>p.x===d.x&&p.y===d.y);
 const old={x:d.x,y:d.y,r:d.r},a=projectSurface(d.x,d.y,c);
 const floor=unprojectSurface(a.x+35,a.y-7,c),clearance=18;
 assert.ok(blocksPoint(o,floor.x,floor.y,clearance));assert.ok(!blocksPoint(old,floor.x,floor.y,clearance));
 const route={id:'test-clear-shoulder',from:{x:floor.x-3,y:floor.y-3},to:{x:floor.x+3,y:floor.y+3},width:36,accessTrail:true};
 const withTrail={...c,accessPaths:[route]},after=describeChunk(withTrail,x,y),p=after.obstacles.find(p=>p.x===d.x&&p.y===d.y);
 const realRoute=regionRoads(withTrail).find(r=>r.id===route.id);
 assert.ok(p&&!p.polygons,'the generated asset is not moved, but its original road-safe footprint is retained');
 assert.ok(lineClear(realRoute.from,realRoute.to,[p],clearance));
});
