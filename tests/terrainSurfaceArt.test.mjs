import test from 'node:test';
import assert from 'node:assert/strict';
import {statSync} from 'node:fs';
import {getRegionContent} from '../js/world/regionContent.js';
import {climateBoundary} from '../js/world/climate.js';
import {assetEntries} from '../js/assets/AssetLoader.js';
import {GROUND_ATLASES,terrainMaterialSample} from '../js/world/render/TerrainSurfaceArt.js';

for(const [id,pair] of Object.entries({forest:[0,1],north:[0,1],ancient:[0,1],desert:[0,1]}))test(id+' applies both references throughout a streamed region, not only along roads',()=>{
 const c=getRegionContent(id),a=GROUND_ATLASES[id],hist=[0,0,0,0],quads=new Set();
 assert.ok(assetEntries().some(([key,e])=>key===a.key&&e.url===a.url));
 assert.ok(statSync(a.url).size>20000&&statSync(a.url).size<120000);
 let lo=9,hi=-9;
 for(let y=127;y<c.height;y+=384)for(let x=127;x<c.width;x+=384){
  const m=terrainMaterialSample(c,x,y),sum=m.weights.reduce((x,y)=>x+y);
  assert.ok(Math.abs(sum-1)<1e-8);
  assert.ok(m.weights.every(w=>w>=0&&w<=1));
  assert.deepEqual(m,terrainMaterialSample(c,x,y));
  const index=m.weights.indexOf(Math.max(...m.weights));
  hist[index]++;quads.add((x<c.width/2?'W':'E')+(y<c.height/2?'N':'S'));
  lo=Math.min(lo,m.light);hi=Math.max(hi,m.light);
 }
 assert.equal(quads.size,4);
 for(const k of pair)assert.ok(hist[k]>60,'material missing '+JSON.stringify(hist));
 assert.ok(lo<-.05&&hi>.05,'microrelief has both light and shadow');
 for(const [x,y] of [[512,671],[1024,8942],[2048,512],[8192,9216]]){
  const a=terrainMaterialSample(c,x-.01,y),b=terrainMaterialSample(c,x+.01,y);
  assert.ok(a.weights.every((w,i)=>Math.abs(w-b.weights[i])<.002),'unbroken chunk seam');
 }
});
test('existing city and volcanic climates choose the correct substrate, and dungeon floors stay untouched',()=>{
 for(const [id,expected] of [['forest',3],['north',3]]){
  const c=getRegionContent(id);let count=0;for(let y=150;y<c.height;y+=311){
   const x=climateBoundary(c,y)+1400;if(x>=c.width)continue;const m=terrainMaterialSample(c,x,y);
   if(m.weights[expected]>.5)count++;
  }
  assert.ok(count>=c.height/600,id);
 }
 assert.equal(terrainMaterialSample({...getRegionContent('forest'),dungeon:true},600,600),null);
 assert.equal(terrainMaterialSample({...getRegionContent('north'),arena:true},600,600),null);
});
