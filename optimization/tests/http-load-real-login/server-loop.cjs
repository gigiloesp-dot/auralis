'use strict';
// Aggregate only. This module is never installed or loaded on a live server.
const {monitorEventLoopDelay,performance,PerformanceObserver}=require('node:perf_hooks');
const fs=require('node:fs');
// Linux fixture only: selected numeric counters, not packet or request data.
function counterFields(file,section,names){
 try{
  const rows=fs.readFileSync(file,'utf8').trim().split('\n')
   .filter(line=>line.startsWith(section+':')).map(line=>line.trim().split(/\s+/).slice(1));
  if(rows.length!==2||rows[0].length!==rows[1].length)return {};
  const out={};
  for(const name of names){
   const i=rows[0].indexOf(name);
   if(i>=0&&/^\d+$/.test(rows[1][i]))out[name]=BigInt(rows[1][i]);
  }
  return out;
 }catch{return {};}
}
function kernelSample(){
 let sched={};
 try{
  const p=fs.readFileSync('/proc/thread-self/schedstat','utf8').trim().split(/\s+/);
  if(p.length===3&&p.every(x=>/^\d+$/.test(x)))sched={runNs:BigInt(p[0]),runnableWaitNs:BigInt(p[1]),slices:BigInt(p[2])};
 }catch{}
 const tcp={...counterFields('/proc/net/snmp','Tcp',['RetransSegs']),
  ...counterFields('/proc/net/netstat','TcpExt',['ListenOverflows','ListenDrops','TCPBacklogDrop','TCPRcvQDrop','TCPTimeouts','TCPSynRetrans'])};
 return {sched,tcp};
}
function elapsedCounters(before,after){
 const delta=(old,next)=>Object.fromEntries(Object.keys(next).filter(k=>old[k]!==undefined&&next[k]>=old[k]).map(k=>{
  const d=Number(next[k]-old[k]);return [k.endsWith('Ns')?k.slice(0,-2)+'Ms':k,k.endsWith('Ns')?+(d/1e6).toFixed(2):d];
 }));
 return {thread:delta(before.sched,after.sched),namespaceTcp:delta(before.tcp,after.tcp)};
}
if (process.env.AURALIS_LOOP_TAIL_TEST==='1'&&process.env.HOST==='127.0.0.1'&&process.env.PORT==='0'&&/^\/tmp\/auralis-http-load-[A-Za-z0-9]+\/data$/.test(process.env.AURALIS_DATA_DIR??'')){
 const recordKernel=process.platform==='linux'&&process.env.AURALIS_KERNEL_TIMING_TEST==='1';
 let lastKernel=recordKernel?kernelSample():null;
 const histogram=monitorEventLoopDelay({resolution:10});
 histogram.enable();
 let gcCount=0,gcMs=0,gcMaxMs=0,last=performance.now(),elu=performance.eventLoopUtilization();
 const observer=new PerformanceObserver(entries=>{
  for(const entry of entries.getEntries()){
   gcCount++;gcMs+=entry.duration;gcMaxMs=Math.max(gcMaxMs,entry.duration);
  }
 });
 observer.observe({entryTypes:['gc']});
 const ms=n=>Number.isFinite(n)?Number(n.toFixed(2)):null;
 setInterval(()=>{
  const at=performance.now(),next=performance.eventLoopUtilization(),m=process.memoryUsage();
  const window={at:Date.now(),elapsedMs:ms(at-last),samples:histogram.count,
   loopP95Ms:histogram.count?ms(histogram.percentile(95)/1e6):null,loopMaxMs:histogram.count?ms(histogram.max/1e6):null,
   utilization:ms(performance.eventLoopUtilization(next,elu).utilization*100),
   rssMiB:ms(m.rss/1048576),heapUsedMiB:ms(m.heapUsed/1048576),gcCount,gcMs:ms(gcMs),gcMaxMs:ms(gcMaxMs)};
  if(recordKernel){const nextKernel=kernelSample();window.kernel=elapsedCounters(lastKernel,nextKernel);lastKernel=nextKernel;}
  console.log('SERVER_LOOP_DIAG '+JSON.stringify(window));
  histogram.reset();last=at;elu=next;gcCount=0;gcMs=0;gcMaxMs=0;
 },1000).unref();
}
