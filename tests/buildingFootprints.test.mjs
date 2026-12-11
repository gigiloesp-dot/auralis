import {test} from 'node:test';
import assert from 'node:assert/strict';
import {projectSurface,unprojectSurface} from '../js/world/surface.js';
import {blocksPoint,clearDashPosition,lineClear} from '../js/combat/geometry.js';
import {describeChunk,regionRoads,worldWalkable} from '../js/world/chunkGeometry.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {DUNGEONS} from '../js/dungeons/dungeonSystem.js';
import {buildingObstacle,BUILDING_CHUNK_REACH} from '../js/world/buildingFootprints.js';
import {recoverPosition} from '../js/world/recoverPosition.js';

test('solid foundation rejects wall edges, not eaves or arch openings',()=>{
 const c={id:'forest',height:18000},x=700,y=700;
 const p=projectSurface(x,y,c);
 const world=(fx,fy,anchorX,anchorY,scale)=>unprojectSurface(p.x+(fx-anchorX)*scale,p.y+(fy-anchorY)*scale,c);
 const house={kind:'house',x,y,scale:1};
 const obstacle=buildingObstacle(c,house,house);
 for(const [px,py,solid] of [[288,458,true],[95,403,true],[55,260,false],[50,400,false]]){
  const at=world(px,py,256,460,176/512);
  assert.equal(blocksPoint(obstacle,at.x,at.y),solid);
 }
 const from=world(45,415,256,460,176/512),through=world(570,415,256,460,176/512);
 assert.equal(lineClear(from,through,[obstacle]),false);
 const dash=clearDashPosition(from,through,[obstacle],4);
 assert.ok(lineClear(from,dash,[obstacle],4));
 assert.ok(Math.hypot(dash.x-from.x,dash.y-from.y)<50);
 const arch={kind:'ivyWall',x,y,scale:1},archObstacle=buildingObstacle(c,arch,arch);
 for(const [px,py,solid] of [[94,308,true],[278,254,true],[199,284,false]]){
  const at=world(px,py,192,366,190/384);
  assert.equal(blocksPoint(archObstacle,at.x,at.y),solid);
 }
 const small={kind:'ruinHouse',x,y,scale:1},large={...small,scale:2};
 const a=buildingObstacle(c,small,small),b=buildingObstacle(c,large,large);
 assert.ok(Math.abs(a.r*2-b.r)<1e-8);
});

test('all four maps retain road lanes and accessible quest/travel targets',()=>{
 const sampleKinds={forest:'ruinHouse',north:'house',ancient:'ruin',desert:'wall'};
 for(const id of Object.keys(sampleKinds)){
  const content={...getRegionContent(id),dungeons:DUNGEONS.filter(d=>d.region===id)};
  const foundations=[],roads=regionRoads(content);let constrained=0;
  for(let cy=0;cy<Math.ceil(content.height/512);cy++)for(let cx=0;cx<Math.ceil(content.width/512);cx++){
   const chunk=describeChunk(content,cx,cy);
   for(const d of chunk.decorations){
    if(d.kind==='house')assert.equal(d.scale,1);
    if(id==='forest'&&['ruinHouse','ruinTower'].includes(d.kind)){
     if(d.scaleConstrained){assert.ok(d.scale>=.375&&d.scale<1.2);constrained++;}
     else assert.ok(d.scale>=.75&&d.scale<1.2);
    }
   }
   for(const o of chunk.obstacles)if(o.polygons){assert.ok(o.r<BUILDING_CHUNK_REACH);foundations.push(o);}
  }
  assert.ok(foundations.some(o=>o.kind===sampleKinds[id]));
  assert.ok(constrained<5,'only exceptional plots may use a smaller scale');
  for(const r of roads)assert.ok(lineClear(r.from,r.to,foundations,12),id+': '+r.id);
  for(const p of [content.spawn,...content.towns.map(t=>t.spawn),...content.npcs,...content.dungeons,...content.receivers,...content.portals].filter(Boolean)){
   assert.ok(!foundations.some(o=>blocksPoint(o,p.x,p.y,12)),id+': '+p.id);
  }
  const building=foundations.find(o=>o.kind===sampleKinds[id]),vertices=building.polygons[0],x=vertices.reduce((v,p)=>v+p.x,0)/vertices.length,y=vertices.reduce((v,p)=>v+p.y,0)/vertices.length;
  assert.equal(worldWalkable(content,x,y),false);
 }
});

test('restoring an old overlapping position keeps the other save fields',()=>{
 const old={x:1000,y:1000,gold:391,level:31,quests:{a:{done:true}},inventory:[{id:'potion',count:3}]};
 const clear=(x,y)=>Math.hypot(x-old.x,y-old.y)>53;
 const moved=recoverPosition(old,clear,{x:200,y:200});
 assert.ok(clear(moved.x,moved.y));
 assert.ok(Math.hypot(moved.x-old.x,moved.y-old.y)<=60);
 assert.deepEqual(Object.keys(moved),['x','y']);
 assert.deepEqual({...old,...moved},{x:moved.x,y:moved.y,gold:391,level:31,quests:{a:{done:true}},inventory:[{id:'potion',count:3}]});
 assert.deepEqual(recoverPosition(old,()=>true,{x:200,y:200}),{x:1000,y:1000});
});
