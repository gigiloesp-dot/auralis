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

test('Ancient palettes vary across six climates but blend across the old hard border',()=>{
 const c=getRegionContent('ancient'),points=[[2960,4060],[11780,3245],[3550,9410],[12250,8440],[2780,12940],[13080,14570]];
 const casts=points.map(([x,y])=>terrainMaterialSample(c,x,y).cast);
 assert.equal(new Set(casts.map(x=>JSON.stringify(x))).size,6);
 assert.ok(casts[0][0]<-30&&casts[1][0]>0,'woodland reads cooler than masonry');
 assert.ok(casts[4][2]>16&&casts[5][2]<18,'twilight has a violet rather than straw cast');
 for(const [x,y] of [[7400-Math.sin(3000/1100)*430,3000],[3300,5700-Math.sin(3300/1600)*400]]){
  const a=terrainMaterialSample(c,x-.01,y-.01),b=terrainMaterialSample(c,x+.01,y+.01);
  assert.ok(a.weights.every((w,i)=>Math.abs(w-b.weights[i])<.002));
  assert.ok(a.cast.every((v,i)=>Math.abs(v-b.cast[i])<.8));
 }
});

test('World-anchored ground accents repeat at seams, cap count and skip Desert/dungeons',async()=>{
 const {terrainDetailMarks}=await import('../js/world/render/TerrainSurfaceDetail.js');
 for(const id of ['forest','north','ancient']){
  const c=getRegionContent(id),a={x:4608,y:4608,width:512,height:512},b={...a,x:5120};
  const get=chunk=>terrainDetailMarks(c,chunk,terrainMaterialSample);
  const aMarks=get(a),bMarks=get(b),seam=m=>Math.abs(m.x-5120)<30;
  assert.ok(aMarks.length>0&&aMarks.length<45);
  assert.deepEqual(aMarks,get(a));
  assert.deepEqual(aMarks.filter(seam),bMarks.filter(seam));
 }
 for(const c of [getRegionContent('desert'),{...getRegionContent('forest'),dungeon:true},{...getRegionContent('north'),arena:true}]){
  assert.deepEqual(terrainDetailMarks(c,{x:512,y:512,width:512,height:512},terrainMaterialSample),[]);
 }
});
