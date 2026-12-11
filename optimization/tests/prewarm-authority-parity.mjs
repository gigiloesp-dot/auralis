import assert from 'node:assert/strict';
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
import {chmodSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const src=process.env.AURALIS_TEST_SOURCE;
if(!src)throw Error('Explicit isolated test source required');
const root=pathToFileURL(resolve(src)+'/');
const [{getRegionContent},{monsterDescriptors},{monsterKind},{createSharedMonsters},{collectPublicHomes}]=await Promise.all([
 'game/js/world/regionContent.js','game/js/monsters/MonsterStream.js','game/js/monsters/monsters.js','server/sharedMonsters.mjs','server/publicHomeWorkers.mjs'
].map(p=>import(new URL(p,root))));
const ids=['forest','north','ancient','desert'],areas=ids.map(getRegionContent);
const fixture=mkdtempSync(join(tmpdir(),'auralis-prewarm-parity-'));
chmodSync(fixture,0o700);
let t=500000;
try{
 const expected=[],records=[];
 for(const a of areas){
  const bosses=monsterDescriptors(a).filter(p=>monsterKind(p,a.region||p.region).bossType==='world');
  assert.ok(bosses.length>0);
  for(const [i,p] of bosses.slice(0,2).entries()){
   const dead=!!i||bosses.length===1,killedLife=2+i;
   records.push({key:a.id+':'+p.id,deadline:t+(dead?15000:-1000),killedLife});
   expected.push({a,id:p.id,initialLife:killedLife+Number(!dead),initialDead:dead});
  }
 }
 const file=join(fixture,'bosses.json');
 writeFileSync(file,JSON.stringify({version:1,records}),{mode:0o600,flag:'wx'});
 const create=()=>createSharedMonsters({now:()=>t,worldBossFile:file,snapshotGrid:true});
 const plain=create(),serial=create(),workers=create(),bounds=a=>({x:a.width/2,y:a.height/2,radius:Math.hypot(a.width,a.height)});
 const serialCounts=await serial.prewarmPublicAreas(areas);
 const workerHomes=await collectPublicHomes(ids);
 const workerCounts=await workers.prewarmPublicAreas(areas,{homesByRegion:workerHomes});
 assert.deepEqual(workerCounts.map(x=>x.actors),serialCounts.map(x=>x.actors));
 for(const a of areas){
  assert.deepEqual(serial.peekView(a,bounds(a)),[]);assert.deepEqual(workers.peekView(a,bounds(a)),[]);
 }
 let compared=0;
 for(const a of areas){
  for(const m of [plain,serial,workers])m.activate(a);
  const control=plain.peekView(a,bounds(a));
  assert.equal(control.length,monsterDescriptors(a).length);
  assert.deepEqual(serial.peekView(a,bounds(a)),control);
  assert.deepEqual(workers.peekView(a,bounds(a)),control);
  compared+=control.length;
 }
 for(const {a,id,initialLife,initialDead} of expected){
  for(const m of [plain,serial,workers]){
   const boss=m.inspect(a,id);
   assert.equal(boss.life,initialLife);assert.equal(!boss.hp,initialDead);
  }
 }
 t+=16000;
 for(const {a,id,initialLife,initialDead} of expected){
  const b=plain.inspect(a,id);assert.ok(b.hp>0);
  assert.equal(b.life,initialLife+Number(initialDead));
  assert.deepEqual(serial.inspect(a,id),b);assert.deepEqual(workers.inspect(a,id),b);
 }
 console.log(JSON.stringify({areas:areas.length,actorsCompared:compared,preparedActorsNotVisible:true,persistedWorldBossCases:expected.length,variants:['lazy','serial','workers']}));
}finally{rmSync(fixture,{recursive:true,force:true});}
