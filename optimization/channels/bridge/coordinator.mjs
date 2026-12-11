import {fork} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createChannelOwnerGate} from '../ownership/channel-owner-gate.mjs';

export const fail=reason=>({ok:false,reason});
async function worldProcess(fixture){
 const p=fork(new URL('./world-child.mjs',import.meta.url),[fixture],{
  serialization:'advanced',stdio:['ignore','inherit','inherit','ipc'],execArgv:[],env:{PATH:process.env.PATH,AURALIS_HANDOFF_LAB:'1'}
 });
 let serial=0,dead=false,exited=false;
 const waiting=new Map();
 function failed(){
  dead=true;
  for(const entry of waiting.values()){clearTimeout(entry.timer);entry.reject(Error('world unavailable'));}
  waiting.clear();
 }
 p.once('exit',()=>{exited=true;failed();});p.once('error',failed);p.once('disconnect',failed);
 try{
  await new Promise((ok,bad)=>{
   const timeout=setTimeout(()=>bad(Error('world startup timeout')),5000);
   p.once('message',m=>{clearTimeout(timeout);m.ready?ok():bad(Error('world handshake'));});
   p.once('exit',()=>{clearTimeout(timeout);bad(Error('world exit during startup'));});
   p.once('error',e=>{clearTimeout(timeout);bad(e);});
  });
 }catch(e){p.kill();throw e;}
 p.on('message',m=>{
  const w=waiting.get(m.id);if(!w)return;
  clearTimeout(w.timer);waiting.delete(m.id);
  if(m.error)w.reject(Error(m.error));else w.ok(m.result);
 });
 return {
  get alive(){return !dead&&p.connected;},get exited(){return exited;},pid:p.pid,
  async stop(){if(!dead&&p.connected){const exit=new Promise(ok=>p.once('exit',ok));p.kill('SIGKILL');await exit;}},
  async rpc(type,command){
   if(dead||!p.connected||waiting.size>=64)throw Error('world unavailable');
   const id=++serial;
   return new Promise((ok,reject)=>{
    const timer=setTimeout(()=>{waiting.delete(id);reject(Error('uncertain world reply'));},6500);
    waiting.set(id,{ok,reject,timer});
    p.send({id,type,...command},err=>{if(err&&waiting.delete(id)){clearTimeout(timer);reject(err);}});
   });
  }
 };
}
const route=claim=>({key:claim.account,epoch:claim.token,slot:claim.slot});
const claimFrom=b=>({account:b.accountKey,slot:b.slot,token:b.token,channel:b.channel});

export async function createCoordinator({fixture,accounts,capacity=2,phase=async()=>{}}){
 if(process.env.AURALIS_HANDOFF_LAB!=='1')throw Error('Coordinator runs only in handoff lab');
 const {applyFieldProgress}=await import(pathToFileURL(resolve(fixture,'game/js/systems/fieldProgress.js')));
 const gate=createChannelOwnerGate({capacity,activeMs:60_000}),workers=new Map(),assignments=new Map(),sessions=new Map(),inflight=new Set(),lastTransfer=new Map();
 let pumping=false,closed=false;
 try{for(const ch of gate.status().channels)if(ch.enabled)workers.set(ch.id,await worldProcess(fixture));}
 catch(error){await Promise.all([...workers.values()].map(w=>w.stop()));throw error;}

 function context(session){
  const handle=accounts.authenticate(session);
  return handle?{handle,key:handle.username}:null;
 }
 function queue(handle,slot,receipts){
  for(const receipt of receipts??[])accounts.queueFieldReward(handle,slot,receipt);
 }
 function materialize(handle,slot,pose){
  const hero=accounts.slots(handle)[slot-1],revision=accounts.fieldVersions(handle)[slot-1];
  if(!hero)throw Error('Character disappeared');
  const character=pose?.area===hero.region?{...hero,x:pose.x,y:pose.y}:hero;
  return accounts.putFieldSlot(handle,slot,{character,revision,transaction:'world-'+randomUUID()},applyFieldProgress,pose);
 }
 async function exclusive(key,action){
  if(inflight.has(key))return fail('busy');
  inflight.add(key);try{return await action();}finally{inflight.delete(key);}
 }
 const publicOwner=b=>({token:b.token,slot:b.slot,channel:b.channel});
 const join=async(session,slot,channel)=>{
  const c=context(session);if(!c)return fail('session');
  return exclusive(c.key,async()=>{
   if(!accounts.slots(c.handle)[slot-1])return fail('character');
   if(assignments.has(c.key))return fail('alreadyBound');
   const worker=workers.get(channel);
   if(!worker?.alive)return fail('unavailable');
   const reservation=gate.join(c.key,slot,channel);
   if(!reservation.ok)return reservation;
   const owner=claimFrom(reservation.binding);sessions.set(c.key,session);
   try{
    const attached=await worker.rpc('activate',{...route(owner),hero:accounts.slots(c.handle)[slot-1]});
    if(!attached.ok||!gate.activate(owner))throw Error('membership not established');
    assignments.set(c.key,owner);return {ok:true,owner:publicOwner(owner)};
   }catch{
    // Do not roll back an uncertain active actor onto another world.
    assignments.set(c.key,owner);return fail('unavailable');
   }
  });
 };
 const presence=async(session,epoch,command)=>{
  const c=context(session);if(!c)return fail('session');
  return exclusive(c.key,async()=>{
   const owner=assignments.get(c.key);
   if(!owner||owner.token!==epoch)return fail('staleBinding');
   if(!gate.activate(owner))return fail('staleBinding');
   return gate.commit(owner,async()=>{
    const w=workers.get(owner.channel);
    let response;
    try{response=await w.rpc('presence',{...route(owner),command});}
    catch{return fail('unavailable');}
    if(!response.ok)return response;
    if(response.identity.key!==owner.account||response.identity.epoch!==owner.token||response.identity.slot!==owner.slot)return fail('staleBinding');
    queue(c.handle,owner.slot,response.receipts);
    if(response.receipts.length){
     try{await w.rpc('ack',{...route(owner),ids:response.receipts.map(r=>r.id)});}
     catch{return fail('unavailable');}
    }
    const {identity,receipts,...data}=response;return data;
   });
  });
 };
 async function completeTransfer(stored,handle){
  const {owner,next,from,dest}=stored;
  if(stored.result?.ok)return stored.result;
  try{
   if(stored.step==='detach'){
    const dropped=await from.rpc('detach',route(owner));
    if(!dropped.ok)return fail('unavailable');
    stored.step='activate'; // a retry must not take another save or detach an unrelated visit
    await phase('detached',{from,dest});
   }
   const attached=await dest.rpc('activate',{...route(next),hero:accounts.slots(handle)[next.slot-1]});
   if(!attached.ok)return fail('unavailable');
   await phase('activated',{from,dest});
   if(!gate.activate(next))return fail('unavailable');
   return stored.result={ok:true,owner:publicOwner(next)};
  }catch{return fail('unavailable');}
 }
 async function transfer(session,epoch,to,operation){
  const c=context(session);if(!c)return fail('session');
  if(typeof operation!=='string'||!/^[a-z0-9-]{1,60}$/i.test(operation))return fail('invalidRequest');
  return exclusive(c.key,async()=>{
   const cached=lastTransfer.get(c.key);
   if(cached?.operation===operation&&cached.owner.token===epoch&&cached.next.channel===to)return completeTransfer(cached,c.handle);
   const owner=assignments.get(c.key);
   if(!owner||owner.token!==epoch)return fail('staleBinding');
   if(!gate.activate(owner))return fail('staleBinding');
   if(owner.channel===to)return {ok:true,owner:publicOwner(owner)};
   const from=workers.get(owner.channel),dest=workers.get(to);
   if(!from?.alive||!dest?.alive)return fail('unavailable');
   let frozen,notice=null;
   const moved=await gate.transfer(owner,{
    channel:to,eligible:held=>held.token===epoch&&dest.alive&&from.alive,
    flush:async()=>{
     frozen=await from.rpc('freeze',route(owner));
     if(!frozen.ok){notice=frozen;return false;}
     queue(c.handle,owner.slot,frozen.receipts);
     const saved=materialize(c.handle,owner.slot,frozen.pose);
     if(!saved.ok)return false;
     await phase('saved',{from,dest});
     const ack=await from.rpc('ack',{...route(owner),ids:frozen.receipts.map(r=>r.id)});
     if(!ack.ok)return false;
     // Leave the frozen actor on the source until the in-memory lease flips.
     return true;
    }
   });
   if(!moved.ok){
    if(frozen?.ok&&from.alive)await from.rpc('thaw',route(owner)).catch(()=>{});
    return notice??moved;
   }
   const next=claimFrom(moved.binding);
   assignments.set(c.key,next); // fence old packets immediately
   const transaction={operation,owner,next,from,dest,step:'detach',result:null};
   lastTransfer.set(c.key,transaction);
   return completeTransfer(transaction,c.handle);
  });
 }
 // Recover only from a definitively exited OS process. Do not warm a blank
 // replacement of the failed world or import unconfirmed progress from it.
 async function recover(session,epoch,to,operation){
  const c=context(session);if(!c)return fail('session');
  if(typeof operation!=='string'||!/^[a-z0-9-]{1,60}$/i.test(operation))return fail('invalidRequest');
  return exclusive(c.key,async()=>{
   const saved=lastTransfer.get(c.key);
   if(saved?.operation===operation&&saved.owner.token===epoch&&saved.next.channel===to)return completeTransfer(saved,c.handle);
   const owner=assignments.get(c.key);
   if(!owner||owner.token!==epoch)return fail('staleBinding');
   const from=workers.get(owner.channel),dest=workers.get(to);
   if(!from?.exited||!dest?.alive||from===dest)return fail('unavailable');
   if(!gate.activate(owner))return fail('staleBinding');
   const result=await gate.transfer(owner,{
    channel:to,eligible:held=>held.token===epoch&&from.exited&&dest.alive,
    flush:async()=>materialize(c.handle,owner.slot,null).ok,
   });
   if(!result.ok)return result;
   const next=claimFrom(result.binding);assignments.set(c.key,next);
   const transaction={operation,owner,next,from,dest,step:'activate',result:null};
   lastTransfer.set(c.key,transaction);
   return completeTransfer(transaction,c.handle);
  });
 }
 async function pump(){
  if(pumping||closed)return;
  pumping=true;
  try{
   await Promise.all([...workers.entries()].map(async([channel,w])=>{
    if(!w.alive)return;
    const batch=await w.rpc('drain',{}).catch(()=>null);
    if(!batch?.ok||closed)return;
    for(const group of batch.groups){
     const key=group.key;
     const owner=assignments.get(key),session=sessions.get(key);
     if(!owner||owner.channel!==channel||group.epoch!==owner.token||group.slot!==owner.slot)continue;
     await exclusive(key,async()=>{
      const c=context(session);
      if(!c||assignments.get(key)!==owner)return;
      await gate.commit(owner,async()=>{
       queue(c.handle,owner.slot,group.receipts);
       await w.rpc('ack',{...route(owner),ids:group.receipts.map(r=>r.id)}).catch(()=>{});
      });
     });
    }
   }));
  }finally{pumping=false;}
 }
 const timer=setInterval(()=>void pump().catch(()=>{}),200);timer.unref();
 return {
  join,presence,transfer,recover,
  stats:async()=>Promise.all(gate.status().channels.map(async ch=>({id:ch.id,worker:await workers.get(ch.id)?.rpc('stat',{}).catch(()=>null)??null}))),
  stop:ch=>workers.get(ch)?.stop(),
  close:()=>{closed=true;clearInterval(timer);return Promise.all([...workers.values()].map(w=>w.stop()));},
 };
}
