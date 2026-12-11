'use strict';
// Loopback-only control. No game code, logins, external targets or real data.
const assert=require('node:assert/strict');
const http=require('node:http');
const {performance,monitorEventLoopDelay}=require('node:perf_hooks');
const {spawn}=require('node:child_process');
const readline=require('node:readline');
const {setTimeout:sleep}=require('node:timers/promises');
const bytes=Buffer.from(JSON.stringify({actors:Array.from({length:56},(_,i)=>[
 i,550+i,223-i,100,100,1,false,'fixture-'+i+'-'+('terrain-'.repeat(22))
])}));
const env=process.env;
if(env.AURALIS_LOCAL_TRANSPORT_TEST!=='1')throw Error('Explicit local diagnostic flag required');
if(process.argv[2]==='server'){
 const duty=Number(process.argv[3]);
 if(![0,13].includes(duty))throw Error('Unexpected toy CPU duty');
 const server=http.createServer((req,res)=>{
  const arrive=Date.now();
  if(req.method!=='POST'||req.url!=='/fixture'){res.writeHead(404).end();return;}
  let size=0;req.on('data',d=>{size+=d.length;if(size>512)req.destroy();});
  req.on('end',()=>res.writeHead(200,{'content-type':'application/json','content-length':bytes.length,
   'x-toy-arrive':arrive,'x-toy-ready':Date.now()}).end(bytes));
 });
 if(duty)setInterval(()=>{const end=performance.now()+duty;while(performance.now()<end){}},25).unref();
 server.listen(0,'127.0.0.1',()=>console.log(server.address().port));
 setTimeout(()=>server.closeAllConnections(),45000).unref();
 setTimeout(()=>process.exit(0),47000).unref();
}else{
 if(process.argv.length!==2)throw Error('No external endpoints accepted');
 const cpu=env.AURALIS_TOY_SERVER_CPU??'4';
 if(!/^[0-8](,[0-8])?$/.test(cpu))throw Error('Unexpected fixture CPU scope');
 const a=new http.Agent({keepAlive:true,maxSockets:128,maxFreeSockets:128,timeout:6000});
 const latency=(s,q)=>s[Math.min(s.length-1,Math.ceil(q*s.length)-1)];
 function send(port){
  const issued=performance.now(),at=Date.now(),payload='{"position":12}';
  return new Promise(resolve=>{
   let flushed=null;
   const q=http.request({hostname:'127.0.0.1',port,path:'/fixture',method:'POST',agent:a,headers:{'content-type':'application/json','content-length':Buffer.byteLength(payload)}},res=>{
    const incoming=[];
    res.on('data',x=>incoming.push(x));res.on('error',()=>resolve({code:0}));res.on('end',()=>{
     const parsed=JSON.parse(Buffer.concat(incoming));
     if(parsed?.actors?.length!==56){resolve({code:0});return;}
     resolve({code:res.statusCode,ms:performance.now()-issued,flush:flushed,
      before:Math.max(0,+res.headers['x-toy-arrive']-at),handler:+res.headers['x-toy-ready']-+res.headers['x-toy-arrive'],reused:q.reusedSocket===true});
    });
   });
   q.on('finish',()=>{flushed=performance.now()-issued;});
   q.on('error',()=>resolve({code:0}));q.setTimeout(5000,()=>q.destroy(Error('local control timeout')));q.end(payload);
  });
 }
 async function trial(duty){
  const p=spawn('taskset',['-c',cpu,process.execPath,__filename,'server',String(duty)],{stdio:['ignore','pipe','inherit']});
  const reader=readline.createInterface({input:p.stdout});
  try{
   const first=await reader[Symbol.asyncIterator]().next(),port=Number(first.value);
   assert.ok(Number.isInteger(port)&&port>1024&&port<65536);
   for(let i=0;i<4;i++)assert.equal((await send(port)).code,200);
   const begin=performance.now()+1000,stop=begin+15000,actors=Array.from({length:100},(_,i)=>({next:begin+i*2.5,pending:false}));
   const hist=monitorEventLoopDelay({resolution:10});hist.enable();
   let skip=0,errors=0;const inflight=new Set(),results=[];
   while(performance.now()<stop){
    const t=performance.now();
    for(const c of actors){
     if(t<c.next)continue;c.next+=250;
     if(c.pending){skip++;continue;}
     c.pending=true;
     let j;
     j=send(port).then(r=>{if(r.code===200)results.push(r);else errors++;}).finally(()=>{c.pending=false;inflight.delete(j);});
     inflight.add(j);
    }
    await sleep(3);
   }
   await Promise.all(inflight);hist.disable();
   assert.ok(results.length>0);
   results.sort((x,y)=>x.ms-y.ms);const times=results.map(x=>x.ms);
   console.log(JSON.stringify({duty,bodyBytes:bytes.length,ok:results.length,skip,errors,
    p95:latency(times,.95),p99:latency(times,.99),max:results.at(-1),clientLoopMaxMs:hist.max/1e6}));
  }finally{reader.close();a.destroy();p.kill();}
 }
 (async()=>{for(const d of [0,13])await trial(d);})().catch(err=>{console.error(err.message);process.exitCode=1;});
}
