import {openSync, closeSync, writeSync, fsyncSync, renameSync, readFileSync, mkdtempSync, rmSync, statSync, existsSync, unlinkSync, statfsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
const here=resolve(process.argv[2]||'');
const work=resolve(process.argv[3]||'');
if(!process.argv[3]||!existsSync(join(here,'LAN57-SOURCE-MANIFEST.json')))throw Error('Use an isolated LAN57 source replay and a disposable ext4 lab directory');
if(process.platform!=='linux'||statfsSync(work).type!==0xef53)throw Error('An isolated Linux ext4 work directory is required; do not time tmpfs');
const root=mkdtempSync(join(work,'auralis-synthetic-recovery-budget-'));
const {provisionChannelEpochLedgers,openChannelEpochLedger}=await import(pathToFileURL(join(here,'server/channelBridge/bridge/channel-epoch-ledger.mjs')).href);
const sizes=[32768,131072,524288];
const iterations=32;
const quantiles=xs=>{
 const a=[...xs].sort((a,b)=>a-b);
 const at=p=>Number(a[Math.min(a.length-1,Math.ceil(p*a.length)-1)].toFixed(4));
 return {p50:at(.5),p95:at(.95),p99:at(.99),max:at(1)};
};
function osIO(){
 const stats=Object.fromEntries(readFileSync('/proc/self/io','utf8').trim().split('\n').map(l=>l.split(': ')));
 return Object.fromEntries(['wchar','write_bytes'].map(k=>[k,Number(stats[k])]));
}
const mem=()=>Object.fromEntries(Object.entries(process.memoryUsage()).map(([k,v])=>[k,Number((v/2**20).toFixed(2))]));
const ms=(fn)=>{const a=performance.now();const value=fn();return [performance.now()-a,value];};
function writeAll(fd,b){
 for(let pos=0;pos<b.length;){
  const n=writeSync(fd,b,pos,b.length-pos);
  if(n<=0)throw Error('short write');
  pos+=n;
 }
}
function atomic(root,body){
 const temp=join(root,'.synthetic-next'), live=join(root,'synthetic-snapshot');
 const fd=openSync(temp,'wx',0o600);let writeMs,syncMs;
 try{
  [writeMs]=ms(()=>writeAll(fd,body));
  [syncMs]=ms(()=>fsyncSync(fd));
 }finally{closeSync(fd);}
 const [renameMs]=ms(()=>renameSync(temp,live));
 const dir=openSync(root,'r');
 try{const [dirSyncMs]=ms(()=>fsyncSync(dir));return {writeMs,syncMs,renameMs,dirSyncMs};}
 finally{closeSync(dir);}
}
function summarize(kind,count,run){
 global.gc?.();const before=mem(),io0=osIO(), cpu0=process.cpuUsage(),t0=performance.now();
 const samples=Object.create(null);let bytes=0,peakRss=before.rss,peakHeap=before.heapUsed, fileBytes=0;
 for(let i=0;i<count;i++){
  const r=run(i);bytes+=r.bytes;fileBytes=r.fileBytes;
  for(const [k,v] of Object.entries(r.times))(samples[k]??=[]).push(v);
  const m=mem();peakRss=Math.max(peakRss,m.rss);peakHeap=Math.max(peakHeap,m.heapUsed);
 }
 const wallMs=performance.now()-t0,cpu=process.cpuUsage(cpu0),io1=osIO();
 global.gc?.();const after=mem();
 return {kind,count,wallMs,cpuMs:(cpu.user+cpu.system)/1000,bytes,fileBytes,osWriteBytes:io1.write_bytes-io0.write_bytes,peakRssMiB:peakRss,peakHeapUsedMiB:peakHeap,before,after,latencyMs:Object.fromEntries(Object.entries(samples).map(([k,v])=>[k,quantiles(v)]))};
}
const reports=[];
function exactFenceCapProof(){
 const id='CH-4',path=join(root,'.world-epoch-v2-'+id);
 const header='AURALIS-CHANNEL-EPOCH/2 '+id+'\nC\n',cap=131072;
 const pairs=Math.floor((cap-Buffer.byteLength(header))/4);
 const original=Buffer.from(header+'D\nC\n'.repeat(pairs));
 appendDurable(path,original);
 syncDir(root);
 const ledger=openChannelEpochLedger(root);
 if(ledger.previous(id))throw Error('near-cap synthetic fence is unexpectedly dirty');
 let error;
 try{ledger.begin(id);}catch(e){error=e.message;}
 if(error!=='unsafe channel epoch transition'||!readFileSync(path).equals(original)||ledger.previous(id))
  throw Error('near-cap fence failed closed check did not pass');
 return {configuredBytes:cap,fileBytes:original.length,previousPairs:pairs,beginRefused:true,bytesUnchanged:true};
}
const PENDING_CAP=512,SEGMENT_CAP=256*1024;
function boundedRows(path,through){
 const size=statSync(path).size;
 if(size>SEGMENT_CAP)throw Error('journal byte cap');
 const raw=readFileSync(path,'utf8');
 if(Buffer.byteLength(raw)!==size||raw&&raw.at(-1)!=='\n')throw Error('invalid journal envelope');
 const lines=raw?raw.slice(0,-1).split('\n'):[];
 if(lines.length>PENDING_CAP)throw Error('journal row cap');
 const rows=lines.map(row=>JSON.parse(row));
 if(rows.some((row,j)=>row.seq!==through+j+1))throw Error('journal ordinal gap');
 return rows;
}
const channel='CH-1',epoch='benchmark-epoch-v1';
const digest=seq=>createHash('sha256').update('representative synthetic action '+seq).digest('hex');
const recent=Array.from({length:128},(_,i)=>[i+385,digest(i+385)]);
const intent=(i)=>({
 schema:1,channel,epoch,seq:513+i,digest:digest(513+i),
 reward:{kind:'synthetic-fixture-only',actor:'lab-character-'+String(i%32).padStart(2,'0'),gold:23,xp:7,
 item:{id:'fixture-material',quantity:1},source:'fixture-encounter-'+(i%48)}
});
function appendDurable(path,body){
 const fd=openSync(path,'a',0o600);
 try{
  const [write]=ms(()=>writeAll(fd,body));
  const [sync]=ms(()=>fsyncSync(fd));
  return {write,sync};
 }finally{closeSync(fd);}
}
function syncDir(dir){
 const fd=openSync(dir,'r');
 try{fsyncSync(fd);}finally{closeSync(fd);}
}
try{
 provisionChannelEpochLedgers(root,['CH-1','CH-2','CH-3']);
 const ledger=openChannelEpochLedger(root);
 for(let i=0;i<8;i++){ledger.begin('CH-1');ledger.finish('CH-1');}
 reports.push(summarize('exact-epoch-fence-transition',96,i=>{
  const id='CH-'+(i%3+1);
  const [begin]=ms(()=>ledger.begin(id));
  const [finish]=ms(()=>ledger.finish(id));
  return {bytes:4,fileBytes:statSync(join(root,'.world-epoch-v2-'+id)).size,times:{begin,finish}};
 }));
 for(const size of sizes){
  const envelope={schema:1,sequence:0,run:'synthetic only',payload:''};
  envelope.payload='x'.repeat(size-Buffer.byteLength(JSON.stringify(envelope)));
  for(let i=0;i<6;i++)atomic(root,Buffer.from(JSON.stringify(envelope)));
  reports.push(summarize('atomic-checkpoint-'+size,iterations,i=>{
   envelope.sequence=i;
   const t0=performance.now();
   const [serializeMs,body]=ms(()=>Buffer.from(JSON.stringify(envelope)));
   const times=atomic(root,body);
   return {bytes:body.length,fileBytes:statSync(join(root,'synthetic-snapshot')).size,times:{serializeMs,...times,totalMs:performance.now()-t0}};
  }));
 }

 const log=join(root,'synthetic-intents.jsonl');
 appendDurable(log,Buffer.alloc(0));
 // Separately measure a small batch of individual append+sync calls;
 // do not simulate thousands of synchronous operations or saturate storage.
 syncDir(root);
 reports.push(summarize('synthetic-intent-single-append-fsync',96,i=>{
  const [serialization,body]=ms(()=>Buffer.from(JSON.stringify(intent(i))+'\n'));
  const [whole,times]=ms(()=>appendDurable(log,body));
  return {bytes:body.length,fileBytes:statSync(log).size,times:{serialization,whole,...times}};
 }));
 unlinkSync(log);syncDir(root);
 for(const count of [0,24,96,512]){
  const source=Array.from({length:count},(_,i)=>intent(i));
  const anchorRoot=mkdtempSync(join(root,'rotation-'));
  const segment=join(anchorRoot,'journal.jsonl');
  const current=join(anchorRoot,'synthetic-snapshot');
  const segmentBytes=Buffer.from(source.map(row=>JSON.stringify(row)+'\n').join(''));
  const report=summarize('synthetic-anchor-rotate-'+count,16,i=>{
   const staging=appendDurable(segment,segmentBytes);
   syncDir(anchorRoot); // Existing segment has durable name before rotate is measured.
   const t0=performance.now();
   const [journalRead,rows]=ms(()=>boundedRows(segment,512));
   const [serializeMs,body]=ms(()=>Buffer.from(JSON.stringify({
    lane:{schema:1,channel,epoch,through:512,recent},pending:rows
   })));
   const durable=atomic(anchorRoot,body);
   const [retireMs]=ms(()=>{unlinkSync(segment);syncDir(anchorRoot);});
   const totalMs=performance.now()-t0;
   const check=JSON.parse(readFileSync(current,'utf8'));
   if(check.pending.length!==count||check.lane.through!==512||check.lane.recent.length!==128||
      check.pending.some((row,j)=>row.seq!==513+j)||existsSync(segment))throw Error('wrong anchor state after rotation');
   return {bytes:body.length+segmentBytes.length,fileBytes:statSync(current).size,
    times:{journalRead,serializeMs,...durable,retireMs,totalMs,seedAppendSyncMs:staging.sync}};
  });
  reports.push({...report,pending:count,segmentBytes:segmentBytes.length,recentProofs:128});
 }
 const capRoot=mkdtempSync(join(root,'cap-proof-'));
 const capSegment=join(capRoot,'journal.jsonl');
 const live=join(capRoot,'synthetic-snapshot');
 const previous=Buffer.from(JSON.stringify({schema:1,through:512,state:'applied synthetic effects before new segment'}));
 atomic(capRoot,previous);
 const rejected=[];
 for(const [kind,bad,reason] of [
  ['513 intents',Buffer.from(Array.from({length:513},(_,i)=>JSON.stringify(intent(i))+'\n').join('')),'journal row cap'],
  ['oversized segment',Buffer.alloc(SEGMENT_CAP+1,120),'journal byte cap'],
  ['ordinal gap',Buffer.from(JSON.stringify(intent(1))+'\n'),'journal ordinal gap']
 ]){
  appendDurable(capSegment,bad);
  syncDir(capRoot);
  let error;
  try{boundedRows(capSegment,512);}catch(err){error=err.message;}
  if(error!==reason||!readFileSync(live).equals(previous)||!readFileSync(capSegment).equals(bad))throw Error('cap refusal failed '+kind);
  rejected.push(kind);
  unlinkSync(capSegment);syncDir(capRoot);
 }
 console.log(JSON.stringify({capProof:{rejected,pendingCap:PENDING_CAP,segmentCap:SEGMENT_CAP,oldAnchorAndSegmentUnchanged:true},exactFenceCapProof:exactFenceCapProof(),storage:'workspace ext4 on virtual Linux; not physical Windows storage',node:process.version,reports},null,2));
}finally{rmSync(root,{recursive:true,force:true});}
