import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {makeMapProjection,mapPoint,regionMapVariant,RegionMapArt,regionMapArrivals} from '../js/ui/RegionMapArt.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {regionRoads} from '../js/world/chunkGeometry.js';
import {mapPlaces,visibleQuestMapTargets} from '../js/world/mapPresentation.js';
test('AUR-192 all baked-art and geographic anchors fit the camera’s angle-preserving projection',()=>{
 for(const id of ['forest','north','ancient','desert']){
  const content=getRegionContent(id);
  for(const [width,height]of [[640,360],[740,320],[1536,695]]){
   const f=makeMapProjection(content,width,height),center=f.point({x:content.width/2,y:content.height/2});
   assert.ok(Math.abs(center.x-width/2)<1e-8&&Math.abs(center.y-height/2)<1e-8);
   for(const p of [{x:0,y:0},{x:content.width,y:content.height},{x:0,y:content.height},{x:content.width,y:0},...mapPlaces(content),...regionRoads(content).flatMap(r=>[r.from,r.to])]){
    const q=mapPoint(content,p,width,height);assert.deepEqual(q,f.point(p));
    assert.ok(q.x>=0&&q.x<=width&&q.y>=0&&q.y<=height);
   }
  }
 }
});
test('AUR-192 aspect variants minimize cartographic symbol distortion',()=>{assert.equal(regionMapVariant(640,360),'wide');assert.equal(regionMapVariant(740,320),'ultrawide');assert.equal(regionMapVariant(1536,695),'ultrawide');});
test('AUR-192 no encounter marker or hunting coordinate reaches regional map',()=>{const c=getRegionContent('forest');assert.ok(mapPlaces(c).every(p=>!['camp','boss','monster'].includes(p.mapKind)));const camp=c.camps[0];assert.equal(visibleQuestMapTargets([{id:'hunt',x:camp.x,y:camp.y}],()=>({type:'explore'}),c).length,0);});
test('AUR-192 owned bitmap is closed on release, including a late decode',async()=>{const old={fetch:globalThis.fetch,createImageBitmap:globalThis.createImageBitmap,devicePixelRatio:globalThis.devicePixelRatio};let closed=0,draws=0,resolveDecode;globalThis.devicePixelRatio=1;globalThis.fetch=async()=>({ok:true,blob:async()=>new Blob()});globalThis.createImageBitmap=async()=>({close(){closed++;}});const canvas={width:0,height:0,dataset:{},getContext:()=>({setTransform(){},drawImage(){draws++;}})};try{const art=new RegionMapArt(canvas);await art.load({id:'forest'},640,360);assert.equal(draws,1);assert.ok(art.bitmap);art.release();assert.equal(closed,1);assert.equal(canvas.width,0);assert.equal(canvas.height,0);globalThis.createImageBitmap=()=>new Promise(resolve=>resolveDecode=resolve);const pending=art.load({id:'north'},740,320);await new Promise(resolve=>setImmediate(resolve));art.release();resolveDecode({close(){closed++;}});await pending;assert.equal(closed,2);assert.equal(draws,1);assert.equal(art.bitmap,null);}finally{Object.assign(globalThis,old);}});
test('AUR-192 eight baked maps match checked manifest hashes and approved region extents',()=>{const manifest=JSON.parse(fs.readFileSync(new URL('../assets/maps/manifest.json',import.meta.url)));assert.equal(Object.keys(manifest.images).length,8);for(const [file,entry]of Object.entries(manifest.images)){const bytes=fs.readFileSync(new URL('../assets/maps/'+file,import.meta.url)),c=getRegionContent(file.split('-')[0]);assert.equal(createHash('sha256').update(bytes).digest('hex'),entry.sha256);assert.equal(entry.worldWidth,c.width);assert.equal(entry.worldHeight,c.height);assert.ok(entry.roads>0&&entry.roads<=regionRoads(c).filter(r=>!r.accessTrail).length,'painted historical roads are supplemented by all current roads as live vectors');assert.ok(entry.symbols>60);assert.ok(entry.bytes<1500000);}});

test('legacy arrival coordinates remain exact while AUR-201 maps show only active NPC destinations',()=>{const regions=['forest','north','ancient','desert'].map(getRegionContent);for(const c of regions){const arrivals=regionMapArrivals(c,regions),keys=new Set(regions.flatMap(r=>(r.portals||[]).filter(p=>p.toRegion===c.id).map(p=>`${p.toX},${p.toY}`))),explicit=new Set((c.receivers||[]).map(p=>`${p.x},${p.y}`));for(const arrival of arrivals){assert.equal(arrival.arrivalOnly,true);assert.ok(keys.has(`${arrival.x},${arrival.y}`));assert.ok(!explicit.has(`${arrival.x},${arrival.y}`));}assert.equal(arrivals.length,[...keys].filter(k=>!explicit.has(k)).length);const visible=new Set(mapPlaces(c).filter(p=>p.mapKind==='receiver').map(p=>`${p.x},${p.y}`));assert.deepEqual([...visible].sort(),[...explicit].sort(),'unused old gateway landings do not advertise travel');for(const arrival of arrivals)assert.ok(!mapPlaces(c).some(p=>p.id===arrival.id));const historical={...c,receivers:[]};assert.equal(regionMapArrivals(historical,regions).length,keys.size,'original portal-only scenario is preserved');}});

test('both maps share real arrival-only receivers and keep legacy coordinate deduplication read-only',()=>{for(const id of ['forest','north','ancient','desert']){const c=getRegionContent(id),before=JSON.stringify(c),arrivals=regionMapArrivals(c),shared=mapPlaces(c).filter(p=>p.arrivalOnly),expected=[...(c.receivers||[])];assert.deepEqual(shared.map(p=>[p.x,p.y,p.mapKind]),expected.map(p=>[p.x,p.y,'receiver']));assert.equal(mapPlaces(c).filter(p=>p.mapKind==='teleporter').length,c.towns.length);assert.ok(!mapPlaces(c).some(p=>p.mapKind==='portal'));assert.equal(JSON.stringify(c),before);const p=regionMapArrivals({...c,receivers:[]})[0],explicit={...c,receivers:[...(c.receivers||[]).filter(q=>q.x!==p.x||q.y!==p.y),{id:'actual-arrival-receiver',x:p.x,y:p.y}]};assert.equal(mapPlaces(explicit).filter(q=>q.mapKind==='receiver'&&q.x===p.x&&q.y===p.y).length,1);}});
