import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';
import {getRegionContent} from '../js/world/regionContent.js';import {regionRoads,describeChunk} from '../js/world/chunkGeometry.js';import {describeChunk as describeAuthoringChunk} from '../js/world/aur203AuthoringGeometry.js';
const bytes=readFileSync('docs/qa/aur205/baseline-world.json');assert.equal(createHash('sha256').update(bytes).digest('hex'),'6d2f43979cc4302c37ba431234eda7270cc13d04a57aa83ff8d3c47d7b8b691f');const baseline=JSON.parse(bytes),plain=value=>JSON.parse(JSON.stringify(value));
test('AUR205 leaves all341camp and3751spawn descriptors, bosses, towns, houses, arrivals and old40NPC records exact',()=>{
 let camps=0,spawns=0,originalNpcs=0,newNpcs=0;
 for(const row of baseline.regions){const c=getRegionContent(row.id);assert.equal(c.width,row.width);assert.equal(c.height,row.height);
  for(const key of ['camps','bosses','towns','portals','receivers','landmarks','settlementHouses'])assert.deepEqual(plain(c[key]),row.world[key],row.id+'/'+key+' unchanged');
  const renamed=new Set(['forest-teleporter','north-teleporter','ancient-teleporter','desert-teleporter']);
  const expectedNpcs=row.world.npcs.map(n=>renamed.has(n.id)?{...n,name:'Телепорт',names:{ru:'Телепорт',en:'Teleport',es:'Teletransporte'}}:n);
  assert.deepEqual(plain(c.npcs.slice(0,row.world.npcs.length)),expectedNpcs,row.id+' preserved residents except four ECF service-label changes');assert.equal(new Set(c.npcs.map(n=>n.id)).size,c.npcs.length);
  const actual=plain(regionRoads(c).filter(r=>!r.accessTrail));assert.deepEqual(actual,row.roads,row.id+' all original road geometry');
  for(const sample of row.geometrySamples){const chunk=describeAuthoringChunk(c,sample.cx,sample.cy);assert.deepEqual(plain(chunk.decorations),sample.decorations,row.id+' exact existing landscape');assert.deepEqual(plain(chunk.obstacles),sample.obstacles,row.id+' exact trunk/house collisions');}
  camps+=c.camps.length;spawns+=c.camps.reduce((n,x)=>n+x.spawns.length,0);originalNpcs+=row.world.npcs.length;newNpcs+=c.npcs.length-row.world.npcs.length;
 }assert.equal(camps,341);assert.equal(spawns,3751);assert.equal(originalNpcs,40);assert.equal(newNpcs,4);
});

// v32 intentionally adds real foundations and enlarges/moves city buildings.
// Keep the pre-v32 golden checks above against its explicitly frozen authoring
// geometry, and additionally verify the actual combined runtime against the
// separately pinned, published-v32 samples. Neither golden is rewritten.
const publishedBytes=readFileSync('docs/qa/quality32/published-world-samples.json');
assert.equal(createHash('sha256').update(publishedBytes).digest('hex'),'caf0f3a1554f7e2af3c1370dbe754035b5182ee82121fdabb55648e0887c0b27');
test('combined runtime preserves every sampled published-v32 decoration and polygon foundation exactly',()=>{
 const published=JSON.parse(publishedBytes);assert.equal(published.sitesSource,'4c0de3c4156740f45968858db5ce0fc3f74ec8bf');
 for(const row of published.regions){const c=getRegionContent(row.id);for(const sample of row.samples){const chunk=describeChunk(c,sample.cx,sample.cy);assert.deepEqual(plain(chunk.decorations),sample.decorations,row.id+' exact v32 landscape');assert.deepEqual(plain(chunk.obstacles),sample.obstacles,row.id+' exact v32 foundations');}}
});
