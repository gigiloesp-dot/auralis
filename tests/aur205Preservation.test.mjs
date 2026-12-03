import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';
import {getRegionContent} from '../js/world/regionContent.js';import {regionRoads,describeChunk} from '../js/world/chunkGeometry.js';
const bytes=readFileSync('docs/qa/aur205/baseline-world.json');assert.equal(createHash('sha256').update(bytes).digest('hex'),'6d2f43979cc4302c37ba431234eda7270cc13d04a57aa83ff8d3c47d7b8b691f');const baseline=JSON.parse(bytes),plain=value=>JSON.parse(JSON.stringify(value));
test('AUR205 leaves all341camp and3751spawn descriptors, bosses, towns, houses, arrivals and old40NPC records exact',()=>{
 let camps=0,spawns=0,originalNpcs=0,newNpcs=0;
 for(const row of baseline.regions){const c=getRegionContent(row.id);assert.equal(c.width,row.width);assert.equal(c.height,row.height);
  for(const key of ['camps','bosses','towns','portals','receivers','landmarks','settlementHouses'])assert.deepEqual(plain(c[key]),row.world[key],row.id+'/'+key+' unchanged');
  const renamed=new Set(['forest-teleporter','north-teleporter','ancient-teleporter','desert-teleporter']);
  const expectedNpcs=row.world.npcs.map(n=>renamed.has(n.id)?{...n,name:'Телепорт',names:{ru:'Телепорт',en:'Teleport',es:'Teletransporte'}}:n);
  assert.deepEqual(plain(c.npcs.slice(0,row.world.npcs.length)),expectedNpcs,row.id+' preserved residents except four ECF service-label changes');assert.equal(new Set(c.npcs.map(n=>n.id)).size,c.npcs.length);
  const actual=plain(regionRoads(c).filter(r=>!r.accessTrail));assert.deepEqual(actual,row.roads,row.id+' all original road geometry');
  // The merged v32 city brief explicitly changes these three ruin
  // silhouettes; everything else (including authored settlement houses)
  // remains byte-identical to AUR205. Footprint changes are covered by
  // buildingFootprints/accessTrails, using actual movement collision.
  const resized=new Set(row.id==='forest'?['ruinHouse','ruinTower','ivyWall']:[]);
  const foundations=new Set(['house','wall','tower','ruin','ruin1','ruin2','ruinHouse','ivyWall','ruinTower']);
  for(const sample of row.geometrySamples){
   const chunk=describeChunk(c,sample.cx,sample.cy);
   assert.deepEqual(plain(chunk.decorations.filter(d=>!resized.has(d.kind))),sample.decorations.filter(d=>!resized.has(d.kind)),row.id+' exact existing unmodified landscape');
   assert.deepEqual(plain(chunk.obstacles.filter(d=>!foundations.has(d.kind))),sample.obstacles.filter(d=>!foundations.has(d.kind)),row.id+' exact trunks and non-building collisions');
  }
  camps+=c.camps.length;spawns+=c.camps.reduce((n,x)=>n+x.spawns.length,0);originalNpcs+=row.world.npcs.length;newNpcs+=c.npcs.length-row.world.npcs.length;
 }assert.equal(camps,341);assert.equal(spawns,3751);assert.equal(originalNpcs,40);assert.equal(newNpcs,4);
});
