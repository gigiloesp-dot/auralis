import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,cpSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {getRegionContent} from '../js/world/regionContent.js';
import {describeChunk,regionRoads,worldWalkable} from '../js/world/chunkGeometry.js';
import {GATHERING_NODES} from '../js/world/gatheringData.js';
import {GatheringSystem} from '../js/world/GatheringSystem.js';
const fixture=JSON.parse(readFileSync('tests/fixtures/north-gathering-rock-before.json'));
assert.equal(fixture.baseline,'7619de5b45bbfe37b9d0b69bc4e87f9988a6da63');
assert.equal(fixture.path,'js/world/chunkGeometry.js');
assert.equal(fixture.sha256,'46553bd31d71454f4fe87e0ad0ff849a0ee62ff4796e1ea50809deeb16315947');
const oldSource=Buffer.from(fixture.sourceBase64,'base64');
assert.equal(createHash('sha256').update(oldSource).digest('hex'),fixture.sha256);
const anchor={x:2510.4146214723587,y:2414.9657994508743},near=(a,b)=>Math.abs(a-b)<1e-8;
test('one full northern boulder shifts96px inside its original chunk; all other scenery, trees, roads, camps and services stay exact',async()=>{
 const root=mkdtempSync(join(tmpdir(),'auralis-before-gather-repair-'));
 try{
  cpSync('js',join(root,'js'),{recursive:true});writeFileSync(join(root,'package.json'),'{"type":"module"}');writeFileSync(join(root,fixture.path),oldSource);
  const oldWorld=await import(pathToFileURL(join(root,'js/world/regionContent.js')).href),oldGeometry=await import(pathToFileURL(join(root,fixture.path)).href);
  let changes=0,trees=0;
  for(const id of ['forest','north','ancient','desert']){
   const content=getRegionContent(id),before=oldWorld.getRegionContent(id);
   for(const key of ['camps','bosses','npcs','towns','settlementHouses','receivers','portals'])assert.deepEqual(content[key],before[key],id+'/'+key);
   assert.deepEqual(regionRoads(content),oldGeometry.regionRoads(before),id+' every old and new road point');
   for(let cy=0;cy<Math.ceil(content.height/512);cy++)for(let cx=0;cx<Math.ceil(content.width/512);cx++){
    const now=describeChunk(content,cx,cy),old=oldGeometry.describeChunk(before,cx,cy),index=old.decorations.findIndex(d=>id==='north'&&d.kind==='snowRock'&&near(d.x,anchor.x)&&near(d.y,anchor.y));
    trees+=now.decorations.filter(d=>['oak','pine','cypress','palm','charredTree','snowPine'].includes(d.kind)).length;
    if(index>=0){
     changes++;assert.equal(cx,4);assert.equal(cy,4);const d=now.decorations[index],prior=old.decorations[index],{rockContactDepth,...staticFields}=d;
     assert.deepEqual({...staticFields,y:d.y+96},prior,'only one exact96px visual anchor shift');assert.ok(Number.isFinite(rockContactDepth));
     const oi=old.obstacles.findIndex(o=>near(o.x,anchor.x)&&near(o.y,anchor.y)),obstacle=now.obstacles[oi],original=old.obstacles[oi];
     assert.equal(obstacle.x,original.x);assert.equal(obstacle.y,original.y-96);assert.equal(obstacle.r,original.r);assert.equal(obstacle.kind,original.kind);assert.equal(obstacle.flightBlocked,original.flightBlocked);
     assert.equal(obstacle.polygons.length,original.polygons.length);
     for(let p=0;p<original.polygons.length;p++){assert.equal(obstacle.polygons[p].length,original.polygons[p].length);for(let i=0;i<original.polygons[p].length;i++){assert.ok(near(obstacle.polygons[p][i].x,original.polygons[p][i].x));assert.ok(near(obstacle.polygons[p][i].y,original.polygons[p][i].y-96),'complete measured contact translates rigidly');}}
     old.decorations[index]=d;old.obstacles[oi]=obstacle;
    }
    // The later ground-contact pass is allowed to refine only older
    // circular fallbacks. Pinned art anchors and untrimmed obstacles remain
    // exact; accessTrails and GroundContactTrim verify the new physical shapes.
    const shapedKinds=new Set(['cliff','ice']);
    const contactByPosition=new Map(now.obstacles.filter(o=>o.contactTrimmed).map(o=>[`${o.kind}/${o.x}/${o.y}`,o]));
    const decorations=now.decorations.map(d=>{
     if(!shapedKinds.has(d.kind)&&!contactByPosition.has(`${d.kind}/${d.x}/${d.y}`))return d;
     const {rockContactDepth,...anchor}=d;return anchor;
    });
    const obstacles=now.obstacles.map((o,i)=>{
     if(o.contactTrimmed){
      const prior=old.obstacles[i];
      assert.ok(prior&&!prior.polygons,'trimmed contact replaces only an old circle');
      assert.equal(o.kind,prior.kind);assert.equal(o.id,prior.id);
      assert.ok(near(o.x,prior.x)&&Math.abs(o.y-prior.y)<=14.0001,'foundation still uses the same art anchor');
      assert.ok(o.polygons.length>=1);
      return prior;
     }
     if(!shapedKinds.has(o.kind)||!o.polygons)return o;
     const d=decorations.find(d=>d.x===o.x&&d.y===o.y&&d.kind===o.kind);
     const {polygons,minX,minY,maxX,maxY,...anchor}=o;
     return {...anchor,r:d.r};
    });
    assert.deepEqual(decorations,old.decorations,id+' every other decoration exact');
    assert.deepEqual(obstacles,old.obstacles,id+' every other legacy footprint exact');
   }
  }
  assert.equal(changes,1);assert.equal(trees,19896);
 }finally{rmSync(root,{recursive:true,force:true});}
});
test('the immutable frost herb now has its full real radius18 approach and a valid85px gather interaction',()=>{
 const n=GATHERING_NODES.find(n=>n.id==='gather-north-03'),c=getRegionContent('north');
 assert.deepEqual({x:n.x,y:n.y,approach:n.approach},{x:2457,y:2361,approach:{x:2373,y:2447}});
 const obstacles=[];for(let y=3;y<=5;y++)for(let x=3;x<=5;x++)obstacles.push(...describeChunk(c,x,y).obstacles);
 for(let i=0;i<=32;i++)assert.equal(worldWalkable(c,n.approach.x+(n.x-n.approach.x)*i/32,n.approach.y+(n.y-n.approach.y)*i/32,18),true,'original authored approach remains continuous');
 const hero={x:n.x+(n.approach.x-n.x)*.5,y:n.y+(n.approach.y-n.y)*.5};assert.ok(Math.hypot(hero.x-n.x,hero.y-n.y)<85);
 const system=Object.create(GatheringSystem.prototype);system.scene={obstacles};system.world={isWalkable:(x,y,r)=>worldWalkable(c,x,y,r)};
 assert.equal(worldWalkable(c,hero.x,hero.y,18),true);assert.equal(system.canReach(hero,n),true,'actual gathering LOS and full12px sampled path to the herb pass');
});
