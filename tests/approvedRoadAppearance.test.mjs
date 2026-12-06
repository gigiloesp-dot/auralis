import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ROAD_ART_KEY,ROAD_STYLES,roadDisplayWidth,roadRadiusAt} from '../js/world/render/RoadAppearance.js';
import {ASSET_MANIFEST} from '../js/assets/manifest.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {regionRoads} from '../js/world/chunkGeometry.js';
import {bridgeLayout} from '../js/world/regionalBridges.js';

test('approved swatches and visual widths for all four maps, without mutating routing geometry',()=>{
 assert.deepEqual(Object.values(ROAD_STYLES).map(({road,trail})=>road+trail),['BB','BB','BA','BA']);
 const art=ASSET_MANIFEST.world[ROAD_ART_KEY];assert.equal(art.type,'image');
 assert.equal(readFileSync(new URL('../'+art.url,import.meta.url),{encoding:'ascii'}).slice(8,12),'WEBP');
 for(const id of Object.keys(ROAD_STYLES)){
  const content=getRegionContent(id),roads=regionRoads(content),snapshot=structuredClone(roads);
  assert.ok(roads.some(r=>r.accessTrail)&&roads.some(r=>!r.secondary&&!r.accessTrail));
  for(const r of roads)assert.ok(Math.abs(roadDisplayWidth(r)/r.width-(r.secondary||r.accessTrail?1.4:1.2))<1e-10);
  assert.deepEqual(roads,snapshot);
 }
});

test('both approach shoulders taper smoothly near each deck without altering bridges',()=>{
 for(const id of Object.keys(ROAD_STYLES)){
  const content=getRegionContent(id);
  for(const b of bridgeLayout(content))for(const side of [-1,1]){
   const r={width:2*b.halfDeck,secondary:false},at=d=>roadRadiusAt(r,b.x+b.ux*d*side,b.y+b.uy*d*side,[b]);
   assert.ok(at(b.halfLength)<b.halfDeck,b.id);
   assert.ok(Math.abs(at(b.halfLength+108)-roadDisplayWidth(r)/2)<=3.11,b.id);
   for(let d=b.halfLength;d<b.halfLength+108;d+=2)assert.ok(Math.abs(at(d+2)-at(d))<2.8,b.id);
  }
 }
});

test('turns follow tangents and T exits receive two curved shoulders without changing positions or widths',async()=>{
 const {buildRoadRoundPlan,paintedRoadPlan}=await import('../js/world/render/RoadCurves.js');
 const p=(x,y)=>({x,y}),r=(from,to,width=36,secondary=true)=>({from,to,width,secondary});
 const main=r(p(0,200),p(700,200),80,false),branch=r(p(300,200),p(300,300)),bend=r(p(300,300),p(400,300)),dead=r(p(600,280),p(620,380));
 const list=[main,branch,bend,dead],before=structuredClone(list),plan=buildRoadRoundPlan(list);
 assert.equal(plan.get(branch).fillets.length,2);
 assert.equal(plan.get(dead).fillets.length,0);
 const curves=plan.get(branch).curves;
 assert.ok(curves.length>=5);
 assert.equal(curves[0].from.x,300);
 assert.equal(curves.at(-1).to.y,300);
 assert.ok(curves[0].to.y-curves[0].from.y>(curves[0].to.x-curves[0].from.x)*4);
 assert.ok(curves.at(-1).to.x-curves.at(-1).from.x>(curves.at(-1).to.y-curves.at(-1).from.y)*4);
 assert.ok(curves.every(c=>c.from.x>=300&&c.from.y<=300&&c.width===36));
 assert.equal(paintedRoadPlan(list,list).length,list.length+curves.length,'round arc does not double-paint');
 assert.deepEqual(list,before,'physical route data is not changed');
 for(const id of Object.keys(ROAD_STYLES)){
  const roads=regionRoads(getRegionContent(id)),styled=buildRoadRoundPlan(roads),values=[...styled.values()];
  assert.ok(values.filter(x=>x.curves.length).length>20,id+' needs genuinely rounded turns');
  assert.ok(values.filter(x=>x.fillets.length).length>4,id+' needs genuinely curved turnoffs');
 }
});
