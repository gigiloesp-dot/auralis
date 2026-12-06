import test from 'node:test';
import assert from 'node:assert/strict';
import {ChunkWorld} from '../js/world/ChunkWorld.js';
import {visibleChunkCoordinates,chunkDistance} from '../js/world/chunkGeometry.js';
function fixture(){
 const calls=[];
 const w=Object.create(ChunkWorld.prototype);
 Object.assign(w,{scene:{time:{now:10}},content:{id:'desert',width:20000,height:20000},chunks:new Map(),cityRuins:new Set(),canopyCells:new Map(),lastArea:'',area:()=>({x:3000,y:3000,width:900,height:900}),load(cx,cy){calls.push([cx,cy]);this.chunks.set(cx+','+cy,{data:{cx,cy}});},unload(key){this.chunks.delete(key);}});
 return {w,calls,hero:{x:3500,y:3500},camera:{worldView:{width:980}}};
}
test('visible footprint + safety guard loads immediately; speculative ring bakes one chunk per update',()=>{
 const {w,calls,hero,camera}=fixture();
 w.update(hero,camera);
 const critical=visibleChunkCoordinates(w.content,w.area(),120),full=visibleChunkCoordinates(w.content,w.area(),500);
 assert.ok(full.length>critical.length+2);
 assert.deepEqual(new Set(w.chunks.keys()),new Set(critical.map(c=>c.key)));
 const n=calls.length; w.update(hero,camera); assert.equal(calls.length,n+1);
 const first=calls[n],other=full.filter(c=>!critical.some(k=>k.key===c.key));
 assert.equal(chunkDistance(...first,w.area()),Math.min(...other.map(c=>chunkDistance(c.cx,c.cy,w.area()))));
 for(let i=0;i<full.length;i++)w.update(hero,camera);
 assert.deepEqual(new Set(w.chunks.keys()),new Set(full.map(c=>c.key)));
});
test('forced reveal fills same camera even when stamp is unchanged; a new view cancels obsolete queued work',()=>{
 const {w,hero,camera}=fixture(); w.update(hero,camera);
 assert.ok(w.prefetch.length>0);
 w.update(hero,camera,true); assert.equal(w.prefetch.length,0);
 assert.equal(w.chunks.size,visibleChunkCoordinates(w.content,w.area(),500).length);
 w.area=()=>({x:8000,y:9000,width:900,height:900});w.update(hero,camera);
 const previous=w.prefetch.map(c=>c.key); assert.ok(previous.length>1);
 w.area=()=>({x:14000,y:12000,width:900,height:900});w.update(hero,camera);
 assert.ok(w.prefetch.every(c=>!previous.includes(c.key)));
 assert.deepEqual(new Set(w.chunks.keys()),new Set(visibleChunkCoordinates(w.content,w.area(),120).map(c=>c.key)));
});
