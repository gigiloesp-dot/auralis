import test from 'node:test';
import assert from 'node:assert/strict';
import {blocksPoint,lineClear} from '../js/combat/geometry.js';
import {describeChunk,worldWalkable} from '../js/world/chunkGeometry.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {DUNGEONS} from '../js/dungeons/dungeonData.js';
import {protectGroundContact} from '../js/world/trimmedGroundContact.js';

const circle={x:115,y:94,r:8};
const quad=(x,y,w,h)=>({x:115,y:94,r:125,polygons:[[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}]],minX:x,minY:y,maxX:x+w,maxY:y+h});
test('partial seam adjusts stone feet without claiming roadway or original safe anchor',()=>{
 const full=quad(58,70,94,58),anchor={x:58,y:91},road={from:{x:30,y:52},to:{x:165,y:52},width:58};
 assert.ok(!lineClear(road.from,road.to,[full],29));
 const fixed=protectGroundContact(full,circle,{points:[anchor],roads:[road],roadWidth:true});
 assert.equal(fixed.contactTrimmed,true);
 assert.ok(lineClear(road.from,road.to,[fixed],29));
 assert.ok(!blocksPoint(fixed,anchor.x,anchor.y,25));
 assert.ok(blocksPoint(fixed,122,107),'stone center stays solid');
 assert.ok(!blocksPoint(fixed,160,103),'do not extend outside painted base');
 for(const p of fixed.polygons.flat())assert.ok(blocksPoint(full,p.x,p.y,1e-4));
 const huge={from:{x:10,y:15},to:{x:160,y:15},width:140};
 // If a conflict erases most of the real contact, prefer the existing collider.
 assert.equal(protectGroundContact(quad(40,59,80,40),circle,{roads:[huge],roadWidth:true}),circle);
});
const cases=[
 ['forest','house',1030,1420,{x:954,y:1362},{x:981,y:1449}],
 ['north','house',1500,2080,{x:1424,y:2022},{x:1451,y:2109}],
 ['ancient','ruin2',10632.4384435,1038.33613145,{x:10577,y:1010},{x:10610,y:1076}],
 ['desert','wall',17913.7027926445,1337.6085715293884,{x:17841,y:1337},{x:17889,y:1364}]
];
for(const [id,kind,x,y,inside,free] of cases)test(id+': known building footprint trades a false wall for real stone contact',()=>{
 const base=getRegionContent(id),content={...base,dungeons:DUNGEONS.filter(d=>d.region===id)},chunk=describeChunk(content,Math.floor(x/512),Math.floor(y/512));
 const obstacle=chunk.obstacles.find(o=>o.kind===kind&&Math.hypot(o.x-x,o.y-y)<.02);
 assert.ok(obstacle?.contactTrimmed,kind+' corrected without moving the building');
 assert.ok(blocksPoint(obstacle,inside.x,inside.y,12),'former walk-through side is solid');
 assert.ok(!blocksPoint(obstacle,free.x,free.y,12),'empty area outside the contact no longer blocked by the old circle');
 assert.equal(worldWalkable(content,inside.x,inside.y,12),false);
 assert.equal(worldWalkable(content,free.x,free.y,12),true);
});
