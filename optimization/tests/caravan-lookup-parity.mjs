import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dir=process.env.AURALIS_TEST_SOURCE;
if(!dir)throw Error('Explicit isolated test source required');
const root=pathToFileURL(resolve(dir)+'/');
const modulePath='server/partyCaravanRuntime.mjs';
delete process.env.AURALIS_CARAVAN_LOOKUP_TEST;
const {createPartyCaravanRuntime:base}=await import(new URL(modulePath+'?base',root));
process.env.AURALIS_CARAVAN_LOOKUP_TEST='1';
const {createPartyCaravanRuntime:fast}=await import(new URL(modulePath+'?fast',root));
const {buildPartyCaravanCourse}=await import(new URL('game/js/world/partyCaravanCourse.js',root));
const actor={username:'fixture-member'},slot=1,instanceId='ac'.repeat(16);
const key=actor.username+'\0'+slot,session={instanceId,route:'gorge',bracket:'35-39',startAt:1500};
const map=buildPartyCaravanCourse(session);assert.ok(map);
const registrar={x:1000,y:1000},hero={region:map.id,hp:100,partyCaravanSession:session,returnLocation:{region:'ancient',...registrar}};
function simulate(make){
 let at=1000,lookups=0,stage='registered';
 const actions=[],values=[];
 const run=()=>({id:instanceId,status:stage,point:map.entry,checkpoint:1,cargo:90,deadline:50000,repaired:false});
 const entry={startAt:1500,route:'gorge',bracket:'35-39',members:[{key,username:actor.username,slot,name:'Fixture'}]};
 const desk={lookup(a,s){assert.equal(a,actor);assert.equal(s,slot);lookups++;return {key,entry,run:run()};},get:()=>({canEnter:true}),tick(t){actions.push(['tick',t]);},
  service:{view:run,threats:()=>[{id:'test-monster',type:'fixture',level:35}],move:(...x)=>actions.push(['move',...x]),recordAuthorizedKill:(...x)=>(actions.push(['kill',...x]),{ok:true}),
   clearBlockade:(...x)=>(actions.push(['clear',...x]),{ok:true}),repair:(...x)=>(actions.push(['repair',...x]),{ok:true})}};
 const rt=make({desk,registrar,enabled:true,clock:()=>at,award:r=>(actions.push(['award',r]),{ok:true}),random:()=>0.8});
 for(const h of [null,{region:'forest',hp:100},{region:'ancient',hp:100,partyCaravanSession:session}, {...hero,partyCaravanSession:{instanceId:'be'.repeat(16)}}]){
  const pose={area:h?.region,...map.entry};values.push(rt.area(h,actor,slot),rt.area(h,actor,slot,{combat:true}),rt.status(actor,slot,h,pose),rt.record(actor,slot,h,{id:'fixture'}),rt.action(actor,slot,h,pose,'clear'));rt.advance(actor,slot,h,pose);
 }
 const unrelated=lookups;lookups=0;
 const p={area:map.id,...map.entry};
 values.push(rt.travel({region:'ancient',hp:100},{area:'ancient',...registrar},{type:'party_caravan_enter',bracket:'35-39'},actor,slot,{}));
 values.push(rt.area(hero,actor,slot,{combat:true}),rt.area(hero,actor,slot),rt.status(actor,slot,hero,p),rt.action(actor,slot,hero,p,'clear'));
 at=1600;for(const s of ['moving','ambush','checkpoint','blockade','delivered']){
  stage=s;values.push(rt.area(hero,actor,slot,{combat:true}),rt.status(actor,slot,hero,p),rt.record(actor,slot,hero,{id:'fixture'}),rt.action(actor,slot,hero,p,s==='checkpoint'?'repair':'clear'));
  rt.advance(actor,slot,hero,p);
 }
 rt.tick();
 values.push(rt.travel(hero,{area:map.id,...map.exit},{type:'party_caravan_exit'},actor,slot,{}));
 return {values,actions,unrelated,active:lookups};
}
const b=simulate(base), c=simulate(fast);
assert.deepEqual(c.values,b.values);assert.deepEqual(c.actions,b.actions);
assert.equal(c.active,b.active);assert.equal(c.unrelated,0);assert.ok(b.unrelated>0);
console.log(JSON.stringify({comparedOutputs:b.values.length,comparedEffects:b.actions.length,unrelatedLookups:[b.unrelated,c.unrelated],activeLookups:b.active}));
