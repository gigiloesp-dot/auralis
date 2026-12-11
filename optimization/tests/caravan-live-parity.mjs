import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const src=process.env.AURALIS_TEST_SOURCE;
if(!src)throw Error('Explicit isolated test source required');
const root=pathToFileURL(resolve(src)+'/');
const {createPartyCaravanDesk}=await import(new URL('server/partyCaravanDesk.mjs',root));
const {partyKey}=await import(new URL('server/playerParty.mjs',root));
const runtime=flag=>{
 process.env.AURALIS_CARAVAN_LOOKUP_TEST=flag?'1':'0';
 return import(new URL('server/partyCaravanRuntime.mjs?variant='+Number(flag),root));
};
const baseline=(await runtime(false)).createPartyCaravanRuntime;
const candidate=(await runtime(true)).createPartyCaravanRuntime;
const bracket='35-39';
const begin=Date.UTC(2026,11,11,14,0);
const routeRun=(make,route)=>{
 let now=begin-13*60_000, reads=0;
 const people=Object.freeze([{username:'fixture-lead'},{username:'fixture-guest'}]);
 const slot=1,registrar={x:1000,y:1000};
 const heroes=people.map((_,i)=>({name:'Fixture'+i,level:36,hp:100,region:'ancient',x:1000+i,y:1000}));
 const actors=new Map(people.map((a,i)=>[a,{account:a,name:heroes[i].name,slot,hp:100,area:'ancient',x:1000+i,y:1000}]));
 const world={partyPlayer(a,s){return s===slot?actors.get(a)??null:null;}};
 const accounts={slots(a){reads++;const i=people.indexOf(a);assert.ok(i>=0);return [heroes[i]];}};
 const party={view:a=>({leader:a===people[0],members:people}),peers:()=>[...actors.values()]};
 const desk=createPartyCaravanDesk({accounts,world,party,registrar,enabled:true,clock:()=>now});
 const trace=[],attempts=new Map(),paid=[];
 const rt=make({desk,registrar,enabled:true,clock:()=>now,random:()=>0.8,award:r=>{
  const n=(attempts.get(r.rewardId)??0)+1;attempts.set(r.rewardId,n);
  if(n===1&&r.username===people[0].username)return {ok:false};
  paid.push(r);return {ok:true};
 }});
 for(const a of people)assert.equal(rt.area(heroes[people.indexOf(a)],a,slot,{combat:true}),null);
 const unrelated=reads;reads=0;
 assert.equal(desk.register(people[1],route).reason,'leader');
 assert.equal(desk.register(people[0],route).ok,true);
 const enter=(a,i)=>rt.travel(heroes[i],actors.get(a),{type:'party_caravan_enter',bracket},a,slot,{});
 assert.equal(enter(people[0],0).ok,false);
 now=begin-120000;rt.tick();
 const previous=people.map(enter);assert.ok(previous.every(x=>x.ok));
 const runId=previous[0].character.partyCaravanSession.instanceId;
 const area=previous[0].destination.region;
 assert.equal(previous[1].destination.region,area);
 assert.notDeepEqual(previous[0].destination,previous[1].destination);
 const deniedActor={username:'fixture-outsider'};
 // Private-area read and combat aren't granted by the candidate's gate.
 const outsiderDesk={lookup:()=>({run:null,key:partyKey(deniedActor,slot)})};
 assert.equal(make({desk:outsiderDesk,clock:()=>now}).area(previous[0].character,deniedActor,slot,{combat:true}),null);
 for(const [i,a] of people.entries()){
  Object.assign(heroes[i],previous[i].character);
  Object.assign(actors.get(a),previous[i].destination,{area});
  assert.equal(rt.area(heroes[i],a,slot,{combat:true}),null);
  assert.equal(rt.status(a,slot,heroes[i],actors.get(a)).status,'waiting');
 }
 now=begin;
 const phases=new Set(),seenAmbushes=new Set();let rounds=0,killCount=0,repairCount=0,barriers=0;
 while(rounds++<1600){
  const [a,b]=people,pose=actors.get(a),status=rt.status(a,slot,heroes[0],pose);
  phases.add(status.status);
  if(status.status==='delivered'){
   trace.push([status.status,status.cargo,status.rating,status.serverTime-begin]);break;
  }
  assert.notEqual(status.status,'failed');
  const review=rt.area(heroes[0],a,slot,{combat:true});
  assert.equal(review.id,area);
  for(const p of actors.values())Object.assign(p,status.point);
  if(status.status==='ambush'&&!seenAmbushes.has(status.checkpoint)){
   seenAmbushes.add(status.checkpoint);now+=2000;
   const fresh=rt.status(a,slot,heroes[0],pose);
   trace.push([fresh.status,fresh.checkpoint,fresh.cargo,fresh.threats.map(t=>t.id)]);
   assert.equal(rt.record(a,slot,heroes[0],{id:'unknown'}),false);
   for(const t of fresh.threats){assert.equal(rt.record(b,slot,heroes[1],t),true);killCount++;}
  }else if(status.mayRepair){
   assert.equal(rt.action(a,slot,heroes[0],pose,'repair').ok,true);repairCount++;
  }else if(status.mayClear){
   assert.equal(rt.action(a,slot,heroes[0],pose,'clear').ok,true);barriers++;
  }
  for(const [i,p] of people.entries())rt.advance(p,slot,heroes[i],actors.get(p));
  now+=1000;
 }
 assert.equal(trace.at(-1)?.[0],'delivered');
 for(const [i,a] of people.entries()){
  rt.advance(a,slot,heroes[i],actors.get(a));
  const result=rt.travel(heroes[i],actors.get(a),{type:'party_caravan_exit'},a,slot,{});
  assert.equal(result.ok,true);assert.equal(result.destination.region,'ancient');assert.equal(result.character.partyCaravanSession,null);
 }
 rt.tick();rt.tick();rt.tick();
 assert.deepEqual([...attempts.values()].sort(),[1,2]);
 assert.equal(new Set(paid.map(x=>x.rewardId)).size,2);
 assert.equal(paid.length,2);
 assert.ok(paid.every(x=>x.reward.gold===140000&&x.reward.potions===8));
 return {unrelated,activeReads:reads,trace,phases:[...phases],killCount,repairCount,barriers,rounds,paid,counts:[...attempts.values()].sort()};
};
for(const route of ['gorge','road']){
 const {unrelated:b,...base}=routeRun(baseline,route),{unrelated:c,...next}=routeRun(candidate,route);
 assert.deepEqual(next,base);assert.equal(b,2);assert.equal(c,0);
 console.log(JSON.stringify({route,accountLookupsOutside:[b,c],activeAccountLookups:base.activeReads,phases:base.phases,simulatedSeconds:base.rounds,kills:base.killCount,repairs:base.repairCount,blockades:base.barriers,uniquePayouts:base.paid.length}));
}
