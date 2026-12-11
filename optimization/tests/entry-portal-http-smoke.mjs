import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {dirname,join,resolve} from 'node:path';
import {spawn,spawnSync} from 'node:child_process';
import {setTimeout as wait} from 'node:timers/promises';
const [source,harness]=process.argv.slice(2).map(p=>resolve(p)),fixture=mkdtempSync('/tmp/auralis-http-load-');
let server;
try{
 const seeded=spawnSync(process.execPath,[join(harness,'seed.mjs'),source,fixture,'clustered','3'],{env:{PATH:process.env.PATH,AURALIS_SYNTHETIC_HTTP_LOAD:'1'},stdio:['ignore','ignore','pipe']});
 if(seeded.status!==0)throw Error('Local test fixtures failed: '+seeded.stderr.toString().slice(0,200));
 const {rows,password}=JSON.parse(readFileSync(join(fixture,'login-fixtures.json'),'utf8'));
 const env={PATH:process.env.PATH,HOME:process.env.HOME,LC_ALL:'C.UTF-8',TZ:'UTC',HOST:'127.0.0.1',PORT:'0',AURALIS_DATA_DIR:join(fixture,'data'),AURALIS_ENTRY_PORTAL_TEST:'1',
  AURALIS_SHARED_FIELD_COMBAT:'1',AURALIS_SHARED_FIELD_AUTHORITY:'1',AURALIS_SHARED_FIELD_ACTIONS:'1',AURALIS_AUTONOMOUS_COMBAT:'1',AURALIS_SHARED_FIELD_SKILLS:'1',AURALIS_PRIVATE_INSTANCES:'1',AURALIS_SNAPSHOT_GRID:'1'};
 server=spawn(process.execPath,[join(source,'server/start.mjs')],{cwd:fixture,env,stdio:['ignore','pipe','pipe']});
 const origin=await new Promise((ok,fail)=>{
  let seen='',err='';const timer=setTimeout(()=>fail(Error('Local lab listener failed to start')),10000);
  server.stdout.on('data',d=>{
   seen=(seen+d).slice(-4096);
   const v=seen.match(/http:\/\/127\.0\.0\.1:[0-9]{2,5}/);if(v){clearTimeout(timer);ok(v[0]);}
  });
  server.stderr.on('data',d=>{err=(err+d).slice(-400);});
  server.once('error',fail);server.once('exit',()=>{clearTimeout(timer);fail(Error('Local lab process exited '+err));});
 });
 async function request(client,path,payload){
  const res=await fetch(origin+path,{method:payload===undefined?'GET':'POST',
   headers:{...(client.cookie?{cookie:client.cookie}:{}),...(payload===undefined?{}:{'content-type':'application/json'})},
   ...(payload===undefined?{}:{body:JSON.stringify(payload)})});
  const cookie=res.headers.get('set-cookie');if(cookie)client.cookie=cookie.split(';')[0];
  return {status:res.status,value:await res.json()};
 }
 const clients=[];
 for(let i=0;i<rows.clustered.length;i++){
  const c={visit:'428-'+(i+1).toString(36),row:rows.clustered[i],seq:0};
  assert.equal((await request(c,'/api/login',{username:c.row.username,password})).status,200);
  clients.push(c);
 }
 const [entrant,resident,other]=clients,unauth={};
 const entry='/api/lab/world-entry',presence='/api/world/presence';
 const input=(c,extra={})=>({slot:1,visit:c.visit,area:c.row.region,...c.row.point,seq:++c.seq,...extra});
 const portal=(c,op,extra={})=>request(c,entry,{op,slot:1,visit:c.visit,...extra});
 const seen=(d)=>d.value.players?.some(p=>p.name===entrant.row.username)===true;
 assert.equal((await portal(unauth,'prepare')).status,401);
 let proof=await portal(entrant,'prepare');assert.equal(proof.status,200);assert.ok(proof.value.field.length>0);
 const epoch=proof.value.epoch;
 let ordinary=await request(resident,presence,input(resident));assert.equal(ordinary.status,200);assert.equal(seen(ordinary),false);
 assert.equal((await request(entrant,presence,input(entrant,{labEntry:1,epoch,ack:proof.value.seq}))).status,409);
 assert.equal((await request(other,presence,input(other,{labEntry:1,epoch,ack:proof.value.seq}))).status,409);
 assert.equal((await portal(entrant,'poll',{epoch,ack:proof.value.seq,sceneReady:false})).status,409);
 let ready=false,saw=0;
 const t=performance.now();
 for(let i=0;i<8;i++){
  const previous=proof.value.seq;
  proof=await portal(entrant,'poll',{epoch,ack:previous,sceneReady:true});
  assert.equal(proof.status,200);assert.equal(proof.value.seq,previous+1);
  saw++;
  if(proof.value.ready){ready=true;break;}
  await wait(225);
 }
 assert.ok(ready&&saw>=4&&performance.now()-t>=1000);
 // Still not a live actor before the first attested presence.
 assert.equal(seen(await request(resident,presence,input(resident))),false);
 const admitted=await request(entrant,presence,input(entrant,{labEntry:1,epoch,ack:proof.value.seq,strike:{id:1,target:'synthetic-nothing',life:1}}));
 assert.equal(admitted.status,200);assert.ok(admitted.value.self);assert.equal(admitted.value.combat,null);
 const current=await request(resident,presence,input(resident));assert.equal(seen(current),true);
 assert.equal((await portal(other,'cancel')).status,200);
 if(process.env.AURALIS_TEST_BROWSER_BINARY){
  const c=clients[2];
  // Release the normal login before asking the fixture browser to authenticate.
  assert.equal((await request(c,'/api/logout',{})).status,200);
  const credentials={username:c.row.username,password,visit:'729-browser'};
  await new Promise((ok,fail)=>{
   const child=spawn(process.execPath,[join(dirname(new URL(import.meta.url).pathname),'overlay-dom-smoke.mjs'),process.env.AURALIS_TEST_BROWSER_BINARY,origin],{
    env:{...process.env,AURALIS_TEST_BROWSER_ENTRY:'1',AURALIS_TEST_BROWSER_ACCOUNT:JSON.stringify(credentials)},stdio:'inherit'});
   child.once('error',fail);child.once('exit',code=>code===0?ok():fail(Error('Local fixture browser failed')));
  });
 }
 console.log(JSON.stringify({loopback:true,coldReadonlyPreview:true,unauthenticatedRejected:true,foreignTicketRejected:true,earlyPresenceRejected:true,
  notVisibleBeforeActivation:true,validatedWarmSnapshots:saw,firstActionNotApplied:true,visibleAfterActivation:true}));
}finally{
 if(server&&!server.killed){server.kill();await new Promise(ok=>{server.once('exit',ok);if(server.exitCode!==null)ok();});}
 rmSync(fixture,{recursive:true,force:true});
}
