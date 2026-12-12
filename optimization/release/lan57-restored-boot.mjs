import assert from 'node:assert/strict';
import { readFile,writeFile,mkdir } from 'node:fs/promises';
import { resolve,join } from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawn} from 'node:child_process';
import {once} from 'node:events';

const [phase,root_]=process.argv.slice(2);
const root=resolve(root_??'');
const profileFile=join(root,'data','release-profile.fixture.json');
const fixture=join(root,'data','recovery-synthetic.fixture.json');
const email='release-integrity@example.invalid';
const password='Only synthetic backup test 7230';
const name='BackupRehearsal';
const spot={region:'forest',x:9588,y:13713};
const fromPath=(file)=>pathToFileURL(join(root,file)).href;
if(phase==='seed'){
 assert.ok(root.endsWith('/auralis-release-check/candidate'));
 await mkdir(join(root,'data'),{recursive:true});
 const {createAccounts}=await import(fromPath('server/accounts.mjs'));
 const {createCharacter}=await import(fromPath('game/js/characters/Character.js'));
 const {provisionChannelEpochLedgers}=await import(fromPath('server/channelBridge/bridge/channel-epoch-ledger.mjs'));
 const ids=['CH-1','CH-2','CH-3','CH-4','CH-5'];
 provisionChannelEpochLedgers(join(root,'data'),ids);
 const acc=createAccounts({dataDir:join(root,'data')});
 await acc.registerEmail({email,password,age:30,confirmPassword:password});
 const a=acc.authenticate((await acc.login({email,password})).token);
 acc.acceptRules(a,{accept:true,version:acc.rulesStatus(a).version});
 acc.putSlot(a,1,{version:3,...createCharacter({name,classId:'warrior',level:12,gold:4723,...spot})});
 const slots=acc.slots(a);assert.equal(slots[0].gold,4723);
 await writeFile(fixture,JSON.stringify({name,slots}),{flag:'wx',mode:0o600});
 const profile={version:1,channels:ids.map((id,i)=>({id,enabled:i<3,capacity:2})),
 qualification:{host:process.platform,capacityWorkers:3,simultaneous:6,perChannel:2,
 durationSeconds:300,memoryPreset:'limited-v1',revision:'0'.repeat(40),
 verified:{windows:true,backupRestore:true,rollback:true,mixedGameplay:true,noDroppedUpdates:true}}};
 await writeFile(profileFile,JSON.stringify(profile),{flag:'wx',mode:0o600});
}else if(phase==='boot'){
 assert.ok(root.endsWith('/restored-simulation'));
 const expected=JSON.parse(await readFile(fixture,'utf8'));
 assert.equal(expected.name,name);
 const start=join(root,'server','start.mjs');
 const flags=['SHARED_FIELD_COMBAT','SHARED_FIELD_AUTHORITY','SHARED_FIELD_ACTIONS','PRIVATE_INSTANCES','SHARED_FIELD_SKILLS','SHARED_FIELD_AI','AUTHORED_BASIC','ENEMY_ABILITIES'];
 const child=spawn(process.execPath,[start],{cwd:root,env:{PATH:process.env.PATH,HOST:'127.0.0.1',PORT:'0',AURALIS_PRIVATE_ORIGIN:'https://auralis-restore-fixture.ts.net',AURALIS_CHANNEL_PROFILE_FILE:profileFile,AURALIS_DATA_DIR:join(root,'data'),AURALIS_DIAG_DIR:join(root,'data','diag'),...Object.fromEntries(flags.map(x=>['AURALIS_'+x,'1']))},stdio:['ignore','pipe','inherit']});
 const exited=once(child,'exit');
 let timer;
 try{
  const url=await new Promise((ok,bad)=>{
   let line='';timer=setTimeout(()=>bad(Error('restored process did not start')),18000);
   child.stdout.on('data',d=>{line=(line+d).slice(-4096);const u=line.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];if(u)ok(u);});
   child.once('error',bad);child.once('exit',code=>bad(Error('restored process exit '+code)));
  });
  const call=async(path,{body,...opts}={})=>{
   const r=await fetch(url+'/api/'+path,{signal:AbortSignal.timeout(6000),...opts,...(body===undefined?{}:{method:'POST',body:JSON.stringify(body),headers:{'content-type':'application/json',...opts.headers}})});
   return {status:r.status,data:await r.json(),headers:r.headers};
  };
  const signed=await call('login',{body:{email,password}});
  assert.equal(signed.status,200);assert.ok(signed.data.channelsEnabled);
  const cookie=signed.headers.get('set-cookie').split(';')[0];
  const headers={cookie};
  assert.deepEqual((await call('account',{headers})).data.slots,expected.slots);
  const {data:channels}=await call('channels',{headers});
  assert.deepEqual(channels.channels.map(c=>c.enabled),[true,true,true,false,false]);
  const {data:pick}=await call('channels/select',{headers,body:{slot:1,channel:'CH-2',visit:'905-a'}});
  assert.ok(pick.ok,JSON.stringify(pick));assert.equal(pick.character.gold,4723);
  const {data:frame}=await call('world/presence',{headers:{cookie,'x-auralis-channel':pick.binding.token},body:{slot:1,seq:1,visit:'905-a',area:'forest',x:spot.x,y:spot.y}});
  assert.ok(frame.self,JSON.stringify(frame));assert.equal(frame.channelId,'CH-2');
  assert.ok((await call('logout',{headers,body:{}})).data.ok);
  console.log('Restored LAN57 boot passed: authenticated; slots match; three active channels; CH-2 authoritative presence; logout.');
 }finally{clearTimeout(timer);if(child.exitCode===null&&child.signalCode===null)child.kill();await exited;}
}else throw Error('phase');
