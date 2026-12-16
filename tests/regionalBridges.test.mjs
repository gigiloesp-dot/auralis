import {approvedCrossingPaths} from '../js/world/approvedCrossings.js';
import {distanceToSegment,regionRoads,worldWalkable} from '../js/world/chunkGeometry.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {getRegionContent} from '../js/world/regionContent.js';
import {ChunkWorld} from '../js/world/ChunkWorld.js';
import {bridgeHeight,bridgeLayout,bridgePoint,channelHalfWidth,channelX,inBridgePassage} from '../js/world/regionalBridges.js';
import {BRIDGE_DESIGNS,paintReferenceBridge} from '../js/world/render/ReferenceBridgeArt.js';
import {describeChunk,riverBlocked} from '../js/world/chunkGeometry.js';
import {projectSurface,walkingSurfaceHeight,terrainSurfaceHeight,unprojectSurface} from '../js/world/surface.js';

for(const [id,count] of [['forest',3],['north',2],['ancient',3],['desert',1]])test(id+': each raised bridge connects dry banks without blocking movement or teleporting the feet',()=>{
 const c=getRegionContent(id),bs=bridgeLayout(c);assert.equal(bs.length,count);
 const chunks=new Map(),world={content:c,get obstacles(){return [...chunks.values()].flatMap(r=>r.obstacles);}};
 for(const b of bs){
  assert.equal(bridgeLayout(c),bs);assert.equal(channelHalfWidth(c,b.y),72);
  for(let cy=Math.floor((b.y-240)/512);cy<=Math.floor((b.y+240)/512);cy++)for(let cx=Math.floor((b.x-240)/512);cx<=Math.floor((b.x+240)/512);cx++)chunks.set(cx+','+cy,describeChunk(c,cx,cy));
  assert.equal([...chunks.values()].flatMap(r=>r.bridges).filter(q=>q.id===b.id).length,1,'owned by exactly one chunk');
  for(const direction of [1,-1]){
   let previous=null,highest=0;
   for(let u=-b.halfLength-24;u<=b.halfLength+24;u+=2){
    const p=bridgePoint(b,u*direction),z=walkingSurfaceHeight(c,p.x,p.y)-terrainSurfaceHeight(c,p.x,p.y);
    assert.equal(ChunkWorld.prototype.isWalkable.call(world,p.x,p.y,18),true,b.id+' offset '+u);
    const screen=projectSurface(p.x,p.y,c),back=unprojectSurface(screen.x,screen.y,c);
    assert.ok(Math.hypot(back.x-p.x,back.y-p.y)<.13,b.id+' inverse at '+u);
    if(previous!==null)assert.ok(Math.abs(z-previous)<=1.53,b.id+' height discontinuity');
    previous=z;highest=Math.max(z,highest);
   }
   assert.equal(previous,0);assert.ok(highest>=b.peak-.02);
  }
   if(id==='desert'){const bank=bridgePoint(b,0,b.halfDeck);assert.ok(riverBlocked(c,bank.x,bank.y,12));}
  else assert.ok(riverBlocked(c,channelX(c,b.y+600),b.y+600,4),b.id+' remote river stays impassable');
  if(id==='desert')assert.equal(channelHalfWidth(c,c.height),0,'no river outside the oasis');
  const scene={add:{graphics:()=>{const g={};for(const fn of ['setName','setDepth','fillStyle','lineStyle','fillPoints','strokePoints','fillEllipse'])g[fn]=(...args)=>{if(fn==='setDepth')g.depth=args[0];if(fn==='setName')g.name=args[0];return g;};return g;}}};
  const paint=paintReferenceBridge(scene,c,b),near=paint.find(o=>o.name===b.id+'-near-7'),far=paint.find(o=>o.name===b.id+'-far-7');
  assert.ok(paint.length>=11&&paint.length<115);if(near&&far)assert.ok(near.depth>far.depth);
 }
});
test('bridges and channels are off in dungeons and arena instances',()=>{
 for(const marker of ['dungeon','arena']){const c={...getRegionContent('forest'),[marker]:true};assert.equal(bridgeLayout(c).length,0);assert.equal(channelHalfWidth(c,6854),0);assert.equal(riverBlocked(c,7007,6854),false);}
});

test('approved bridge references have distinct silhouettes, decking and rail construction',()=>{
 assert.deepEqual(Object.values(BRIDGE_DESIGNS).map(d=>[d.concept,d.deck,d.rail,d.arches]),[
  [1,'oak','double timber',1],
  [3,'gray flagstone','snow and X-brace',2],
  [5,'weathered flagstone','broken stone coping',3],
  [7,'sandstone ashlar','terracotta frieze',1],
 ]);
});

test('AUR-216: all regional crossings reject feet beside their painted deck over water',()=>{
 for(const id of ['forest','north','ancient','desert']){
  const c=getRegionContent(id),bs=bridgeLayout(c);
  for(const b of bs){
   for(const direction of [-1,1]){
    let sideChecks=0;
    for(let u=-b.halfLength;u<=b.halfLength;u+=2){
     const center=bridgePoint(b,u);
     assert.equal(riverBlocked(c,center.x,center.y,12),false,b.id+' continuous ramp');
     for(const edge of [b.halfDeck-10,b.halfDeck+1,b.halfDeck+7]){
      const p=bridgePoint(b,u,edge*direction),wet=Math.abs(p.x-channelX(c,p.y))<channelHalfWidth(c,p.y);
      if(!wet||inBridgePassage(c,p.x,p.y,12))continue;
      assert.equal(riverBlocked(c,p.x,p.y,12),true,b.id+' blocked rail');
      sideChecks++;
     }
    }
    assert.ok(sideChecks>30,b.id+' both wet shoulders tested');
   }
  }
 }
 const forest=getRegionContent('forest');
 assert.equal(bridgeHeight(forest,7019,6900),0);
 assert.equal(riverBlocked(forest,7019,6900,12),true,'original off-deck coordinates');
});

test('AUR-218: two approved bridge sites retain clear approaches to existing trails',()=>{
 const sites=[['forest',6917,9750],['ancient',8720,2300]];
 for(const [id,x,y] of sites){
  const c=getRegionContent(id),paths=approvedCrossingPaths(id);
  assert.equal(paths.length,3);
  assert.equal(bridgeLayout(c).filter(b=>Math.hypot(b.x-x,b.y-y)<2).length,1,id+' approved site');
  const old=regionRoads(c).filter(r=>!r.id.startsWith('aur218-'));
  for(const path of paths){
   for(let j=1;j<path.points.length;j++){
    const [a,b]=[path.points[j-1],path.points[j]],steps=Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/8);
    for(let i=0;i<=steps;i++){
     const px=a.x+(b.x-a.x)*i/steps,py=a.y+(b.y-a.y)*i/steps;
     assert.ok(worldWalkable(c,px,py,12),path.id+' obstruction at '+px.toFixed(1)+','+py.toFixed(1));
    }
   }
   if(path.id.endsWith('-west')||path.id.endsWith('-east')){
    const end=path.points[path.id.endsWith('-west')?0:path.points.length-1];
    assert.ok(old.some(r=>distanceToSegment(end,r.from,r.to)<=r.width/2),path.id+' joins old path');
   }
  }
 }
 for(const id of ['north','desert'])assert.deepEqual(approvedCrossingPaths(id),[]);
});

test('North: all four old approaches and camp 072 use one wider, walkable river crossing',()=>{
 const c=getRegionContent('north'),roads=regionRoads(c),x=8125,y=8175;
 const crossings=bridgeLayout(c).filter(b=>Math.hypot(b.x-x,b.y-y)<380);
 assert.equal(crossings.length,1);
 const [b]=crossings;
 assert.ok(b.halfDeck>=100,'snow bridge has a genuinely wider deck');
 assert.ok(Math.hypot(b.x-x,b.y-y)<35,'the bridge stays at the reported junction');
 const trunk=roads.find(r=>r.id==='north-unified-crossing');
 for(const id of ['north-road-1','north-road-2','north-road-3','north-basin-trail']){
  const local=roads.filter(r=>r.id===id&&r.from.x>=7730&&r.to.x<=8530&&r.from.y>7350&&r.to.y<9050);
  assert.ok(local.some(r=>r.to===trunk.from),id+' joins west bank');
  assert.ok(local.some(r=>r.from===trunk.to),id+' joins east bank');
  assert.ok(local.every(r=>Math.max(r.from.x,r.to.x)<=trunk.from.x||Math.min(r.from.x,r.to.x)>=trunk.to.x),id+' does not continue past a shared junction');
 }
 for(const v of [0,-54,54])for(let u=-b.halfLength;u<=b.halfLength;u+=6){
  const p=bridgePoint(b,u,v);
  assert.equal(riverBlocked(c,p.x,p.y,18),false,'a continuous usable deck lane');
 }
 const branch=roads.filter(r=>r.id==='north-unified-bank-link');
 assert.ok(branch.some(r=>r.to===trunk.to));
 assert.deepEqual(branch[0].from,roads.find(r=>r.id==='aur205-north-spot-072').from);
});
