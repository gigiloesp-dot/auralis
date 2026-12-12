import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm,appendFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import {createAccounts} from './accounts.mjs';
import {createCharacter} from '../game/js/characters/Character.js';
import {provisionChannelEpochLedgers} from './channelBridge/bridge/channel-epoch-ledger.mjs';
const names=['SingleOne','SingleTwo','SingleThree'];
const password='synthetic profile fixture password';
const host='single-fixture.ts.net';
const point={region:'forest',x:9588,y:13713};
const ids=[1,2,3,4,5].map(i=>'CH-'+i);
const rows=ids.map((id,i)=>({id,enabled:i<3,capacity:2}));
const catalog=JSON.stringify({version:1,channels:rows.map(r=>({...r,maintenance:false,draining:false}))});
async function launch(t,dirty=null){
 const data=await mkdtemp(join(tmpdir(),'auralis-single-qualification-'));
 const file=join(data,'fixture-profile.json');
 // Flags below are parser fixtures only. This test is not a capacity soak or
 // OS qualification; it exercises the same production startup branch and IO.
 const q={host:process.platform,capacityWorkers:3,simultaneous:6,perChannel:2,memoryPreset:'limited-v1',durationSeconds:300,revision:'a'.repeat(40),
  verified:{windows:true,backupRestore:true,rollback:true,mixedGameplay:true,noDroppedUpdates:true}};
 await writeFile(file,JSON.stringify({version:1,channels:rows,qualification:q}));
 await writeFile(join(data,'.channel-catalog-v1.json'),catalog);
 provisionChannelEpochLedgers(data,ids);
 const ledger=id=>join(data,'.world-epoch-v2-'+id);
 if(dirty)await appendFile(ledger(dirty),'D\n');
 const acc=createAccounts({dataDir:data});
 for(const name of names){
  const login={email:name.toLowerCase()+'@example.com',password};
  await acc.registerEmail({...login,age:30,confirmPassword:password});
  const {token}=await acc.login(login),a=acc.authenticate(token);
  acc.acceptRules(a,{accept:true,version:acc.rulesStatus(a).version});
  acc.putSlot(a,1,{version:3,...createCharacter({name,classId:'warrior',level:56,gold:100,...point})});
 }
 const flags=['SHARED_FIELD_COMBAT','SHARED_FIELD_AUTHORITY','SHARED_FIELD_ACTIONS','PRIVATE_INSTANCES','SHARED_FIELD_SKILLS','SHARED_FIELD_AI','AUTHORED_BASIC','ENEMY_ABILITIES'];
 const proc=spawn(process.execPath,[new URL('./start.mjs',import.meta.url).pathname],{env:{PATH:process.env.PATH,HOST:'127.0.0.1',PORT:'0',AURALIS_DATA_DIR:data,AURALIS_DIAG_DIR:join(data,'diag'),
  AURALIS_SINGLE_WORLD:'1',AURALIS_PRIVATE_ORIGIN:'https://'+host,AURALIS_CHANNEL_PROFILE_FILE:file,
  ...Object.fromEntries(flags.map(x=>['AURALIS_'+x,'1']))},stdio:['ignore','pipe','pipe']});
 let out='',err='';
 proc.stdout.on('data',d=>out+=d);
 proc.stderr.on('data',d=>err+=d);
 const stopped=once(proc,'exit');
 t.after(async()=>{if(proc.exitCode===null&&proc.signalCode===null){proc.kill();await stopped;}await rm(data,{recursive:true,force:true});});
 for(let i=0;i<200&&!out.match(/http:\/\/127\.0\.0\.1:\d+/)&&proc.exitCode===null;i++)await delay(50);
 return {data,ledger,proc,stopped,get url(){return out.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];},get error(){return err;}};
}
async function auth(url,name){
 const secure={'x-forwarded-host':host,'x-forwarded-proto':'https','tailscale-user-login':name+'@example.com'};
 let cookie,epoch,seq=0;
 const api=async(path,payload)=>{
  const response=await fetch(url+'/api/'+path,{method:payload===undefined?'GET':'POST',headers:{...secure,...(cookie?{cookie}:{}),...(epoch?{'x-auralis-channel':epoch}:{}),...(payload===undefined?{}:{'content-type':'application/json'})},body:payload===undefined?undefined:JSON.stringify(payload)});
  if(path==='login')cookie=response.headers.get('set-cookie')?.split(';')[0];
  const body=await response.json();
  if(body.binding?.token)epoch=body.binding.token;
  return {status:response.status,...body};
 };
 const account=await api('login',{email:name.toLowerCase()+'@example.com',password});
 assert.equal(account.status,200,JSON.stringify(account));
 assert.equal(account.singleWorld,'CH-1');
 return {api,join:channel=>api('channels/select',{slot:1,channel}),presence:()=>api('world/presence',{slot:1,seq:++seq,visit:'905-a',area:point.region,x:point.x,y:point.y,fieldTupleWire:1})};
}
test('production-shaped profile retains two shared-world seats',{skip:process.platform!=='linux',timeout:30000},async t=>{
 const f=await launch(t);assert.ok(f.url,f.error);
 const [a,b,c]=await Promise.all(names.map(n=>auth(f.url,n)));
 assert.equal((await a.join('CH-1')).ok,true);
 assert.equal((await b.join('CH-1')).ok,true);
 assert.equal((await c.join('CH-1')).reason,'full');
 assert.equal((await c.join('CH-2')).reason,'disabled');
 const sa=await a.presence(),sb=await b.presence();
 assert.ok(sa.self,JSON.stringify(sa).slice(0,600));
 assert.ok(sb.self,JSON.stringify(sb).slice(0,600));
 assert.equal((await a.presence()).players.length,1);
 const info=await a.api('channels');assert.equal(info.online,2);
 assert.deepEqual(info.channels.map(r=>[r.id,r.capacity]),[['CH-1',2]]);
 assert.equal(await readFile(join(f.data,'.channel-catalog-v1.json'),'utf8'),catalog);
 assert.equal(await readFile(f.ledger('CH-1'),'utf8'),'AURALIS-CHANNEL-EPOCH/2 CH-1\nC\nD\n');
 assert.equal(await readFile(f.ledger('CH-2'),'utf8'),'AURALIS-CHANNEL-EPOCH/2 CH-2\nC\n');
});
test('production-shaped profile refuses a retired dirty world without editing either epoch',{skip:process.platform!=='linux',timeout:30000},async t=>{
 const f=await launch(t,'CH-2');assert.equal((await f.stopped)[0],1);assert.equal(f.url,undefined);
 assert.match(f.error,/requires clean prior epochs/);
 assert.equal(await readFile(f.ledger('CH-1'),'utf8'),'AURALIS-CHANNEL-EPOCH/2 CH-1\nC\n');
 assert.equal(await readFile(f.ledger('CH-2'),'utf8'),'AURALIS-CHANNEL-EPOCH/2 CH-2\nC\nD\n');
});
test('production-shaped profile leaves dirty CH-1 quarantined and unchanged',{skip:process.platform!=='linux',timeout:30000},async t=>{
 const f=await launch(t,'CH-1');assert.ok(f.url,f.error);
 const a=await auth(f.url,names[0]);
 assert.deepEqual((await a.api('channels')).channels.map(r=>[r.id,r.status]),[['CH-1','maintenance']]);
 assert.equal((await a.join('CH-1')).reason,'maintenance');
 assert.equal(await readFile(f.ledger('CH-1'),'utf8'),'AURALIS-CHANNEL-EPOCH/2 CH-1\nC\nD\n');
});
