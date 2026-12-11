import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {getRegionContent} from './tuple-field/game/js/world/regionContent.js';
import {createSharedMonsters} from './tuple-field/server/sharedMonsters.mjs';
import {unpackFieldTuples} from './tuple-field/game/js/fieldTupleWire.js';
const parse=x=>JSON.parse(JSON.stringify(x));
let now=1_000_000;
const area=getRegionContent('forest'),pose={x:9552,y:13720};
const monsters=createSharedMonsters({now:()=>now,snapshotGrid:true});
monsters.activate(area);
const nearby=monsters.actors(area,pose,950).filter(m=>m.hp>0&&!m.kind.boss);
assert.ok(nearby.length>12);
const expected=()=>monsters.peekView(area,pose),wire=()=>monsters.peekView(area,pose,true);
const check=()=>{const plain=parse(expected()),packed=parse(wire());
 assert.deepEqual(unpackFieldTuples({fieldTupleVersion:1,field:packed}),plain);
 const p=monsters.prepareView(area,pose);
 assert.deepEqual(unpackFieldTuples({fieldTupleVersion:1,field:parse(monsters.snapshotView(p,true))}),parse(monsters.snapshotView(p)));
 return plain;};
const initial=check(),one=nearby[0];
assert.ok(wire().every(Array.isArray));
one.x+=.125;one.y-=.25;
assert.equal(check().find(x=>x.id===one.id).x,initial.find(x=>x.id===one.id).x+.125);
function enrich(m){m.melee={at:now,heading:Math.PI};
 m.windup={x:m.x,y:m.y};
 m.bossProjectiles=[{id:'p',x:m.x,y:m.y,vx:40,vy:20,until:now+900}];
 m.abilityVisuals={warnings:new Map([['w',{id:'w',releaseAt:now+800}]]),shots:new Map(),effects:[],phase:{phase:'sample',at:now}};}
enrich(one);now+=19;check();now+=31;
const rich=check().find(x=>x.id===one.id);
assert.equal(rich.melee.age,50);assert.equal(rich.projectiles[0].remainingMs,850);assert.equal(rich.abilityWarnings[0].remaining,750);assert.equal(rich.abilityPhase.age,50);
assert.deepEqual(parse(wire()).find(x=>x.id===one.id),rich);
assert.ok(monsters.guardKill(area,one));
const dead=check().find(x=>x.id===one.id);
assert.equal(dead.hp,0);assert.equal(dead.melee,null);
now=dead.respawnAt;
assert.equal(monsters.inspect(area,one.id).life,1+dead.life);
assert.equal(check().find(x=>x.id===one.id).life,1+dead.life);
assert.deepEqual(unpackFieldTuples({field:initial}),initial);
assert.equal(unpackFieldTuples({fieldTupleVersion:2,field:[]}),undefined);
assert.equal(unpackFieldTuples({fieldTupleVersion:1,field:[['bad',0]]}),undefined);
// A later sample survives arbitrary omission; no baseline to consume/reset.
const ignored=wire();one.x+=.3;const later=wire();
assert.notDeepEqual(ignored,later);
assert.deepEqual(unpackFieldTuples({fieldTupleVersion:1,field:parse(later)}),parse(expected()));
console.log(JSON.stringify({kind:'gate',passed:true,rows:initial.length,motion:true,combatTimings:true,killRespawn:true,legacy:true,arbitraryLoss:true}));
if(!process.argv.includes('--bench'))process.exit(0);
const names=['id','x','y','hp','maxHp','life','respawnAt','returning','melee'];
const clockBase=now,positionBase=one.x;
const players=n=>Array.from({length:n},(_,i)=>({id:'player-'+i,appearanceRevision:1,hp:332,maxHp:420,x:700+i,y:380+i,motion:[[1,22,400,580],[2,19,400,580]],swing:null,special:null}));
for(const [layout,n,eventCount] of [['spread',5,0],['crowd',78,0],['combat',6,10]]){
 now=clockBase;
 for(let i=0;i<eventCount;i++)enrich(nearby[i]);
 const p=players(n),bench=(tuple,round)=>{
  const costs=[],decoder=[]; let bytes=0,sum=0,decodeSum=0;
  for(let i=0;i<750;i++){
   now=clockBase+Math.floor(i/2);one.x=positionBase+(i%13)*.0625;
   const t=performance.now(),field=monsters.peekView(area,pose,tuple);
   const payload={self:'observer',area:'forest',players:p,appearanceSeq:i,field,...(tuple?{fieldTupleVersion:1}:{}),loot:[],heroShots:[]};
   const serialized=JSON.stringify(payload),ms=performance.now()-t;
   const d=performance.now(),parsed=JSON.parse(serialized),decoded=unpackFieldTuples(parsed),decodeMs=performance.now()-d;
   assert.equal(decoded.length,field.length);
   if(i>=100){sum+=ms;decodeSum+=decodeMs;costs.push(ms);decoder.push(decodeMs);bytes+=Buffer.byteLength(serialized);}
  }
  const p95=x=>x.sort((a,b)=>a-b)[Math.floor(x.length*.95)];
  console.log(JSON.stringify({layout,tuple,round,rows:wire().length,frames:650,plainKeys:names.length,bytes,encodeMsSum:sum,encodeP95:p95(costs),decodeMsSum:decodeSum,decodeP95:p95(decoder)}));
 };
 for(let i=0;i<6;i++)for(const tuple of i%2?[true,false]:[false,true])bench(tuple,i);
}
