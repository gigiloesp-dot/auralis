import test from 'node:test';
import assert from 'node:assert/strict';
import {getRegionContent} from '../js/world/regionContent.js';
import {AUR205_TRAILS} from '../js/world/aur205TrailData.js';
import {regionRoads} from '../js/world/chunkGeometry.js';
import {npcWalkableChecker,npcLineClear} from '../js/world/settlementNpcPatrols.js';
import {eldorasPoint,ELDORAS_GATE_RUNS,ELDORAS_WALL_RUNS} from '../js/world/eldorasTown.js';

test('Eldoras is enclosed by solid masonry with dry upper and lower entrances',()=>{
 const c=getRegionContent('ancient'),c0=c.eldoras,small=npcWalkableChecker(c,2),clear=npcWalkableChecker(c,17);
 const p=(a,b)=>eldorasPoint(c0,a,b);
 for(const run of ELDORAS_WALL_RUNS)for(let i=1;i<run.length;i++){
  const [[a,b],[u,v]]=run.slice(i-1,i+1),n=Math.ceil(Math.hypot(u-a,v-b)/4);
  for(let j=0;j<=n;j++)assert.ok(!small(p(a+(u-a)*j/n,b+(v-b)*j/n)),[i,j]);
 }
 for(const {passage:[a,b]} of Object.values(ELDORAS_GATE_RUNS))assert.ok(npcLineClear(p(a,b-62),p(a,b+62),clear));
 const wallKinds=c.capitalProps.map(d=>d.decoration.style);
 assert.ok(wallKinds.filter(k=>k==='eldoras-wall').length>=60);
 assert.ok(!getRegionContent('desert').capitalProps.some(p=>p.decoration.style==='eldoras-wall'));
});
test('the obsolete diagonal trail now loops outside, keeping its hunting start and destination',()=>{
 const c=getRegionContent('ancient'),id='aur205-ancient-spot-042',path=c.accessPaths.find(p=>p.id===id);
 const legacy=AUR205_TRAILS.ancient.paths.find(p=>p.id===id);
 assert.deepEqual(path.points[0],legacy.points[0]);
 assert.deepEqual(path.points.at(-1),legacy.points.at(-1));
 assert.equal(path.goalId,legacy.goalId);
 assert.equal(path.goalKind,'camp');
 const c0=c.eldoras,clear=npcWalkableChecker(c,17);
 for(const r of regionRoads(c).filter(r=>r.id===id)) {
  assert.ok(npcLineClear(r.from,r.to,clear));
  const insideTown=point=>Math.hypot(point.x-c0.x,point.y-c0.y)<460;
  assert.ok(!insideTown(r.from)&&!insideTown(r.to));
 }
});
