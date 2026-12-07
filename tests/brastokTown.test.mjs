import test from 'node:test';
import assert from 'node:assert/strict';
import {getRegionContent} from '../js/world/regionContent.js';
import {brastokPoint,BRASTOK_WALKS,BRASTOK_HEIGHT} from '../js/world/brastokTown.js';
import {brastokSpriteKey,BRASTOK_SPRITE_ART} from '../js/assets/capitalSpriteArt.js';
import {worldWalkable,regionRoads,describeChunk,CHUNK_SIZE} from '../js/world/chunkGeometry.js';
import {walkingSurfaceHeight,projectSurface,unprojectSurface} from '../js/world/surface.js';
import {NPCS} from '../js/npc/npcData.js';
import {capitalTownLife} from '../js/world/capitalTownLife.js';
import {npcTravelOptions,npcTravelDestination} from '../js/world/npcTravel.js';
const c=getRegionContent('north'),town=c.brastok;
const to=(a,b)=>brastokPoint(town,a,b);
const clear=(p,r=17)=>worldWalkable(c,p.x,p.y,r);
test('winter castle is replaced by the two-level town only in North',()=>{
 const styles=c.capitalProps.map(d=>d.decoration.style);
 assert.ok(!styles.includes('snow-hold')&&!styles.includes('timber'));
 assert.ok(styles.filter(x=>x==='brastok-house'||x==='brastok-bluehouse').length>=10);
 for(const id of ['hall','forge','arch','portal','steps','stall','pine','fire','rock'])assert.ok(styles.includes('brastok-'+id),id);
 for(const id of ['hall','forge','house','bluehouse'])assert.ok(BRASTOK_SPRITE_ART[brastokSpriteKey(id)].url.endsWith('brastok-'+id+'.webp'));
 for(const region of ['forest','ancient','desert'])assert.ok(!getRegionContent(region).brastok);
 for(const {obstacle,decoration} of c.capitalProps){
  assert.equal(describeChunk(c,Math.floor(decoration.x/CHUNK_SIZE),Math.floor(decoration.y/CHUNK_SIZE)).decorations.filter(d=>d.id===decoration.id).length,1);
  if(obstacle.r)assert.ok(!clear(obstacle,12),obstacle.id);
 }
});
test('existing road connects to the market; stairs and lane both reach the upper yard',()=>{
 const roads=regionRoads(c).filter(r=>r.id==='north-capital-approach'||r.id.startsWith('brastok-'));
 assert.ok(roads.length>24);
 for(const r of roads){
  const n=Math.max(2,Math.ceil(Math.hypot(r.to.x-r.from.x,r.to.y-r.from.y)/10));
  for(let i=0;i<=n;i++)assert.ok(clear({x:r.from.x+(r.to.x-r.from.x)*i/n,y:r.from.y+(r.to.y-r.from.y)*i/n}),r.id);
 }
 const height=p=>walkingSurfaceHeight(c,p.x,p.y);
 assert.equal(height(to(0,170)),0);
 assert.equal(height(to(66,-334)),BRASTOK_HEIGHT);
 for(const [a,b] of [...BRASTOK_WALKS.stairs,...BRASTOK_WALKS.lane]){
  const p=to(a,b),at=projectSurface(p.x,p.y,c),rec=unprojectSurface(at.x,at.y,c);
  assert.ok(Math.hypot(rec.x-p.x,rec.y-p.y)<1.9,[a,b]);
 }
});
test('the stone arch keeps the real travel rules, distance, arrival options and safe posts',()=>{
 const sender=NPCS.find(n=>n.id==='north-teleporter');
 assert.ok(sender.portalStructure);
 assert.deepEqual(c.npcs.find(n=>n.id===sender.id),sender);
 assert.ok(c.npcs.filter(n=>n.townId==='frostford').every(n=>clear(n)));
 assert.ok(clear(c.receivers.find(r=>r.home),18));
 const hero={region:'north',hp:100,...to(342,36)};
 const links=npcTravelOptions(hero,sender);
 assert.deepEqual(links.map(r=>r.id),['receiver-forest-riverhaven','receiver-north-ash-south','receiver-north-ash-north','receiver-ancient-dawncamp']);
 for(const r of links)assert.ok(npcTravelDestination(hero,sender.id,r.id).ok,r.id);
 assert.equal(npcTravelDestination({...hero,...to(0,0)},sender.id,links[0].id).reason,'invalid');
 assert.equal(npcTravelDestination({...hero,hp:0},sender.id,links[0].id).reason,'invalid');
 const life=capitalTownLife(c);assert.ok(life.walkers>=2&&life.residents.length===4&&!life.castleLoop);
});
