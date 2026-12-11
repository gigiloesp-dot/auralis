'use strict';
// Aggregate only. This module is never installed or loaded on a live server.
const {monitorEventLoopDelay,performance,PerformanceObserver}=require('node:perf_hooks');
if (process.env.AURALIS_LOOP_TAIL_TEST==='1'&&process.env.HOST==='127.0.0.1'&&process.env.PORT==='0'&&/^\/tmp\/auralis-http-load-[A-Za-z0-9]+\/data$/.test(process.env.AURALIS_DATA_DIR??'')){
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
  console.log('SERVER_LOOP_DIAG '+JSON.stringify(window));
  histogram.reset();last=at;elu=next;gcCount=0;gcMs=0;gcMaxMs=0;
 },1000).unref();
}
