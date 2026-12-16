import test from 'node:test';
import assert from 'node:assert/strict';
import {DUNGEONS,createDungeonContent} from '../js/dungeons/dungeonData.js';
import {CATACOMBS,createCatacombContent} from '../js/dungeons/catacombData.js';
import {dungeonHeight,dungeonReliefPlan} from '../js/dungeons/dungeonRelief.js';
import {chunkHasRelief,projectSurface,unprojectSurface,terrainSurfaceHeight,surfaceDepth,surfaceMesh} from '../js/world/surface.js';
import {worldWalkable} from '../js/world/chunkGeometry.js';
import {generateArenaContent} from '../js/world/arena.js';
import {createCharacter} from '../js/characters/Character.js';
const cases=[...DUNGEONS.map(d=>createDungeonContent(d.id)),...['viper-keep','gala-sanctum'].map(id=>createDungeonContent(id)),...CATACOMBS.flatMap(d=>Array.from({length:5},(_,i)=>createCatacombContent(d.id,i+1)))];
test('all cavern families have physical hills and crossings on walkable paths with stable height and inverse projection',()=>{
 for(const content of cases){
  const courses=dungeonReliefPlan(content);assert.ok(courses.length>=2,content.id);
  for(const p of courses){
   const foot={x:p.cx-p.ux*p.half,y:p.cy-p.uy*p.half};
   assert.ok(Math.abs(dungeonHeight(content,foot.x,foot.y))<1e-8,content.id);
   assert.equal(dungeonHeight(content,p.cx,p.cy),p.height);
   assert.equal(terrainSurfaceHeight(content,p.cx,p.cy),p.height);
   assert.ok(surfaceDepth(content,p.cx,p.cy)>p.cx+p.cy);
   for(let i=0;i<=12;i++){
    const x=foot.x+p.ux*p.half*i/12,y=foot.y+p.uy*p.half*i/12;
    assert.ok(worldWalkable(content,x,y,12),content.id);
    const v=projectSurface(x,y,content),r=unprojectSurface(v.x,v.y,content);
    assert.ok(Math.hypot(r.x-x,r.y-y)<2.1,content.id+' inverse on raised course');
   }
   const chunk={x:Math.floor(p.cx/512)*512,y:Math.floor(p.cy/512)*512,width:512,height:512};
   assert.ok(chunkHasRelief(content,chunk),content.id);
   const mesh=surfaceMesh(content,chunk,40);assert.ok(mesh.triangles.length>2);
  }
 }
 const arena=generateArenaContent(createCharacter({level:56}));
 assert.deepEqual(dungeonReliefPlan(arena),[]);
});
