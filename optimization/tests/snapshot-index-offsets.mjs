import {performance} from 'node:perf_hooks';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
if(!process.env.AURALIS_SNAPSHOT_TEST_SOURCE)throw Error('Explicit isolated test source required');
const source=pathToFileURL(resolve(process.env.AURALIS_SNAPSHOT_TEST_SOURCE)+'/');
const [{getRegionContent},{monsterDescriptors}]=await Promise.all([
 import(new URL('game/js/world/regionContent.js',source)),
 import(new URL('game/js/monsters/MonsterStream.js',source))
]);
const load=async(enabled)=>{
 process.env.AURALIS_SNAPSHOT_INDEX_OFFSETS=enabled?'1':'0';
 return import(new URL('server/fieldSnapshotIndex.mjs?offsets='+Number(enabled),source));
};
const old=await load(false),fast=await load(true);
const rooms=['forest','north','ancient','desert'].map(getRegionContent);
const rounds=rooms.map(c=>{
 const entries=monsterDescriptors(c).map(({x,y,id})=>({x,y,id}));
 const queries=[];
 for(let i=0;i<180;i++){
  const anchor=entries[i*47%entries.length];
  const x=anchor.x+(i%33-16)*51,y=anchor.y+(i%29-14)*36,radius=[0,12,270,720,950,1600,3000][i%7];
  queries.push({x,y,radius,keep:m=>Math.hypot(m.x-x,m.y-y)<=radius});
 }
 for(const i of [1,3,7,9]){const {x,y}=entries[i];queries.push({x:x-480,y,radius:480,keep:m=>Math.hypot(m.x-x+480,m.y-y)<=480});}
 return {entries,queries};
});
for(const {entries,queries} of rounds){
 const a=old.buildFieldSnapshotIndex(entries.values()),b=fast.buildFieldSnapshotIndex(entries.values());
 for(const {x,y,radius,keep} of queries){
  const desired=entries.filter(keep),left=old.lookupFieldSnapshotIndex(a,x,y,radius,keep),right=fast.lookupFieldSnapshotIndex(b,x,y,radius,keep);
  assert.deepEqual(left,right);assert.deepEqual(left,desired);
  assert(left.every((e,i)=>e===right[i]));
 }
 assert.equal(fast.lookupFieldSnapshotIndex(b,1e30,0,1,()=>true),null);
}
for(const api of [old,fast]){
 assert.equal(api.buildFieldSnapshotIndex([{x:0,y:NaN}]),null);
 assert.equal(api.lookupFieldSnapshotIndex(api.buildFieldSnapshotIndex([]),0,0,-1,()=>true),null);
}
function measure(api){
 let build=0,search=0,count=0;
 for(let i=0;i<32;i++)for(const {entries,queries} of rounds){
  const t=performance.now(),d=api.buildFieldSnapshotIndex(entries.values()),built=performance.now();build+=built-t;
  for(const {x,y,radius,keep} of queries)count+=api.lookupFieldSnapshotIndex(d,x,y,radius,keep).length;
  search+=performance.now()-built;
 }
 return {buildMs:build,lookupMs:search,count};
}
const pairs=[];
for(let i=0;i<6;i++){
 const row={};
 for(const n of i%2?[1,0]:[0,1])row[n?'candidate':'control']=measure(n?fast:old);
 assert.equal(row.candidate.count,row.control.count);pairs.push(row);
}
console.log(JSON.stringify({maps:rooms.length,actors:rounds.reduce((n,r)=>n+r.entries.length,0),sampled:rounds.reduce((n,r)=>n+r.queries.length,0),pairs}));
