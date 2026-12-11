'use strict';
// Synthetic players: ordinary authenticated game traffic only. Literal 127.0.0.1
// guard, fresh offline fixtures, bounded in-flight concurrency, bounded stages.
const fs=require('node:fs'),path=require('node:path');
const http=require('node:http');
const {performance,monitorEventLoopDelay}=require('node:perf_hooks');
const {setTimeout:sleep}=require('node:timers/promises');
const opts=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
if (!opts.ephemeral||!Number.isInteger(opts.port)||opts.port<1024||opts.port>65535||typeof opts.fixture!=='string'||!/^auralis-http-load-[A-Za-z0-9]+$/.test(path.basename(path.dirname(process.argv[2]))))throw Error('Use a launcher-owned ephemeral fixture');
const fixture=require(path.resolve(opts.fixture));
const sizes=(opts.sizes??[10,20,40,100,200,500,1000]).filter(n=>Number.isInteger(n)&&n>=1&&n<=1000);
const duration=Math.min(process.env.S9_LONG==="1"?180000:60000,Math.max(5000,opts.duration??12000));
const concurrency=Number(process.env.S11_POOL??64);
if(![64,128].includes(concurrency)||sizes.some(n=>n>100))throw Error('Pool comparison limited to 100 synthetic users and two predefined capacities');
const httpPath=process.env.AURALIS_HTTP_PATH_TEST==='1';
const agent=new http.Agent({keepAlive:true,maxSockets:concurrency,maxFreeSockets:concurrency,timeout:6000});
function request(c,payload){
 const issued=performance.now(),issuedWall=httpPath?Date.now():0;let socketAt=issued;let connectedAt=null,requestFlushedAt=null;
 const bytes=payload.body?JSON.stringify(payload.body):null;
 if(typeof payload.route!=='string'||!payload.route.startsWith('/api/')) throw Error('Expected local gameplay API');
 return new Promise(resolve=>{
  const q=http.request({hostname:'127.0.0.1',port:opts.port,agent,path:payload.route,method:payload.method??'POST',headers:{...(bytes?{'content-type':'application/json','content-length':Buffer.byteLength(bytes)}:{}),...(c.cookie?{cookie:c.cookie}:{}),...(payload.headers??{})}},res=>{
   const headersAt=httpPath?performance.now():0,headersWall=httpPath?Date.now():0;
   let chunks=[],rx=0;res.on('data',d=>{rx+=d.length;if(rx<=1_000_000)chunks.push(d)});
   res.on('end',()=>{
    const bodyAt=httpPath?performance.now():0;
    let body;
    try{body=JSON.parse(Buffer.concat(chunks).toString());}catch{}
    const cookies=res.headers['set-cookie'];if(cookies?.length)c.cookie=cookies[0].split(';')[0];
    const finished=performance.now(),arrive=Number(res.headers['x-auralis-lab-arrive-ms']),replyAt=Number(res.headers['x-auralis-lab-reply-ms']);
    const pathTiming=httpPath&&Number.isSafeInteger(arrive)&&arrive>0&&Number.isSafeInteger(replyAt)&&replyAt>=arrive?{
     agentWait:Math.max(0,socketAt-issued),beforeServer:Math.max(0,arrive-issuedWall),
     handler:replyAt-arrive,afterReady:Math.max(0,headersWall-replyAt),
     bodyWait:bodyAt-headersAt,jsonDecode:finished-bodyAt,
     relayBefore:res.headers['x-auralis-relay-arrive-ms']?Math.max(0,+res.headers['x-auralis-relay-arrive-ms']-issuedWall):null,
     relayBackendReused:['0','1'].includes(res.headers['x-auralis-relay-backend-reused'])?res.headers['x-auralis-relay-backend-reused']==='1':null,
     relayBackendAcceptAfter:res.headers['x-auralis-relay-backend-reused']==='0'&&Number(res.headers['x-auralis-lab-accept-ms'])>=Number(res.headers['x-auralis-relay-arrive-ms'])
      ?Number(res.headers['x-auralis-lab-accept-ms'])-Number(res.headers['x-auralis-relay-arrive-ms']):null,
     reusedSocket:q.reusedSocket===true,
     connectedAfterIssue:connectedAt===null?null:connectedAt-issued,
     flushedAfterIssue:requestFlushedAt===null?null:requestFlushedAt-issued,
     acceptedAfterIssue:!q.reusedSocket&&Number(res.headers['x-auralis-lab-accept-ms'])>=issuedWall
      ?Number(res.headers['x-auralis-lab-accept-ms'])-issuedWall:null
    }:null;
    resolve({code:res.statusCode,body,rx,...(pathTiming?{pathTiming}:{}),tx:bytes?Buffer.byteLength(bytes):0,ms:performance.now()-issued,build:res.headers['x-auralis-build']});
   });
   res.on('error',e=>resolve({code:0,message:e.message,ms:performance.now()-issued,rx:0,tx:0}));
  });
  if(httpPath){
   q.once('finish',()=>{requestFlushedAt=performance.now();});
   q.once('socket',socket=>{
    socketAt=performance.now();
    if(socket.connecting)socket.once('connect',()=>{connectedAt=performance.now();});
   });
  }
  q.setTimeout(payload.timeout??5000,()=>q.destroy(Error('timeout')));
  q.on('error',e=>resolve({code:0,message:e.message,ms:performance.now()-issued,rx:0,tx:0}));
  q.end(bytes??undefined);
 });
}
function pct(v,q){if(!v.length)return null;return +v[Math.min(v.length-1,Math.ceil(q*v.length)-1)].toFixed(2);}
function summary(agg){const all=agg.ms.sort((a,b)=>a-b),wait=agg.wait.sort((a,b)=>a-b);
 return {requests:all.length,p50:pct(all,.5),p95:pct(all,.95),p99:pct(all,.99),max:pct(all,1),queueP95:pct(wait,.95),rx:agg.rx,tx:agg.tx,codes:agg.codes,action:agg.actions};}
function mk(){return {ms:[],wait:[],rx:0,tx:0,codes:{},actions:{}}}
function add(r,p,o,spent,detail){r.ms.push(o.ms);r.wait.push(spent);r.rx+=o.rx;r.tx+=o.tx;r.codes[o.code]=(r.codes[o.code]??0)+1;
 const k=detail===undefined?p.tag:String(p.tag)+':'+detail;
 r.actions[k]=(r.actions[k]??0)+1;
}
let active=0,skip=0;
async function stage(clients,mode){
 const n=clients.length;skip=0;
 const jobs=new Set(),per={},all=mk();
 const now=performance.now(),begin=now+1000,stop=begin+duration;
 const posGrid=fixture.mode(mode);
 const period=Number(opts.period??350);
 if(!Number.isFinite(period)||period<72||period>5000)throw Error('Invalid diagnostic request interval');
 const joinWindow=Number(process.env.AURALIS_JOIN_WAVE_MS??period);
 if(![period,2000].includes(joinWindow))throw Error('Use nominal or two-second test entrance wave');
 let projectedPeak=0, maxInflight=0,started=0;
 const lateWave=process.env.AURALIS_LATE_JOIN_WAVE_TEST==='1';
 if(lateWave&&(n<8||duration<20000))throw Error('Late join fixture needs >=8 synthetic users and >=20s');
 const residentCount=Math.ceil(n*.75),waveStartMs=15000,waveEndMs=20000;
 const wave={resident:{attempted:0,skips:0,replies:[]},newcomer:{attempted:0,skips:0,replies:[]}};

 const marks=[0,3000,10000];
 const periods=marks.map(()=>({attempted:0,skips:0,over250:0,responses:0}));
 function periodAt(t){const age=t-begin;return age<marks[1]?periods[0]:age<marks[2]?periods[1]:periods[2];}

 const trace=process.env.AURALIS_LOOP_TAIL_TEST==='1';
 const windows=new Map();
 const pathCounts={valid:0,missing:0,reused:0,fresh:0,freshConnectMarks:0,freshAcceptedMarks:0,relayBackendReused:0,relayBackendFresh:0,relayBackendFreshAcceptMarks:0};
 function bucket(t=Date.now()){
  const at=Math.floor(t/1000)*1000;
  let row=windows.get(at);
  if(!row){row={at,requestCount:0,skipCount:0,maxMs:0,over250:0};windows.set(at,row);}
  return row;
 }
const missReason={timer:0,perPlayer:0,pool:0};
 for(let i=0;i<n;i++){const c=clients[i];Object.assign(c,posGrid(c,i,n));c.next=begin+(i/n)*joinWindow+(lateWave&&i>=residentCount?waveStartMs:0);c.run=0;c.pending=false;c.stats={};}
 const waitMetrics=monitorEventLoopDelay({resolution:10});waitMetrics.enable();
 const startMs=Date.now()+1000;
 while(performance.now()<stop){
  const at=performance.now();
  for(let i=0;i<n;i++){
   const c=clients[i]; if(c.next>at)continue;
   const due=c.next;c.next+=period;const round=periodAt(due);round.attempted++;
   const waveRow=lateWave&&due>=begin+waveStartMs&&due<begin+waveEndMs?(i<residentCount?wave.resident:wave.newcomer):null;
   if(waveRow)waveRow.attempted++;

   if(at-c.next>=period){const slots=Math.floor((at-c.next)/period);c.next+=slots*period;skip+=slots;missReason.timer+=slots;round.attempted+=slots;round.skips+=slots;if(waveRow){waveRow.attempted+=slots;waveRow.skips+=slots;}if(trace)bucket().skipCount+=slots;}
   if(c.pending||active>=concurrency){skip++;round.skips++;if(waveRow)waveRow.skips++;missReason[c.pending?"perPlayer":"pool"]++;if(trace)bucket().skipCount++;continue;}
   if(c.run===0)started++;
   const pay=fixture.tick(c,i,n,c.run++,mode,opts);
   if(!pay)continue;
   if(c.pending)throw Error('Invalid fixture concurrency');
   c.pending=true;active++;
   maxInflight=Math.max(maxInflight,active);
   projectedPeak+=1;
   let j;
   const issuedAt=trace?Date.now():0;
   j=request(c,pay).then(o=>{
    round.responses++;if(o.ms>250)round.over250++;
    if(waveRow)waveRow.replies.push(o.ms);
    if(trace){const w=bucket(issuedAt);w.requestCount++;w.maxMs=Math.max(w.maxMs,o.ms);if(o.ms>250)w.over250++;}
    if(httpPath){const w=bucket(issuedAt||Date.now());
     if(o.pathTiming){
      pathCounts.valid++;
      if(o.pathTiming.relayBackendReused===true)pathCounts.relayBackendReused++;
      if(o.pathTiming.relayBackendReused===false){
       pathCounts.relayBackendFresh++;
       if(o.pathTiming.relayBackendAcceptAfter!==null)pathCounts.relayBackendFreshAcceptMarks++;
      }
      if(o.pathTiming.reusedSocket)pathCounts.reused++;
      else{
       pathCounts.fresh++;
       if(o.pathTiming.connectedAfterIssue!==null)pathCounts.freshConnectMarks++;
       if(o.pathTiming.acceptedAfterIssue!==null)pathCounts.freshAcceptedMarks++;
      }
      if(!w.slowest||o.ms>w.slowest.ms)w.slowest={ms:o.ms,...o.pathTiming};
     }else pathCounts.missing++;
    }
    const route=per[pay.tag]??=mk(),detail=fixture.observe?.(c,pay,o);
    add(route,pay,o,at-due,detail);add(all,pay,o,at-due,detail);
   }).catch(e=>{all.actions['fixture:'+e.message]=(all.actions['fixture:'+e.message]??0)+1;})
   .finally(()=>{active--;c.pending=false;jobs.delete(j);});
   jobs.add(j);
  }
  await sleep(3);
 }
 await Promise.all(jobs);
 const elapsedMs=Date.now()-startMs;
 if(lateWave){
  const summary=Object.fromEntries(Object.entries(wave).map(([k,v])=>{
   const ms=v.replies.sort((a,b)=>a-b);
   return [k,{attempted:v.attempted,skips:v.skips,replies:ms.length,p95:pct(ms,.95),p99:pct(ms,.99),max:pct(ms,1)}];
  }));
  console.log('LATE_JOIN_WAVE_DIAG '+JSON.stringify({residentCount,newcomerCount:n-residentCount,waveStartMs,waveEndMs,...summary}));
 }

 if(httpPath)console.log('HTTP_PATH_DIAG '+JSON.stringify(pathCounts));
 if(trace)for(const w of windows.values())console.log('CLIENT_LOOP_DIAG '+JSON.stringify(w));
 waitMetrics.disable();
 return {t0:startMs,t1:Date.now(),elapsedMs,mode,n,period,concurrency,maxInflight,skip,missReason,projectedPeak,
   clientLoopP95:+(waitMetrics.percentile(95)/1e6).toFixed(2),clientLoopMaxMs:+(waitMetrics.max/1e6).toFixed(2),joinWindow,started,marks,periods,fixtureSummary:fixture.snapshot?.(clients),all:summary(all),per:Object.fromEntries(Object.entries(per).map(([k,v])=>[k,summary(v)]))};
}
async function run(){
 const max=Math.max(...sizes);
 const pre=await request({},fixture.health());
 if(!pre.code)throw Error('Server not reachable on the diagnostic listener');
 const clients=[], loginErrors={};let k=0;
 const t0=Date.now();
 const localLoginBatch=15,localLoginWindow=61000;
 for(let i=0;i<max;i++){
  // Keep the real login limiter unchanged; stagger the shared loopback
  // fixture outside the measured interval instead of opening extra sessions.
  if(i&&i%localLoginBatch===0){console.log(JSON.stringify({kind:'login-pacing',completed:i,total:max,waitMs:localLoginWindow}));await sleep(localLoginWindow);}
  const c=fixture.player(i,opts); let okay=true;
  for(const p of fixture.initialize(c,i,opts)){
   const r=await request(c,p);if(r.code>=400||r.code===0||fixture.checkInitialize?.(c,p,r)===false){
     const key=p.tag+':'+r.code+':'+JSON.stringify(r.body??r.message??'').slice(0,120);loginErrors[key]=(loginErrors[key]??0)+1;okay=false;break;
   }
  }
  if(okay)clients.push(c);else if(++k>=5)break;
 }
 console.log(JSON.stringify({kind:'initialize',checked:max,ok:clients.length,ms:Date.now()-t0,loginErrors,build:pre.build,cpu:process.version}));
 if(clients.length<sizes[0])throw Error('Insufficient authenticated synthetic accounts for test');
 const gate=process.env.AURALIS_SYNTHETIC_PAIR_GATE;
 if(gate){
  const name=process.env.AURALIS_SYNTHETIC_PAIR_ID;
  if(!/^\/tmp\/auralis-load-pair-[a-zA-Z0-9]+$/.test(gate)||!['offset','base'].includes(name))throw Error('Bad local pair gate');
  fs.writeFileSync(path.join(gate,name+'.ready'),'authenticated only\n',{flag:'wx',mode:0o600});
  const end=Date.now()+900000;
  while(!fs.existsSync(path.join(gate,name+'.go'))){
   if(Date.now()>end)throw Error('Local pair gate timed out');
   await sleep(250);
  }
 }

 for(const n of sizes){
  if(n>clients.length)break;
  let stop=false;
  for(const mode of (opts.modes??['clustered','dispersed'])){
   if(fixture.beforeStage)await fixture.beforeStage(clients.slice(0,n),mode,opts,request);
   if(process.env.AURALIS_HTTP_RELAY_TEST==='1'){
    const root=path.dirname(process.argv[2]), ready=path.join(root,'lab-relay-ready');
    fs.writeFileSync(path.join(root,'lab-relay-prepare'),'prepare local fixture sockets\n',{flag:'wx',mode:0o600});
    const end=Date.now()+15000;
    while(!fs.existsSync(ready)){
     if(Date.now()>end||fs.existsSync(path.join(root,'lab-relay-failed')))throw Error('Local relay preparation failed');
     await sleep(20);
    }
    const s=JSON.parse(fs.readFileSync(ready,'utf8'));
    if(s.requested!==n||s.free<n)throw Error('Relay socket pool incomplete');
    console.log(JSON.stringify({kind:'lab-relay-preopen',...s}));
   }

   if(process.env.AURALIS_PREOPEN_HTTP_TEST==='1'){
    // Keep the ordinary account logins and world entry. Warm only the same
    // loopback HTTP agent with valid, synthetic read-only session requests.
    const begin=performance.now();
    const warmed=await Promise.all(clients.slice(0,n).map(c=>request(c,fixture.health())));
    if(warmed.some(r=>r.code!==200))throw Error('Local pre-open failed authenticated session check');
    await sleep(20);
    const free=Object.values(agent.freeSockets).reduce((sum,list)=>sum+list.length,0);
    if(free<n)throw Error('Local pre-open did not establish the entire socket pool: '+free+'/'+n);
    console.log(JSON.stringify({kind:'preopen-http',free,requested:n,ms:performance.now()-begin}));
   }

   const pid=Number(process.env.AURALIS_CPU_SAMPLE_PID||0);
   if(pid){if(!Number.isSafeInteger(pid)||pid<=1||!opts.ephemeral)throw Error('invalid fixture PID');process.kill(pid,'SIGUSR2');}
   const r=await stage(clients.slice(0,n),mode);
   if(pid)process.kill(pid,'SIGUSR2');
   const bad=Object.entries(r.all.codes).filter(([k])=>+k<200||+k>=400).reduce((a,[k,v])=>a+v,0);
   r.stopReason=bad/r.all.requests>.02?'more than 2% request errors':r.all.p95>450?'p95 above 450ms':r.skip/(r.skip+r.projectedPeak)>.03?'over 3% schedule slots missed':null;
   console.log(JSON.stringify({kind:'stage',...r}));
   if(r.stopReason)stop=true;
   await sleep(1100);
  }
  if(stop)break;
 }
 agent.destroy();
}
run().catch(e=>{console.error(e.stack);agent.destroy();process.exitCode=1;});
