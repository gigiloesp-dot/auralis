import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {once} from 'node:events';
import http from 'node:http';
import {createCoordinator} from './coordinator.mjs';

const fixture=resolve(process.env.AURALIS_CHANNEL_CLOCK_FIXTURE||'');
const load=p=>import(pathToFileURL(resolve(fixture,p)));
const spot={x:9588,y:13713};
const target='forest-starter-wolves-hunt-1-mob-3';
const monster=m=>m.field.find(r=>Array.isArray(r)?r[0]===target:r.id===target);
const hp=m=>m?.[3]??m?.hp;
const generation=m=>m?.[5]??m?.life;
const password='synthetic handoff-only password';

async function setup(t,opts={}){
 const [{createAccounts},{createCharacter}]=await Promise.all([load('server/accounts.mjs'),load('game/js/characters/Character.js')]);
 const dataDir=await mkdtemp(join(tmpdir(),'auralis-bridge-lab-'));
 t.after(()=>rm(dataDir,{recursive:true,force:true}));
 const accounts=createAccounts({dataDir}),sessions={};
 for(const [username,gold] of [['TransferFighter',120],['DestinationScout',51],['SpareScout',0]]){
  const token=(await accounts.register({username,password})).token;
  accounts.putSlot(accounts.authenticate(token),1,{version:3,...createCharacter({name:username,classId:'warrior',level:56,stats:{strength:500},gold,...spot})});
  sessions[username]=token;
 }
 const gate=await createCoordinator({fixture,accounts,...opts});t.after(()=>gate.close());
 const server=http.createServer(async(req,res)=>{
  try{
   const body=[];let size=0;
   for await(const chunk of req){size+=chunk.length;if(size>4096)throw Error('Oversized test command');body.push(chunk);}
   const data=JSON.parse(Buffer.concat(body)),session=req.headers.authorization;
   const call={'/join':()=>gate.join(session,data.slot,data.channel),'/presence':()=>gate.presence(session,data.epoch,data.cmd),'/switch':()=>gate.transfer(session,data.epoch,data.to,data.id),'/recover':()=>gate.recover(session,data.epoch,data.to,data.id)}[req.url];
   const answer=call?await call():{ok:false,reason:'unknown'};
   res.setHeader('content-type','application/json');res.end(JSON.stringify(answer));
  }catch{res.statusCode=500;res.end('{}');}
 });
 server.listen(0,'127.0.0.1');await once(server,'listening');
 t.after(async()=>{server.closeAllConnections();server.close();await once(server,'close');});
 async function invoke(who,path,body){
  const r=await fetch('http://127.0.0.1:'+server.address().port+path,{method:'POST',headers:{authorization:sessions[who],'content-type':'application/json'},body:JSON.stringify(body)});
  assert.equal(r.status,200);return r.json();
 }
 return {gate,invoke,accounts,sessions,dataDir,createAccounts};
}

test('real child-to-child handoff through a single LAN57 account owner', {timeout:30000}, async t=>{
 const {gate,invoke,accounts,sessions,dataDir,createAccounts}=await setup(t);
 const a='TransferFighter',b='DestinationScout';
 const stats=await gate.stats();
 assert.equal(new Set(stats.filter(c=>c.worker).map(c=>c.worker.pid)).size,3);
 assert.deepEqual(stats.slice(3).map(c=>c.worker),[null,null]);
 let one=(await invoke(a,'/join',{channel:'CH-1',slot:1})).owner;
 let two=(await invoke(b,'/join',{channel:'CH-2',slot:1})).owner;
 assert.ok(one&&two);
 let seq=0,bs=0;
 const scene=(who,owner,extra={},visit='10234-a',step=++seq)=>invoke(who,'/presence',{epoch:owner.token,cmd:{x:spot.x,y:spot.y,area:'forest',visit,seq:step,...extra}});
 const initial=await scene(a,one);
 const beginning=await scene(b,two,{},'10234-b',++bs);
 assert.ok(initial.ok&&beginning.ok);
 const before=hp(monster(beginning));assert.ok(before>0);
 const strike={target,life:generation(monster(initial)),id:1,facing:0};
 assert.ok((await scene(a,one,{strike})).combat?.ok);
 const account=accounts.authenticate(sessions[a]);
 const reward=()=>accounts.pendingFieldRewards(account,1).filter(r=>r.monster===target);
 const deadline=Date.now()+2500;
 while(!reward().length&&Date.now()<deadline)await delay(50);
 assert.equal(reward().length,1,'coordinator stored the kill before any more gameplay HTTP');
 // If the pump owns the actor while it acknowledges the receipt, wait for that exact bounded operation.
 let killed;
 do{killed=await scene(a,one);if(!killed.ok)await delay(30);}while(killed.reason==='busy'&&Date.now()<deadline);
 assert.equal(hp(monster(killed)),0);
 assert.equal(hp(monster(await scene(b,two,{},'10234-b',++bs))),before);
 const receipts=reward();
 assert.equal(receipts.length,1);assert.ok(receipts[0].gold>0);
 const operation={epoch:one.token,to:'CH-2',id:'lost-reply-1'};
 assert.equal((await invoke(a,'/switch',operation)).reason,'combat');
 // Keep this test's actor and distinct destination leased while combat ends.
 await delay(4200);
 const moved=await invoke(a,'/switch',operation);
 assert.ok(moved.ok,JSON.stringify(moved));
 assert.equal(moved.owner.channel,'CH-2');
 assert.deepEqual(await invoke(a,'/switch',operation),moved);
 assert.equal((await scene(a,one)).reason,'staleBinding');
 const arrival=await scene(a,moved.owner,{},'10235-a');
 assert.ok(arrival.ok&&arrival.players.includes(b));
 assert.equal(hp(monster(arrival)),before);
 const after=await gate.stats();
 assert.equal(after[0].worker.active,0);assert.equal(after[1].worker.active,2);
 const again=createAccounts({dataDir});
 const token=(await again.login({username:a,password})).token;
 const saved=again.slots(again.authenticate(token))[0];
 assert.equal(saved.gold,120+receipts[0].gold);
 assert.equal(saved.inventory.length,accounts.slots(account)[0].inventory.length);
 assert.equal(again.pendingFieldRewards(again.authenticate(token),1).length,0);
 await gate.stop('CH-1');
 assert.ok((await scene(a,moved.owner,{},'10235-a')).ok);
 assert.equal((await gate.stats())[1].worker.pid,stats[1].worker.pid);
 const recovery={epoch:moved.owner.token,to:'CH-3',id:'worker-recovery-1'};
 assert.equal((await invoke(a,'/recover',recovery)).reason,'unavailable','cannot recover while the owner still runs');
 await gate.stop('CH-2');
 const reopened=await invoke(a,'/recover',recovery);assert.ok(reopened.ok,JSON.stringify(reopened));
 assert.deepEqual(await invoke(a,'/recover',recovery),reopened);
 assert.equal((await scene(a,moved.owner,{},'10235-a')).reason,'staleBinding');
 assert.ok((await scene(a,reopened.owner,{},'10236-a')).ok);
 assert.equal(accounts.slots(account)[0].gold,120+receipts[0].gold);
});

for(const point of ['saved','detached']){
 test('crash at '+point+' fails closed; other simulation and shared save survive', {timeout:30000}, async t=>{
  const {gate,invoke,sessions,accounts}=await setup(t,{phase:async(when,{from,dest})=>{
   if(when===point)await (when==='saved'?from:dest).stop();
  }});
  const a='TransferFighter',b='SpareScout';
  const one=(await invoke(a,'/join',{channel:'CH-1',slot:1})).owner,
   three=(await invoke(b,'/join',{channel:'CH-3',slot:1})).owner;
  assert.ok(one&&three);
  const c={x:spot.x,y:spot.y,area:'forest',visit:'1234-abcd',seq:1};
  const command={epoch:one.token,to:'CH-2',id:'crash-'+point};
  const failed=await invoke(a,'/switch',command);
  assert.equal(failed.ok,false);
  assert.equal((await invoke(a,'/switch',command)).ok,false);
  assert.equal((await invoke(a,'/join',{channel:'CH-3',slot:1})).reason,'alreadyBound');
  const current=await gate.stats();
  assert.equal(current[0].worker?.active??0,0);
  assert.equal(current[1].worker?.active??0,0);
  assert.equal(current[2].worker.active,1);
  assert.ok((await invoke(b,'/presence',{epoch:three.token,cmd:c})).ok);
  assert.equal((await invoke(a,'/presence',{epoch:one.token,cmd:c})).ok,false);
  assert.equal(accounts.slots(accounts.authenticate(sessions[a]))[0].gold,120);
 });
}

test('retry after an ambiguous activation reply does not recreate or duplicate the destination actor', {timeout:30000},async t=>{
 let hits=0;
 const {gate,invoke}=await setup(t,{phase:async when=>{
  if(when==='activated'&&++hits===1)throw Error('simulated lost worker response before delivery');
 }});
 const a='TransferFighter',one=(await invoke(a,'/join',{channel:'CH-1',slot:1})).owner;
 assert.ok(one);
 const command={epoch:one.token,to:'CH-2',id:'ambiguous-activation'};
 assert.equal((await invoke(a,'/switch',command)).reason,'unavailable');
 let state=await gate.stats();
 assert.equal(state[0].worker.active,0);assert.equal(state[1].worker.active,1);
 const resumed=await invoke(a,'/switch',command);
 assert.ok(resumed.ok);
 assert.deepEqual(await invoke(a,'/switch',command),resumed);
 state=await gate.stats();
 assert.equal(state[0].worker.active,0);assert.equal(state[1].worker.active,1);
 const c={x:spot.x,y:spot.y,area:'forest',visit:'1234-abcd',seq:1};
 assert.ok((await invoke(a,'/presence',{epoch:resumed.owner.token,cmd:c})).ok);
 assert.equal((await invoke(a,'/presence',{epoch:one.token,cmd:c})).reason,'staleBinding');
});
