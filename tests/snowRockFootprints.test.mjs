import test from 'node:test';
import assert from 'node:assert/strict';
import {getRegionContent} from '../js/world/regionContent.js';
import * as currentGeometry from '../js/world/chunkGeometry.js';
import {beforeGatheringRockRepair} from './preservedNorthGatheringRock.mjs';
const {world:historicalWorld,geometry:{describeChunk,worldWalkable}}=await beforeGatheringRockRepair();
import {blocksPoint} from '../js/combat/geometry.js';
import {surfaceDepth} from '../js/world/surface.js';
import {snowRockDrawDepth} from '../js/world/snowRockFootprints.js';
import {recoverPosition} from '../js/world/recoverPosition.js';

const c=historicalWorld.getRegionContent('north');
const cases=[
 {p:{x:2456,y:2452},anchor:[2510,2415],blocked:false},
 {p:{x:2609,y:2511},anchor:[2650,2510],blocked:true},
 {p:{x:3000,y:4629},anchor:[3033,4605],blocked:false},
 {p:{x:5403,y:5876},anchor:[5367,5915],blocked:false}
];
for(const {p,anchor:[x,y],blocked}of cases)test('reported northern rock at '+p.x+','+p.y+' distinguishes solid contact from draw depth',()=>{
 const chunk=describeChunk(c,x>>9,y>>9),match=o=>o.kind==='snowRock'&&Math.round(o.x)===x&&Math.round(o.y)===y;
 const rock=chunk.decorations.find(match),foot=chunk.obstacles.find(match);
 assert.ok(rock&&foot?.polygons,'preserves the drawn decoration with an explicit footprint');
 assert.equal(worldWalkable(c,p.x,p.y),!blocked);
 assert.equal(blocksPoint(foot,p.x,p.y,0),blocked);
 const front=surfaceDepth(c,p.x,p.y)+2;
 assert.ok(surfaceDepth(c,rock.x,rock.y)>front,'the original pivot drew over the hero');
 if(blocked){
  const pos=recoverPosition(p,(x,y)=>worldWalkable(c,x,y),c.spawn);
  assert.ok(worldWalkable(c,pos.x,pos.y)&&Math.hypot(pos.x-p.x,pos.y-p.y)<=72,'a legacy hero in the footprint can recover locally');
 }else assert.ok(snowRockDrawDepth(c,rock)<front,'a hero in front renders above the rock');
});
test('ordinary northern boulders use a stone foundation when the local road is clear',()=>{
 const chunk=describeChunk(c,1685>>9,1090>>9),other=chunk.obstacles.find(o=>o.kind==='snowRock'&&o.polygons&&Math.round(o.x)===1685&&Math.round(o.y)===1090);
 assert.ok(other);
 const d=chunk.decorations.find(d=>d.x===other.x&&d.y===other.y);
 assert.ok(Number.isFinite(d.rockContactDepth));
 assert.ok(d.rockContactDepth<surfaceDepth(c,d.x,d.y),'contact is above the transparent bottom strip');
});


test('current northern gathering repair preserves all four reported feet outcomes and the full shifted boulder draw depth',()=>{
 const live=getRegionContent('north');
 for(const {p,blocked} of cases)assert.equal(currentGeometry.worldWalkable(live,p.x,p.y),!blocked,'the original reported feet outcome stays exact');
 const chunk=currentGeometry.describeChunk(live,4,4),rock=chunk.decorations.find(d=>d.kind==='snowRock'&&Math.abs(d.x-2510.4146214723587)<1e-8),foot=chunk.obstacles.find(o=>o.x===rock.x&&o.y===rock.y);
 assert.equal(rock.y,2318.9657994508743);assert.ok(foot.polygons);assert.ok(Number.isFinite(rock.rockContactDepth));
 assert.ok(rock.rockContactDepth<surfaceDepth(live,2456,2452)+2,'the translated stone remains behind the originally reported hero feet');
});
