import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';
const dir=process.env.AURALIS_TEST_SOURCE;
if(!dir)throw Error('Explicit isolated test source required');
const root=pathToFileURL(resolve(dir)+'/');
const {getRegionContent}=await import(new URL('game/js/world/regionContent.js',root));
const {DUNGEONS,createDungeonContent}=await import(new URL('game/js/dungeons/dungeonData.js',root));
const {fieldWalkable:base}=await import(new URL('server/fieldNavigation.mjs?control',root));
process.env.AURALIS_WALK_BOUNDS_TEST='1';
const {fieldWalkable:fast}=await import(new URL('server/fieldNavigation.mjs?candidate',root));
const {worldWalkable}=await import(new URL('game/js/world/chunkGeometry.js',root));
const maps=['forest','north','ancient','desert'].map(getRegionContent);
const dungeons=DUNGEONS.map(d=>createDungeonContent(d.id)).filter(Boolean);
let seed=190969;
const roll=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
let checked=0,passable=0;
const routes=[];
for(const map of [...maps,...dungeons]){
 const special=[];
 for(const a of [...(map.towns??[]),...(map.npcs??[]),...(map.walkableRects??[])]){
  if(Number.isFinite(a.x)&&Number.isFinite(a.y)) special.push([a.x,a.y]);
 }
 const points=[];
 for(let i=0;i<850;i++)points.push([roll()*map.width,roll()*map.height]);
 for(let i=0;i<90;i++)points.push([(1+Math.floor(roll()*(map.width/512-1)))*512+(i%3-1)*1e-8,roll()*map.height]);
 for(const [x,y] of special)for(const d of [0,1e-8,8,32,63])points.push([x+d,y-d],[x-d,y+d]);
 for(const [x,y] of [[0,0],[12,12],[map.width,map.height],[-1,80],[Infinity,0],[0,NaN]])points.push([x,y]);
 for(const [i,[x,y]] of points.entries()){
  for(const rad of [0,12,24,64,65]){
   const expected=base(map,x,y,rad);
   assert.equal(fast(map,x,y,rad),expected,[map.id,x,y,rad].join('/'));
   checked++;passable+=Number(expected);
   if(i%4===0)routes.push([map,x,y,rad]);
  }
 }
}
const simple={id:'test',width:2000,height:2000},calls=[];
const order=(flag)=>{calls.length=0;const hit=worldWalkable(simple,512,512,12,(_,x,y)=>{calls.push([x,y]);const obstacles=Array(3);if(x===0&&y===1)obstacles[1]={x:512,y:512,r:24};return {obstacles};},flag);return {hit,visited:[...calls]}};
assert.deepEqual(order(true),order(false));assert.equal(order(true).hit,false);
const sample=f=>{const t=performance.now();let pass=0;for(let i=0;i<7;i++)for(const r of routes)pass+=Number(f(...r));return {ms:performance.now()-t,pass};};
const timing=Array.from({length:5},(_,i)=>i%2?[sample(fast),sample(base)].reverse():[sample(base),sample(fast)]);
assert.equal(new Set(timing.flat().map(x=>x.pass)).size,1);
console.log(JSON.stringify({maps:maps.length,dungeons:dungeons.length,checked,passable,chunkVisitOrder:'matched',queriesEachSample:routes.length*7,baseMs:timing.map(p=>+p[0].ms.toFixed(2)),candidateMs:timing.map(p=>+p[1].ms.toFixed(2))}));
