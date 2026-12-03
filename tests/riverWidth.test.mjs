import test from 'node:test';
import assert from 'node:assert/strict';
import {RELEASE21_DUNGEONS as DUNGEONS} from '../js/dungeons/dungeonData.js';
import {MONSTER_TYPES} from '../js/monsters/monsters.js';
import {movementProfile} from '../js/monsters/movementProfiles.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {CHUNK_SIZE,regionRoads,riverBlocked} from '../js/world/chunkGeometry.js';
import {bridgeLayout,channelHalfWidth,channelOutline,channelX,paintRegionalWater} from '../js/world/regionalBridges.js';

const regions=['forest','north','ancient'];
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-6,`${actual} ≠ ${expected}`);
const samples=(a,b)=>{const count=Math.max(1,Math.ceil(Math.hypot(a.x-b.x,a.y-b.y)/12));return Array.from({length:count+1},(_,i)=>({x:a.x+(b.x-a.x)*i/count,y:a.y+(b.y-a.y)*i/count}));};

for(const id of regions)test(id+': wide rivers vary continuously from end to end, including between bridges',()=>{
 const c=getRegionContent(id),bs=bridgeLayout(c),ys=Array.from({length:Math.floor(c.height/10)+1},(_,i)=>i*10),w=ys.map(y=>channelHalfWidth(c,y));
 const base=c.river.halfWidth??24;
 assert.ok(Math.min(...w)>=1.95*base&&Math.max(...w)-Math.min(...w)>base);
 assert.ok(Math.abs(w.reduce((a,b)=>a+b)/w.length-3*base)<2);
 for(let i=1;i<w.length;i++)assert.ok(Math.abs(w[i]-w[i-1])<2,'banks vary smoothly');
 assert.ok(ys.some((y,i)=>bs.every(b=>Math.abs(y-b.y)>375)&&w[i]>3.4*base),'remote pools are wider than the crossings');
 const crossings=bs.map(b=>b.y).sort((a,b)=>a-b);
 assert.ok(crossings.some((y,i)=>i>0&&y-crossings[i-1]>750&&Math.abs(channelHalfWidth(c,(y+crossings[i-1])/2)-3*base)>1),'water also varies between distant crossings');
 for(const b of bs)near(channelHalfWidth(c,b.y),3*base);
});

for(const [id,y] of [['forest',3744],['north',4832],['ancient',5280]])test(id+': visible water, both map outlines and off-road collision use the same banks',()=>{
 const c=getRegionContent(id),x=channelX(c,y),half=channelHalfWidth(c,y);
 // Fullscreen samples global rows at step 40; minimap samples its
 // visible local window at step 32. Anchor both at a known row.
 for(const step of [32,40]){
  const outline=channelOutline(c,y-step*2,y+step*2,step,8),edges=outline.filter(p=>p.y===y);
  assert.equal(edges.length,2);near(edges[0].x,x-half);near(edges[1].x,x+half);
 }
 const chunk={x:Math.floor(x/CHUNK_SIZE)*CHUNK_SIZE,y:Math.floor(y/CHUNK_SIZE)*CHUNK_SIZE,width:CHUNK_SIZE,height:CHUNK_SIZE};
 const fills=[],g={};for(const fn of ['fillStyle','lineStyle','strokePoints','fillEllipse'])g[fn]=()=>g;
 g.fillPoints=points=>{fills.push(points);return g;};
 assert.ok(paintRegionalWater(g,c,chunk));
 const painted=fills[2].filter(p=>p.y+chunk.y===y);assert.equal(painted.length,2);
 near(painted[0].x+chunk.x,x-half);near(painted[1].x+chunk.x,x+half);
 for(const sign of [-1,1]){
  assert.ok(riverBlocked(c,x+sign*(half-1),y,0));
  assert.ok(riverBlocked(c,x+sign*(half+10),y,12),'hero radius keeps feet outside the bank');
  assert.ok(!riverBlocked(c,x+sign*(half+13),y,12));
 }
});

test('expanded water keeps the existing crossings, camp approaches and world anchors usable',()=>{
 for(const id of [...regions,'desert']){
  const c=getRegionContent(id),anchors=[c.spawn,...c.npcs,...c.towns.map(t=>t.spawn??t),...c.portals,...c.receivers,...c.bosses,...c.camps,...c.camps.flatMap(camp=>camp.spawns),...c.settlementHouses,...DUNGEONS.filter(d=>d.region===id)];
  for(const a of anchors){
   const type=MONSTER_TYPES[a.type],r=type?movementProfile(type).collisionRadius:18;
   assert.ok(!riverBlocked(c,a.x,a.y,r),a.id??id+' spawn');
  }
  for(const road of regionRoads(c)){
   if(id==='desert')continue; // Existing oasis crossing rules are unchanged.
   for(const p of samples(road.from,road.to)){
    assert.ok(!riverBlocked(c,p.x,p.y,12),road.id);
    if(road.id==='aur205-forest-spot-064')assert.ok(Math.abs(p.x-channelX(c,p.y))>=channelHalfWidth(c,p.y)+18,'the shoreline trail has a dry full-width shoulder');
   }
  }
 }
 const desert=getRegionContent('desert'),[oasis]=bridgeLayout(desert);
 near(channelHalfWidth(desert,oasis.y),72);
 near(channelHalfWidth(desert,oasis.y+378),0);near(channelHalfWidth(desert,oasis.y-378),0);
});
