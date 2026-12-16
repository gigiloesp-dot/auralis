import test from 'node:test';
import assert from 'node:assert/strict';
import {getRegionContent} from '../js/world/regionContent.js';
import {blocksPoint} from '../js/combat/geometry.js';
import {describeChunk} from '../js/world/chunkGeometry.js';
import {rockObstacle} from '../js/world/rockFootprints.js';
import {projectSurface,unprojectSurface} from '../js/world/surface.js';
import {assertCurrentRockGeometry} from './aur205CurrentRockGeometry.mjs';

test('AUR-020 fallback rocks block their solid feet rather than the tall front or shadows',()=>{
 const c={id:'flat-qa',width:4096,height:4096};
 for(const [kind,r,points] of [
  ['cliff',32,[[42,133,true],[123,128,true],[61,40,false],[53,158,false]]],
  ['ice',20,[[61,124,true],[91,121,true],[73,61,false],[105,153,false]]]
 ]){
  const d={x:1700,y:1700,scale:1,kind,r},legacy={x:d.x,y:d.y,kind,r},a=projectSurface(d.x,d.y,c);
  const solid=rockObstacle(c,d,legacy);let beyondCircle=false;
  for(const [x,y,expected] of points){
   const p=unprojectSurface(a.x+x-80,a.y+y-145,c);
   assert.equal(blocksPoint(solid,p.x,p.y),expected,`${kind} contact at ${x},${y}`);
   if(expected&&!blocksPoint(legacy,p.x,p.y))beyondCircle=true;
  }
  assert.ok(beyondCircle,kind+' contact previously walkable');
 }
});

test('AUR-020 live northern cliffs and ice keep placements and protect usable approaches',()=>{
 const content=getRegionContent('north'),counts={cliff:0,ice:0,retained:0};
 for(let cy=0;cy<Math.ceil(content.height/512);cy++)for(let cx=0;cx<Math.ceil(content.width/512);cx++){
  const chunk=describeChunk(content,cx,cy),props=chunk.decorations.filter(d=>d.kind==='cliff'||d.kind==='ice');
  if(!props.length)continue;
  assertCurrentRockGeometry(content,chunk);
  for(const d of props){
   const solid=chunk.obstacles.find(o=>o.kind===d.kind&&o.x===d.x&&o.y===d.y);
   if(solid.polygons)counts[d.kind]++;
   else counts.retained++;
  }
 }
 assert.ok(counts.cliff>100,JSON.stringify(counts));
 assert.ok(counts.ice>30,JSON.stringify(counts));
 console.log('AUR-020 northern derived contacts',JSON.stringify(counts));
});
