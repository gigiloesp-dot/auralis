import {open,readFile,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';import {performance} from 'node:perf_hooks';
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
export const LIMITS=Object.freeze({rows:120,bytes:65536,frame:2048,pending:4});
const commands={assassin:new Set(['idle','basic-assassin','quick','venom','venom-retry']),archer:new Set(['idle','basic-archer'])};
export function init(dir){return open(join(dir,'commands.log'),'wx',0o600).then(async f=>{try{await f.sync();}finally{await f.close();}const d=await open(dir,'r');try{await d.sync();}finally{await d.close();}});}
function rowOf(row){
 if(!row||!Object.hasOwn(commands,row.owner)||!commands[row.owner].has(row.action)||Object.keys(row).length!==4||
    typeof row.key!=='string'||!/^cmd-[A-Za-z0-9:-]{1,48}$/.test(row.key)||!Number.isSafeInteger(row.tick)||row.tick<1||row.tick>60)throw Error('invalid command');
 return {owner:row.owner,tick:row.tick,key:row.key,action:row.action};
}
const keyOf=r=>r.owner+'\0'+r.key;
export async function recover(dir,{repair=false,base={tick:0,n:0,chain:''}}={}){
 const file=join(dir,'commands.log'),bytes=(await stat(file)).size;
 if(bytes>LIMITS.bytes)throw Error('journal byte cap');
 const buf=await readFile(file),last=buf.lastIndexOf(10)+1;
 const rows=[],groups=[],keys=new Map(),seq=new Map(Object.keys(commands).map(owner=>[owner,base.tick]));let chain=base.chain;
 for(const line of (last?buf.subarray(0,last-1).toString('utf8').split('\n'):[])){
  if(!line||Buffer.byteLength(line)+1>LIMITS.frame)throw Error('invalid complete frame');
  const g=JSON.parse(line);
  if(!Array.isArray(g.rows)||g.rows.length<1||g.rows.length>LIMITS.pending||g.n!==base.n+groups.length+1)throw Error('invalid group');
  const rr=g.rows.map(rowOf);
  for(const r of rr){
   const key=keyOf(r);if(keys.has(key)||r.tick!==(seq.get(r.owner)??0)+1||rows.length>=LIMITS.rows)throw Error('invalid durable order');
   keys.set(key,r);seq.set(r.owner,r.tick);rows.push(r);
  }
  chain=sha([chain,g.n,rr]);if(g.hash!==chain)throw Error('invalid group digest');groups.push(rr);
 }
 if(buf.length!==last){
  if(!repair)throw Error('incomplete tail');
  const f=await open(file,'r+');try{await f.truncate(last);await f.sync();}finally{await f.close();}
 }
 return {file,bytes:last,rows,keys,seq,groups,chain,base};
}
export async function writer(dir,{batch=2,delay=3,fault=async()=>{},base}={}){
 const state=await recover(dir,{repair:true,base}),f=await open(state.file,'a');
 // Full frames observed after a pre-sync process crash might still only be
 // in the kernel cache. Seal them before serving dedup or replay.
 try{if(state.rows.length){await fault('recovery-before-sync',0);await f.sync();}}catch(e){await f.close();throw e;}
 let queue=[],pending=new Map(),queuedTicks=new Map(state.seq),active=false,timer,failed,barriers=[];
 const metrics={queue:[],write:[],sync:[],sizes:[],ack:[],maxPending:0};
 function settled(){if(!active&&!queue.length){for(const i of barriers)i();barriers=[];}}
 const fence=()=>new Promise(r=>{if(!active&&!queue.length)r();else barriers.push(r);});
 function schedule(){
  if(active||!queue.length||timer||failed)return;
  if(queue.length>=batch)queueMicrotask(flush);
  else timer=setTimeout(()=>{timer=null;void flush();},delay);
 }
 async function flush(){
  if(active||!queue.length||failed)return;
  clearTimeout(timer);timer=null;active=true;
  const start=performance.now(),items=queue.splice(0,batch),rows=items.map(x=>x.row),n=state.base.n+state.groups.length+1;
  for(const x of items)metrics.queue.push(start-x.enqueued);
  try{
   const next=sha([state.chain,n,rows]),data=Buffer.from(JSON.stringify({n,rows,hash:next})+'\n');
   if(state.bytes+data.length>LIMITS.bytes||data.length>LIMITS.frame)throw Error('frame byte cap');
   const ws=performance.now();for(let i=0;i<data.length;){const {bytesWritten}=await f.write(data,i,data.length-i,null);if(!bytesWritten)throw Error('write stopped');i+=bytesWritten;}
   metrics.write.push(performance.now()-ws);
   await fault('before-sync',n);
   const ss=performance.now();await f.sync();metrics.sync.push(performance.now()-ss);
   await fault('durable-before-ack',n);
   state.groups.push(rows);state.rows.push(...rows);state.bytes+=data.length;state.chain=next;
   metrics.sizes.push(rows.length);
   for(const x of items){const key=keyOf(x.row);state.keys.set(key,x.row);pending.delete(key);metrics.ack.push(performance.now()-x.enqueued);x.resolve({row:x.row,duplicate:false});}
  }catch(e){failed=e;for(const x of [...items,...queue])x.reject(e);queue=[];pending.clear();}
  finally{active=false;schedule();settled();}
 }
 function submit(raw){
  try{
   if(failed)throw failed;const row=rowOf(raw),key=keyOf(row),old=state.keys.get(key),unacked=pending.get(key);
   if(old||unacked){
    if(sha(old??unacked.row)!==sha(row))throw Error('conflicting duplicate');
    return old?Promise.resolve({row:old,duplicate:true}):unacked.promise.then(v=>({...v,duplicate:true}));
   }
   if(row.tick!==(queuedTicks.get(row.owner)??0)+1)throw Error('stale or future owner tick');
   if(pending.size>=LIMITS.pending||state.rows.length+pending.size>=LIMITS.rows)throw Error('input backpressure');
   const item={row,enqueued:performance.now()};item.promise=new Promise((res,rej)=>{item.resolve=res;item.reject=rej;});pending.set(key,item);queue.push(item);
   queuedTicks.set(row.owner,row.tick);metrics.maxPending=Math.max(metrics.maxPending,pending.size);
   if(queue.length>=batch&&timer){clearTimeout(timer);timer=null;}
   schedule();return item.promise;
  }catch(e){return Promise.reject(e);}
 }
 return {submit,metrics,state,fence,async close(){await fence();await f.close();}};
}
