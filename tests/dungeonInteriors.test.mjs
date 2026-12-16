import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {DUNGEONS,DIFFICULTIES,createDungeonContent} from '../js/dungeons/dungeonData.js';
import {dungeonFloorContains,describeChunk} from '../js/world/chunkGeometry.js';
import {dungeonInteriorStyle,paintDungeonInterior,bakeDungeonInterior,dungeonPerimeter} from '../js/world/render/DungeonInteriorArt.js';
import {DUNGEON_INTERIORS} from '../js/world/render/DungeonInteriorThemes.js';

function recordingContext(){
 const log=[],state={};
 const gradient=(...args)=>{log.push(['gradient',...args]);return {addColorStop:(...args)=>log.push(['stop',...args])};};
 const context=new Proxy(state,{
  get(t,p){if(p==='createRadialGradient'||p==='createLinearGradient')return gradient;if(p in t)return t[p];return (...args)=>log.push([p,...args]);},
  set(t,p,v){log.push([p,typeof v==='object'?'gradient':v]);t[p]=v;return true;}
 });
 const digest=()=>createHash('sha256').update(JSON.stringify(log)).digest('hex');
 return {context,digest,log};
}
test('all 17 dungeon themes are independently authored and render different material + motif combinations',()=>{
 assert.deepEqual(Object.keys(DUNGEON_INTERIORS),DUNGEONS.map(d=>d.id));
 for(const field of ['id','material','motif'])assert.equal(new Set(Object.values(DUNGEON_INTERIORS).map(t=>t[field])).size,17,field);
 const hashes=new Set();
 for(const d of DUNGEONS){
  const c=createDungeonContent(d.id),r=c.rooms[0],chunk={x:r.x-15,y:r.y-20,width:365,height:320},a=recordingContext(),b=recordingContext();
  assert.ok(paintDungeonInterior(a.context,c,chunk));assert.ok(paintDungeonInterior(b.context,c,chunk));
  assert.equal(a.digest(),b.digest(),d.id+' deterministic across reload');
  hashes.add(a.digest());assert.ok(a.log.some(o=>o[0]==='clip')&&a.log.some(o=>o[0]==='gradient'));
  const saveRestore=a.log.filter(o=>['save','restore'].includes(o[0])).map(o=>o[0]==='save'?1:-1);let depth=0;
  for(const s of saveRestore){depth+=s;assert.ok(depth>=0);}assert.equal(depth,0);
 }
 assert.equal(hashes.size,17);
});
for(const d of DUNGEONS)test(d.id+': art shares the actual floor topology and cannot alter entries, monsters, or exits',()=>{
 for(const mode of Object.keys(DIFFICULTIES)){
  const c=createDungeonContent(d.id,mode),before=JSON.stringify(c),style=dungeonInteriorStyle(c);
  assert.equal(style,DUNGEON_INTERIORS[d.id]);const edges=dungeonPerimeter(c.walkableRects);
  assert.ok(edges.length>=8);
  for(const [x,y,u,v,nx,ny] of edges){const mx=(x+u)/2,my=(y+v)/2;
   assert.ok(dungeonFloorContains(c,mx-nx*.1,my-ny*.1,0),'inside floor');
   assert.ok(!dungeonFloorContains(c,mx+nx*.1,my+ny*.1,0),'no wall drawn at internal join');
  }
  const {context}=recordingContext(),{x,y}=c.entry,cx=Math.floor(x/512),cy=Math.floor(y/512),data=describeChunk(c,cx,cy);
  paintDungeonInterior(context,c,data);
  assert.equal(JSON.stringify(c),before);
  assert.equal(dungeonFloorContains(c,x,y,18),true);
  assert.equal(dungeonFloorContains(c,c.exit.x,c.exit.y,18),true);
 }
});
test('only known dungeons get CanvasTextures, refreshed once, with absent themes retaining normal fallback',()=>{
 const c=createDungeonContent('dungeon1'),chunk=describeChunk(c,0,0),{context}=recordingContext();
 const calls=[],scene={textures:{createCanvas:(...args)=>{calls.push(args);return {context,refresh:()=>calls.push('refresh')};},remove:key=>calls.push('remove '+key)}};
 assert.ok(bakeDungeonInterior(scene,c,chunk,'chunk-demo'));
 assert.deepEqual(calls,[[ 'chunk-demo', chunk.width, chunk.height ],'refresh']);
 assert.equal(dungeonInteriorStyle({id:'forest'}),null);
 assert.equal(paintDungeonInterior(context,{id:'arena',arena:true},chunk),false);
 assert.equal(paintDungeonInterior(context,{dungeon:true,dungeonId:'unknown'},chunk),false);
});
