import {performance} from 'node:perf_hooks';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
if(!process.env.AURALIS_DISK_TEST_SOURCE)throw Error('Explicit isolated test source required');
const source=pathToFileURL(resolve(process.env.AURALIS_DISK_TEST_SOURCE)+'/');
const load=async(enabled)=>{
 process.env.AURALIS_SQUARED_MONSTER_DISK=enabled?'1':'0';
 return (await import(new URL('server/sharedMonsters.mjs?disk='+Number(enabled),source))).withinMonsterRadius;
};
const base=await load(false),fast=await load(true);
const rows=[],radii=[0,1e-17,1e-10,1,7,12,270,480,720,850,950,1600,2999.9,3000,3000.1];
let seed=1937342;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
for(let i=0;i<90000;i++){
 const r=radii[i%radii.length],x=(rand()-.5)*41000,y=(rand()-.5)*41000,angle=rand()*Math.PI*2;
 const jitter=[[-1,1e-8],[-1,1e-12],[-1,1e-16],[0,0],[1,1e-16],[1,1e-12],[1,1e-8],[1,1e-5]][i%8];
 const d=r*(1+jitter[0]*jitter[1]);
 const m={x:x+d*Math.cos(angle),y:y+d*Math.sin(angle)};
 rows.push([m,x,y,r,i%2===0]);
}
for(const r of [0,null,'950',undefined,NaN,Infinity,-12,1e308]){
 for(const x of [0,1,-1,950,NaN,Infinity,1e250])rows.push([{x,y:0},0,0,r,false],[{x,y:0},0,0,r,true]);
}
for(const row of rows)assert.equal(base(...row),fast(...row));
const mix=[];
for(let i=0;i<500000;i++){
 const r=[720,950,950,950,950,270,1600,480][i%8],x=(rand()-.5)*40000,y=(rand()-.5)*40000;
 const dx=(rand()-.5)*r*3,dy=(rand()-.5)*r*3;
 mix.push([{x:x+dx,y:y+dy},x,y,r,i%3===0]);
}
for(const row of mix)assert.equal(base(...row),fast(...row));
function measure(check){
 let yes=0;const start=performance.now();
 for(let i=0;i<8;i++)for(const r of mix)if(check(...r))yes++;
 return {ms:performance.now()-start,yes};
}
const pairs=[];
for(let i=0;i<6;i++){
 const row={};
 for(const n of i%2?[1,0]:[0,1])row[n?'candidate':'control']=measure(n?fast:base);
 assert.equal(row.candidate.yes,row.control.yes);pairs.push(row);
}
console.log(JSON.stringify({boundary:rows.length,mixed:mix.length,pairs}));
