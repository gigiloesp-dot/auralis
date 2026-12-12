import assert from 'node:assert/strict';
import { mkdir,open,readFile,writeFile } from 'node:fs/promises';
import { resolve,join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import { freemem } from 'node:os';
import { setTimeout as sleep } from 'node:timers/promises';
import { performance,monitorEventLoopDelay } from 'node:perf_hooks';

const [rootArg,runArg,durationsArg='1800']=process.argv.slice(2);
const root=resolve(rootArg??''),run=resolve(runArg??''),sustain=Number(durationsArg);
assert.ok(root.endsWith('/auralis-pilot/v2')&&run.startsWith(root.slice(0,-2)+'runs/'));
assert.ok(sustain===1800||sustain===15);
const data=join(run,'data');
await mkdir(run,{mode:0o700}); await mkdir(data,{mode:0o700});
const json=await open(join(run,'pilot.jsonl'),'wx',0o600);
const hist=[];
async function note(kind,row={}){
 const x={kind,utc:new Date().toISOString(),...row}; await json.write(JSON.stringify(x)+'\n');await json.sync();
 console.log(JSON.stringify(x));
}
const mb=1024**2,source=p=>pathToFileURL(join(root,p)).href;
const {createAccounts}=await import(source('server/accounts.mjs'));
const {createCharacter}=await import(source('game/js/characters/Character.js'));
const {capitalTown}=await import(source('game/js/world/towns.js'));
const {hotp}=await import(source('server/adminMfa.mjs'));
const {provisionChannelEpochLedgers}=await import(source('server/channelBridge/bridge/channel-epoch-ledger.mjs'));
const pre=freemem()/mb; assert.ok(pre>4096,'allocation has insufficient ambient free RAM even for pilot');
const host='auralis-limited-fixture.ts.net', ownerEmail='soak-owner@example.invalid';
const password='Only synthetic limited soak 2026';
const channelIds=['CH-1','CH-2','CH-3','CH-4','CH-5'];
provisionChannelEpochLedgers(data,channelIds);
const local=createAccounts({dataDir:data,ownerCanonical:'email:'+ownerEmail});
async function seed(email,i){
 await local.registerEmail({email,password,age:30,confirmPassword:password});
 const a=local.authenticate((await local.login({email,password})).token);
 local.acceptRules(a,{accept:true,version:local.rulesStatus(a).version});
 if(i<0)return null;
 const region=['forest','ancient','desert'][i%3], {x,y}=capitalTown(region).spawn;
 const who={email,id:i,region,x,y,visit:String(Date.now()+i)+'-a',seq:0,gold:6200+i};
 local.putSlot(a,1,{version:3,...createCharacter({name:'Soak'+(i+1),classId:'warrior',level:12,gold:who.gold,region,x,y})});
 return who;
}
await seed(ownerEmail,-1);
const clients=[];for(let i=0;i<6;i++)clients.push(await seed('soak-'+i+'@example.invalid',i));
const totp=randomBytes(20);
await writeFile(join(data,'.admin-mfa-v1.json'),JSON.stringify({secret:totp.toString('hex'),last:-1,codes:[]}),{flag:'wx',mode:0o600});
const profilePath=join(data,'release-profile.fixture.json');
await writeFile(profilePath,JSON.stringify({version:1,channels:channelIds.map((id,i)=>({id,enabled:i<3,capacity:2})),
 qualification:{host:'linux',capacityWorkers:3,simultaneous:6,perChannel:2,durationSeconds:300,memoryPreset:'limited-v1',revision:'0'.repeat(40),
 verified:{windows:true,backupRestore:true,rollback:true,mixedGameplay:true,noDroppedUpdates:true}}}),{flag:'wx',mode:0o600});
const options=['SHARED_FIELD_COMBAT','SHARED_FIELD_AUTHORITY','SHARED_FIELD_ACTIONS','PRIVATE_INSTANCES','SHARED_FIELD_SKILLS','SHARED_FIELD_AI','AUTHORED_BASIC','ENEMY_ABILITIES'];
const child=spawn(process.execPath,[join(root,'server/start.mjs')],{cwd:root,env:{PATH:process.env.PATH,HOST:'127.0.0.1',PORT:'0',AURALIS_PRIVATE_ORIGIN:'https://'+host,AURALIS_OPERATOR_CANONICAL:'email:'+ownerEmail,
 AURALIS_CHANNEL_PROFILE_FILE:profilePath,AURALIS_DATA_DIR:data,AURALIS_DIAG_DIR:join(data,'diag'),...Object.fromEntries(options.map(x=>['AURALIS_'+x,'1']))},stdio:['ignore','pipe','inherit']});
const exited=once(child,'exit');
let stop=false,stopWhy='',url,bootTimer, watchdog;
for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>{stop=true;stopWhy=sig;});
async function call(actor,path,body,method){
 const start=performance.now(), headers={'x-forwarded-host':host,'x-forwarded-proto':'https','tailscale-user-login':actor.email,...(actor.cookie?{cookie:actor.cookie}:{}),...(actor.binding?{'x-auralis-channel':actor.binding.token}:{})};
 const r=await fetch(url+'/api/'+path,{method:method??(body===undefined?'GET':'POST'),signal:AbortSignal.timeout(6000),
 headers:{...headers,...(body===undefined?{}:{'content-type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body)});
 const x=await r.json(); return {r,x,ms:performance.now()-start};
}
function ok(answer,label){assert.equal(answer.r.status,200,label+': '+answer.r.status+' '+(answer.x.reason??answer.x.error??''));return answer.x}
async function login(actor){const a=await call(actor,'login',{email:actor.email,password});ok(a,'login');actor.cookie=a.r.headers.get('set-cookie').split(';')[0];}
const admin={email:ownerEmail};
async function pick(actor,id,ticket){
 const prior=actor.binding?.token, out=ok(await call(actor,'channels/select',{slot:1,channel:id,visit:actor.visit,...(ticket?{ticket,epoch:prior}:{})}),'select');
 assert.ok(out.ok&&out.binding?.channel===id);actor.binding=out.binding; assert.equal(out.character.gold,actor.gold);
}
async function presence(actor,{move=true}={}){
 const seq=++actor.seq;
 const x=actor.x+(move?([0,5,10,5][Math.floor(seq/4)%4]):0);
 const a=await call(actor,'world/presence',{slot:1,seq,visit:actor.visit,area:actor.region,x,y:actor.y,fieldTupleWire:1});
 const out=ok(a,'presence');assert.ok(out.self);assert.equal(out.channelId,actor.binding.channel);assert.equal(out.position.area,actor.region);
 actor.lastPose=out.position;
 actor.minX=Math.min(actor.minX??Infinity,out.position.x);actor.maxX=Math.max(actor.maxX??-Infinity,out.position.x);
 return a.ms;
}
async function sample(phase,epoch,extra={}){
 const status=ok(await call(admin,'admin/channels'),'status');
 const health=ok(await call(admin,'admin/monitor?kind=benchmark-memory&limit=1'),'coordinator health').health;
 assert.ok(health&&health.errors5xx===0);
 const workers=status.channels.filter(c=>c.enabled);
 assert.deepEqual(workers.map(c=>c.id),['CH-1','CH-2','CH-3']);
 assert.ok(workers.every(c=>c.capacity===2&&c.simulation&&!c.maintenance&&!c.memoryPressure));
 assert.ok(status.channels.filter(c=>!c.enabled).every(c=>!c.simulation));
 assert.equal(status.coordinator.memoryPreset,'limited-v1');
 const procs=[status.coordinator,...workers.map(x=>x.simulation)];
 const rss=procs.reduce((sum,p)=>sum+p.rss,0)/mb, available=freemem()/mb;
 assert.ok(rss<1250&&available>=2500,'pilot resource floor/ceiling hit');
 const prev=hist.at(-1), now=performance.now();
 const snapshot={elapsed:Math.round((now-epoch)/1000),phase,online:workers.map(c=>c.online),active:workers.map(c=>c.simulation.active),
  coordinatorHeapMiB:health.heapMiB,workerTicks:workers.map(c=>c.simulation.ticks),workerLateTicks:workers.map(c=>c.simulation.lateTicks),workerMaxTickGapMs:workers.map(c=>c.simulation.maxTickGapMs),
  rssMiB:procs.map(p=>Math.round(p.rss/mb)),ramAvailableMiB:Math.round(available),cpuUs:procs.map(p=>p.cpuUs),loopsMs:workers.map(c=>c.simulation.loopP99Ms),cpuCores:prev?procs.map((p,i)=>Number(((p.cpuUs-prev.cpuUs[i])/1000/(now-prev.at)).toFixed(3))):null,...extra};
 if(snapshot.cpuCores&&snapshot.cpuCores.reduce((a,b)=>a+b,0)>1.65&&hist.at(-1)?.cpuCores?.reduce((a,b)=>a+b,0)>1.65)throw Error('repeated excessive pilot CPU');
 hist.push({...snapshot,at:now});await note('sample',snapshot);return snapshot;
}
const pause=ms=>sleep(ms);
async function leave(actor){
 await ok(await call(actor,'world/leave',{slot:1,visit:actor.visit,characterSwitch:true}),'leave');
 const a=ok(await call(actor,'account'),'account before save');
 const s=ok(await call(actor,'slots/1',{visit:actor.visit,character:a.slots[0],revision:a.fieldVersions[0],transaction:'pilot-'+actor.id+'-'+String(Date.now())},'PUT'),'save');
 assert.ok(s.ok);
 assert.ok(ok(await call(actor,'channels/release',{slot:1,visit:actor.visit}),'release').ok);
 actor.binding=null;
 const after=ok(await call(actor,'account'),'reopen saved slot');
 assert.equal(after.slots[0].gold,actor.gold);assert.equal(after.slots[0].region,actor.region);
 if(actor.lastPose) assert.ok(Math.hypot(after.slots[0].x-actor.lastPose.x,after.slots[0].y-actor.lastPose.y)<=1,'saved position differs from authoritative pose');
 return after.slots[0];
}
function summary(series){const s=[...series].sort((a,b)=>a-b);return {n:s.length,p50:Number(s[Math.floor((s.length-1)*.5)]?.toFixed(2)),p99:Number(s[Math.floor((s.length-1)*.99)]?.toFixed(2)),max:Number(s.at(-1)?.toFixed(2))}}
const lat=[[],[],[]], BATCH=150, active=[];
const epoch=performance.now(), loop=monitorEventLoopDelay({resolution:20});loop.enable();
let result=false;
try{
 url=await new Promise((ok,bad)=>{let buf='';bootTimer=setTimeout(()=>bad(Error('startup deadline')),20000);
 child.stdout.on('data',d=>{buf=(buf+d).slice(-4096);const u=buf.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];if(u)ok(u)});child.once('exit',c=>bad(Error('coordinator exit '+c)));child.once('error',bad)});
 await login(admin);
 assert.ok(ok(await call(admin,'admin/mode',{active:true,mfaCode:hotp(totp,Math.floor(Date.now()/30000))}),'synthetic operator').active);
 totp.fill(0);
 await note('started',{targetSeconds:sustain,cap:[2,2,2],cadenceMs:BATCH,scope:'Linux loopback synthetic, no full recovery/100/Windows certification'});
 await sample('idle',epoch);
 // Maintain bounds during any awaited transition without increasing game traffic.
 watchdog=setInterval(()=>{if(freemem()/mb<2500){stop=true;stopWhy='ambient memory floor';}},2000);
 for(let i=0;i<6;i++){
  const c=clients[i];await login(c);await pick(c,channelIds[i%3]);await presence(c,{move:false});active.push(c);
  if(i%2===1){
    const until=performance.now()+Math.min(5000,1000+sustain*100);
    while(performance.now()<until){if(stop)throw Error(stopWhy);await Promise.all(active.map(p=>presence(p)));await pause(BATCH);}
    const s=await sample('ramp-'+(i+1),epoch);assert.equal(s.online.reduce((a,b)=>a+b),i+1);
  }
 }
 const onset=performance.now(),deadline=onset+sustain*1000;
 let tick=onset,nextSample=onset+1000,cycles=0;
 while(performance.now()<deadline){
  if(stop||child.exitCode!==null)throw Error(stopWhy||'coordinator terminated');
  if(performance.now()>=nextSample){
   const s=await sample('sustain',onset,{cycles});assert.deepEqual(s.online,[2,2,2]);assert.deepEqual(s.active,[2,2,2]);nextSample+=sustain===1800?30000:5000;
  }
  const p=await Promise.all(active.map(a=>presence(a)));p.forEach((v,i)=>lat[active[i].id%3].push(v));cycles++;
  tick+=BATCH;await pause(Math.max(0,tick-performance.now()));
 }
 const duration=(performance.now()-onset)/1000; assert.ok(duration>=sustain);
 assert.ok(lat.every(l=>l.length>=Math.floor(sustain*1000/BATCH*2*.95)),'insufficient pilot update cadence');
 // Exercise one real channel move with a freed destination seat, separate from the six-actor timed window.
 await leave(clients[1]);
 const one=clients[0],target='CH-2';
 const intent=ok(await call(one,'channels/prepare',{slot:1,channel:target,visit:one.visit}),'prepare switch');
 assert.ok(intent.ok&&intent.waitMs===10000&&intent.ticket);
 const ready=performance.now()+intent.waitMs+100;
 while(performance.now()<ready){if(stop)throw Error(stopWhy);await Promise.all(clients.filter(c=>c.binding).map(c=>presence(c)));await pause(450);}
 await pick(one,target,intent.ticket);await presence(one,{move:false});
 for(const c of clients.filter(c=>c.binding))await leave(c);
 const drain=await sample('drained',epoch);assert.deepEqual(drain.online,[0,0,0]);assert.deepEqual(drain.active,[0,0,0]);
 const samples=hist.filter(s=>s.phase==='sustain');
 const first=samples[0],last=samples.at(-1);
 result=true;
 await note('completed',{sustainSeconds:Number(duration.toFixed(3)),cycles,perChannelLatencyMs:lat.map(summary),
  sampledRssRangeMiB:[0,1,2,3].map(i=>[Math.min(...samples.map(s=>s.rssMiB[i])),Math.max(...samples.map(s=>s.rssMiB[i]))]),
  coordinatorHeapRangeMiB:[Math.min(...samples.map(s=>s.coordinatorHeapMiB)),Math.max(...samples.map(s=>s.coordinatorHeapMiB))],
  rssDeltaMiB:first.rssMiB.map((v,i)=>last.rssMiB[i]-v),minAmbientRamMiB:Math.min(...samples.map(s=>s.ramAvailableMiB)),
  coordinatesMoved:clients.map(c=>Math.round(c.maxX-c.minX)),verifiedSaveSlots:clients.length,postDrain:drain.active,clientLoopP99Ms:Number((loop.percentile(99)/1e6).toFixed(2))});
}catch(e){
 await note('interrupted',{reason:e.message});process.exitCode=1;
}finally{
 clearInterval(watchdog);clearTimeout(bootTimer);loop.disable();
 if(child.exitCode===null&&child.signalCode===null)child.kill();
 await exited;await json.close();
}
