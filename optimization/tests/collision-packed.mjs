import {performance} from 'node:perf_hooks';
import assert from 'node:assert/strict';
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
const input=process.env.AURALIS_COLLISION_SOURCE;
if(!input)throw Error("AURALIS_COLLISION_SOURCE required");
const source=pathToFileURL(resolve(input)+"/");
const load=async(bool)=>{
 process.env.AURALIS_COLLISION_PACKED_KEYS=bool?'1':'0';
 return import(new URL("server/fieldNavigation.mjs?v="+Number(bool),source));
};
const old=await load(false),fast=await load(true);
const {getRegionContent}=await import(new URL("game/js/world/regionContent.js",source));
const regions=['forest','north','ancient','desert'].map(getRegionContent);
const probes=regions.map((content,j)=>{
 const points=[];
 for(let i=0;i<60;i++){
  const scale=260+j*33,x=content.width/2+((i*97)%20-10)*scale,y=content.height/2+((i*89)%20-10)*scale;
  for(let k=0;k<110;k++)points.push([x+(k%14)*7,y+(k%11)*4,[0,4,12,30,70][k%5]]);
 }
 return {content,points};
});
for(const {content,points}of probes)for(const [x,y,r] of points)
 assert.equal(old.fieldWalkable(content,x,y,r),fast.fieldWalkable(content,x,y,r));
for(const {content,points}of probes)for(let i=0;i<550;i++){
 const [x,y]=points[i*11],a={x,y},b={x:x+100,y:y-30};
 assert.deepEqual(old.fieldMoveObstacles(content,a,b),fast.fieldMoveObstacles(content,a,b));
 assert.equal(old.fieldMonsterAttackSight(content,a,b,12),fast.fieldMonsterAttackSight(content,a,b,12));
}
const one=module=>{
 const t=performance.now(),count=80;let ok=0;
 for(let i=0;i<count;i++)for(const {content,points}of probes)for(const [x,y,r]of points)ok+=module.fieldWalkable(content,x,y,r);
 return {ms:performance.now()-t,ok,calls:count*probes.reduce((n,r)=>n+r.points.length,0)};
};
const pairs=[];
for(let i=0;i<6;i++){
 const row={};for(const flag of i%2?[true,false]:[false,true])row[flag?'fast':'base']=one(flag?fast:old);
 assert.equal(row.base.ok,row.fast.ok);pairs.push(row);
}
console.log(JSON.stringify({pairs,samples:26400,sightAndCorridor:2200}));
