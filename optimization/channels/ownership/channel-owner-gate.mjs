// Coordinator-side serialization for mutation/transfer only. No account data
// is stored in this layer, and simulation workers must not access the store.
import {createChannelRegistry} from './channel-registry.mjs';

export function createChannelOwnerGate(options){
 const registry=createChannelRegistry(options);
 const busy=new Map();
 const fail=reason=>({ok:false,reason});
 function locked(account,channel,op){
  if(busy.has(account))return Promise.resolve(fail('busy'));
  busy.set(account,channel);
  return Promise.resolve().then(op).finally(()=>busy.delete(account));
 }
 // 'commit' MUST be an idempotent, atomic store operation with a persistent
 // operation ID, not user input and not a fire-and-forget worker callback.
 function commit(claim,commit){
  const {account,slot,token,channel}=claim;
  return locked(account,channel,async()=>{
   const owner=registry.validate(account,slot,token);
   if(!owner?.active||owner.channel!==channel)return fail('staleBinding');
   try{return await commit(owner);}
   catch{return fail('storage');}
  });
 }
 // Both eligibility calls use live server state. 'flush' completes before any
 // new epoch is issued. A failure leaves the existing owner/inventory intact.
 function transfer(claim,{channel:to,eligible,flush}){
  const {account,slot,token,channel}=claim;
  return locked(account,channel,async()=>{
   const old=registry.validate(account,slot,token);
   if(!old?.active||old.channel!==channel)return fail('staleBinding');
   if(to===old.channel)return {ok:true,binding:old};
   const dest=registry.status().channels.find(ch=>ch.id===to);
   if(!dest)return fail('unknownChannel');
   if(!dest.enabled)return fail('disabled');
   if(dest.maintenance)return fail('maintenance');
   if(dest.full)return fail('full');
   try{
    const first=eligible(old);
    if(first!==true)return fail(typeof first==='string'?first:'switchBlocked');
    if(await flush(old)!==true)return fail('storage');
    let reason='switchBlocked';
    const result=registry.select(account,slot,to,{expectedToken:token,beforeSwitch(owner){
     const boundary=eligible(owner);
     if(typeof boundary==='string')reason=boundary;
     return boundary===true;
    }});
    return result.reason==='switchBlocked'?fail(reason):result;
   }catch{return fail('storage');}
  });
 }
 return Object.freeze({
  join(account,slot,channel){
   if(busy.has(account))return fail('busy');
   return registry.select(account,slot,channel);
  },
  activate(claim){
   if(busy.has(claim.account))return null;
   const owner=registry.validate(claim.account,claim.slot,claim.token);
   return owner?.channel===claim.channel?registry.touch(claim.account,claim.slot,claim.token):null;
  },
  leave({account,slot,token,channel}){
   if(busy.has(account))return false;
   const owner=registry.validate(account,slot,token);
   return owner?.channel===channel?registry.leave(account,slot,token):false;
  },
  commit,transfer,
  status:registry.status,tick:registry.tick,
  beginDrain:registry.beginDrain,
  finishDrain:id=>registry.finishDrain(id,()=>[...busy.values()].includes(id)),
  setChannel:registry.setChannel,
 });
}
