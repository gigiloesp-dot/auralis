import {fork} from 'node:child_process';
import {mkdtempSync,mkdirSync,rmSync,readFileSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join} from 'node:path';import {fileURLToPath} from 'node:url';
import {createHash,randomBytes} from 'node:crypto';import {performance} from 'node:perf_hooks';
import assert from 'node:assert/strict';
if(process.env.AURALIS_HTTP_SHADOW_HARNESS!=='1')throw Error('disabled unless fixture harness is enabled');
const {simulation,places,actions}=await import('./authored-fixture.mjs');
const {createAccounts}=await import('../combined-long/server/accounts.mjs');
const dir=mkdtempSync(join(tmpdir(),'auralis-http-shadow-')),users=simulation().roster,points=places();
const password=randomBytes(24).toString('hex'),digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const appPath=(shadow)=>fileURLToPath(new URL(shadow?'./runtime/server/start.mjs':'../combined-long/server/start.mjs',import.meta.url));
async function seed(there){
 const store=createAccounts({dataDir:there,clock:()=>100000});
 for(const hero of users){
  const {token}=await store.register({username:hero.name,password}),h=store.authenticate(token);store.putSlot(h,1,hero);
 }
}
async function trial(mode){
 const there=join(dir,mode);mkdirSync(there);await seed(there);
 const localFile=join(there,'shadow.jsonl');
 const p=fork(appPath(mode!=='native'),[],{cwd:there,execArgv:['--import',fileURLToPath(new URL('./clock.mjs',import.meta.url))],stdio:['ignore','pipe','pipe','ipc'],
  env:{PATH:process.env.PATH,HOST:'127.0.0.1',PORT:'0',LANG:'C.UTF-8',AURALIS_DATA_DIR:there,
   AURALIS_SHARED_FIELD_COMBAT:'1',AURALIS_SHARED_FIELD_AUTHORITY:'1',AURALIS_SHARED_FIELD_ACTIONS:'1',AURALIS_SHARED_FIELD_SKILLS:'1',AURALIS_AUTHORED_BASIC:'1',AURALIS_ENEMY_ABILITIES:'1',
   ...(mode==='on'?{AURALIS_HTTP_SHADOW_TEST:'1',AURALIS_LOCAL_SHADOW_PATH:localFile}:{})}});
 let stderr='';p.stderr.on('data',d=>{stderr+=d;});
 try{
  const url=await new Promise((ok,bad)=>{
   let s='';p.stdout.on('data',d=>{s+=d;const m=s.match(/http:\/\/127\.0\.0\.1:[0-9]+/);if(m)ok(m[0]);});
   p.once('error',bad);p.once('exit',c=>bad(Error('exit '+c+' '+stderr)));
  });
  const call=async(path,cookie,body)=>{
   const began=performance.now(),res=await fetch(url+path,{method:body?'POST':'GET',headers:{...(cookie?{cookie}:{}),...(body?{'content-type':'application/json'}:{})},body:body&&JSON.stringify(body),signal:AbortSignal.timeout(10000)});
   const value=await res.json();return {status:res.status,value,cookie:res.headers.get('set-cookie')?.split(';')[0],ms:performance.now()-began};
  };
  const time=clock=>new Promise((resolve,reject)=>{
   p.once('message',m=>{if(m.clock===clock)resolve();else reject(Error('test clock mismatch'));});p.send({clock});
  });
  const scenario=[];
  const rawCmd=(i,seq)=>({area:'forest',slot:1,visit:'100000-'+i,seq,x:users[i].x,y:users[i].y,screenFacing:0,motionWire:1});
  assert.equal((await call('/api/world/presence',null,{...rawCmd(0,1),skill:{id:'assassin_9',seq:8,targetId:points[0].target.id}})).status,401);
  const cookies=[];
  for(const [i,hero] of users.entries()){
   const login=await call('/api/login',null,{username:hero.name,password});
   assert.equal(login.status,200,JSON.stringify(login.value));assert(login.cookie);
   cookies.push(login.cookie);
   const v=login.value.rules.version;
   assert.equal((await call('/api/world/presence',login.cookie,rawCmd(i,1))).status,428);
   assert.equal((await call('/api/rules/accept',login.cookie,{version:v,accept:true})).status,200);
  }
  const lives=[null,null],times=[],commandsTimes=[];
  function extract(r,i,seq){
   assert.equal(r.status,200,JSON.stringify(r.value));
   const b=r.value,id=points[i].target.id,m=b.field?.find(x=>x.id===id);
   assert(m,JSON.stringify({id,field:b.field?.map(x=>x.id)}));lives[i]=m.life;
   return {seq,i,hp:m.hp,shots:(b.heroShots??[]).map(({id,...x})=>x),
    hits:(b.battleHits??[]).map(h=>({id:h.id,at:h.at,amount:h.amount})),
    skill:b.skill&&{ok:b.skill.ok,seq:b.skill.seq,id:b.skill.id,reason:b.skill.reason,cooldownUntil:b.skill.cooldownUntil},combat:b.combat};
  }
  for(const {seq,marks} of actions){
   await time(100000+seq*100);
   for(const i of [0,1]){
    const cmd=rawCmd(i,seq),id=points[i].target.id,facing=Math.atan2(points[i].target.y-users[i].y,points[i].target.x-users[i].x);
    const action=marks.find(m=>m==='basic-archer'?i===1:i===0);
    if(action?.startsWith('basic'))cmd.strike={id:seq,target:id,life:lives[i],facing};
    else if(action)cmd.skill={seq,id:action==='quick'?'assassin_9':'assassin_12',targetId:id,facing};
    const r=await call('/api/world/presence',cookies[i],cmd);
    scenario.push(extract(r,i,seq));
    if(seq>10)times.push(r.ms);if(action)commandsTimes.push(r.ms);
    if((seq===2&&i===0)||(seq===8&&i===0)){
     const repeated=await call('/api/world/presence',cookies[i],cmd);
     const retry=extract(repeated,i,seq);
     if(seq===2)assert.equal(retry.combat.reason,'duplicate');
     if(seq===8)assert.equal(retry.skill.ok,true);
     assert.equal(retry.hp,scenario.at(-1).hp);assert.deepEqual(retry.hits,scenario.at(-1).hits);
     scenario.push({...retry,retried:true});
    }
   }
  }
  const receipts=users.map(hero=>{
   const f=join(there,createHash('sha256').update(hero.name).digest('hex')+'.json');
   return (JSON.parse(readFileSync(f,'utf8')).fieldRewards?.[0]??[]).map(({id,...x})=>x);
  });
  assert.equal(receipts[0].filter(x=>x.skill==='assassin_9').length,1);assert.equal(receipts[0].filter(x=>x.skill==='assassin_12').length,1);
  let rows=[];
  if(mode==='on'){
   let chain='';
   rows=readFileSync(localFile,'utf8').trim().split('\n').map(l=>{const x=JSON.parse(l);chain=digest([chain,x.row]);assert.equal(x.chain,chain);return x.row;});
   assert.equal(rows.length,6);
   assert.deepEqual(rows.map(x=>[x.type,x.serial]),[['basic',2],['basic',3],['skill',8],['skill',17],['skill',24],['basic',30]]);
   assert(!stderr.includes('Local shadow disabled'));
  }else assert(!existsSync(localFile));
  const stats=a=>{a.sort((x,y)=>x-y);return {n:a.length,p50:a[Math.ceil(a.length*.5)-1],p95:a[Math.ceil(a.length*.95)-1]};};
  return {scenario,receipts,summary:{mode,rows:rows.length,polls:stats(times),commandPolls:stats(commandsTimes)}};
 }finally{p.kill('SIGTERM');await new Promise(r=>p.exitCode!==null||p.signalCode!==null?r():p.once('exit',r));}
}
try{
 const native=await trial('native'),off=await trial('off'),on=await trial('on');
 for(const item of [off,on]){assert.deepEqual(item.scenario,native.scenario);assert.deepEqual(item.receipts,native.receipts);}
 const frame=(tick,i)=>native.scenario.find(r=>r.seq===tick&&r.i===i&&!r.retried);
 const hits=(i,ticks)=>ticks.map(tick=>({tick,damage:frame(tick,i).hits.filter(x=>x.at===100000+tick*100).map(h=>h.amount)}));
 const slash=hits(0,[8,10,12]),poison=hits(0,[27,37,47]),projectile=hits(1,[5]);
 assert(slash.every(x=>x.damage.length===1));assert(poison.every(x=>x.damage.length===1));assert(projectile[0].damage.length===1);
 assert.equal(frame(24,0).skill.reason,'cooldown');assert.equal(frame(57,0).hp,frame(56,0).hp);
 console.log(JSON.stringify({loopback:true,parity:true,authRulesGate:true,receivedSkillReceipts:native.receipts[0].length,slash,poison,projectile,poisonExpiryProof:'no fourth tick at 57',trials:[native.summary,off.summary,on.summary]},null,2));
}finally{rmSync(dir,{recursive:true,force:true});}
