import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {mkdtemp,readFile,writeFile,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {issuerId,originId,initialIssuer,loadIssuer,planIssue,planAck,persistIssuedFrame,persistRewardAck,sourceDigest,ISSUER_MAX_PENDING} from './reward-issuer-lab.mjs';

const CH='CH-1',EPOCH=1,NOW=1780000000000;
const HEAD=createHash('sha256').update('synthetic-frozen-cut').digest('hex');
const creds=i=>({username:'IssuerUser'+i,password:'synthetic-issuer-only'});
const root=resolve(process.env.LAN57_EXACT_ROOT??'exact');
const accountModule=pathToFileURL(join(root,'server/accounts.mjs')).href;
const issuerModule=new URL('./reward-issuer-lab.mjs',import.meta.url).href;
const {createAccounts}=await import(accountModule);
const {applyFieldProgress}=await import(pathToFileURL(join(root,'game/js/systems/fieldProgress.js')));
const {createCharacter}=await import(pathToFileURL(join(root,'game/js/characters/Character.js')));
const {enterDungeon}=await import(pathToFileURL(join(root,'game/js/dungeons/dungeonSystem.js')));
const {valueDigest,rewardFrontierDecision,initialRewardFrontier}=await import(pathToFileURL(join(root,'server/rewardFrontier.mjs')));
const makeFrame=(seq,previous,body=null)=>{
 const f={channel:CH,epoch:EPOCH,seq,sourceId:originId(CH,EPOCH,seq),previous,
  kind:body===null?'barrier':'reward',body:body===null?null:JSON.stringify(body)};
 return {...f,digest:sourceDigest(f)};
};
const evidence=items=>{const accepted=new Map(items.map(f=>[f.seq,f.digest]));return f=>accepted.get(f.seq)===f.digest;};
const newIssuer=()=>initialIssuer({channel:CH,epoch:EPOCH,head:HEAD});
const payload=(gold=1)=>[{canonical:'fixture-owner',slot:1,character:'FixtureHero',reward:{nativeDungeonKill:true,
 encounter:'dungeon',channelId:CH,region:'dungeon:dungeon1:easy',instanceVisit:'fixture-visit',monster:'fixture-mob',at:NOW,xp:1,gold,drops:[]}}];

test('Frozen source frames: barrier vs actual reward, missing origin and re-labelled original ID',()=>{
 const first=makeFrame(1,HEAD),second=makeFrame(2,first.digest,payload(1));
 const s=newIssuer(),authorize=evidence([first,second]);
 assert.equal(planIssue(s,second,authorize).reason,'source-gap');
 assert.equal(planIssue(s,first,undefined).reason,'unverified-source');
 const mid=planIssue(s,first,authorize);
 assert.equal(mid.event,null);assert.equal(mid.next.sourceThrough,1);assert.equal(mid.next.issued,0);
 const accepted=planIssue(mid.next,second,authorize);
 assert.equal(accepted.event.ordinal,1);assert.equal(accepted.event.id,issuerId(CH,EPOCH,1));
 const changed=makeFrame(2,first.digest,payload(2));
 assert.equal(planIssue(mid.next,changed,authorize).reason,'unverified-source');
 assert.equal(planIssue(accepted.next,second,authorize).reason,'retired-origin');
 const relabelled={...second,seq:3,previous:second.digest};
 relabelled.digest=sourceDigest(relabelled);
 assert.equal(planIssue(accepted.next,relabelled,()=>true).reason,'source-identity');
});

test('A sealed malformed body cannot reserve an ordinal',()=>{
 const original=payload()[0];
 for(const invalid of [[{...original,slot:4}],[original,original],[{...original,reward:{...original.reward,id:'preassigned'}}]]){
  const f=makeFrame(1,HEAD,invalid);
  assert.equal(planIssue(newIssuer(),f,evidence([f])).reason,'source-identity');
 }
});

test('Backpressure leaves an unissued source available and refuses mismatched ACK',()=>{
 let s=newIssuer();
 for(let i=1;i<=ISSUER_MAX_PENDING;i++){
  const f=makeFrame(i,s.head,payload(i));
  s=planIssue(s,f,evidence([f])).next;
 }
 const next=makeFrame(s.sourceThrough+1,s.head,payload(999)),before=JSON.stringify(s);
 assert.equal(planIssue(s,next,evidence([next])).reason,'backpressure');
 assert.equal(JSON.stringify(s),before);
 const first=s.pending[0],p={channel:CH,epoch:EPOCH,ordinal:1,id:first.id,sourceDigest:first.source.digest,accountHash:valueDigest([1])};
 assert.equal(planAck(s,{...p,ordinal:2},()=>true).reason,'ack-mismatch');
 assert.equal(planAck(s,p,undefined).reason,'unverified-account-witness');
 const advanced=planAck(s,p,(_row,proof)=>proof.accountHash===valueDigest([1])).next;
 const accepted=planIssue(advanced,next,evidence([next]));
 assert.equal(accepted.event.ordinal,ISSUER_MAX_PENDING+1);
 assert.equal(accepted.next.pending.length,ISSUER_MAX_PENDING);
});

const childIssue=String.raw`
const fs=await import('node:fs');
const {loadIssuer,persistIssuedFrame}=await import(process.env.ISSUER);
const {world,seal}=JSON.parse(process.env.PROOF);
const frames=JSON.parse(fs.readFileSync(seal,'utf8'));
const f=frames.at(-1),s=loadIssuer(world);
const r=persistIssuedFrame(world,s.token,f,x=>frames.some(v=>v.seq===x.seq&&v.digest===x.digest),
 stage=>{if(stage==='after-replace')process.kill(process.pid,'SIGKILL');});
if(r.ok)throw Error('Missing issue fault');
`;
const childAccount=String.raw`
const {loadIssuer}=await import(process.env.ISSUER);
const {createAccounts}=await import(process.env.ACCOUNTS);
const {dir,world,logins}=JSON.parse(process.env.PROOF);
const item=loadIssuer(world).state.pending[0];
const a=createAccounts({dataDir:dir,recoveryRewardLab:true});
const rows=[];
for(const [i,row] of JSON.parse(item.source.body).entries()){
 const {token}=await a.login(logins[i]),account=a.authenticate(token);
 if(a.sessionAccountKey(account)!==row.canonical||a.presenceSlot(account,row.slot).character?.name!==row.character)throw Error('wrong account binding');
 rows.push({account,slot:row.slot,reward:{...row.reward,id:item.id}});
}
a.commitRecoveryDungeonRewardLab({channel:item.source.channel,epoch:item.source.epoch,ordinal:item.ordinal,id:item.id},rows);
`;
async function makeAccountFixture(t){
 const base=await mkdtemp(join(tmpdir(),'auralis-issuer-bridge-'));t.after(()=>rm(base,{recursive:true,force:true}));
 const world=join(base,'issuer'),dir=join(base,'profiles');await mkdir(world);
 const store=()=>createAccounts({dataDir:dir,recoveryRewardLab:true,clock:()=>NOW});
 const a=store(),accounts=[],heroes=[];let visit,content;
 for(let i=0;i<2;i++){
  const {token}=await a.register(creds(i)),account=a.authenticate(token);
  const hero=createCharacter({name:'IssuerHero'+i,level:12,gold:100,region:'forest',x:955,y:2445});
  const d=enterDungeon(hero,'dungeon1','easy',NOW);
  assert.equal(d.ok,true);Object.assign(hero,d.destination);
  content=d.content;visit??=hero.dungeonSession.visitId;hero.dungeonSession.visitId=visit;
  accounts.push(account);heroes.push(hero);a.putSlot(account,1,{...hero,version:3});
 }
 const key='.recovery-reward-frontier-'+CH+'.json';
 await writeFile(join(dir,key),JSON.stringify(initialRewardFrontier(CH)),{flag:'wx',mode:0o600});
 await writeFile(join(world,'synthetic-snapshot'),JSON.stringify(newIssuer()),{flag:'wx',mode:0o600});
 return {base,world,dir,key,store,a,accounts,heroes,visit,content};
}

test('Two actual process deaths across durable issuance and real LAN57 AccountStore delivery',
 {skip:process.platform!=='linux'},async t=>{
 const f=await makeAccountFixture(t),monster=f.content.camps[0].spawns[0];
 const body=f.accounts.map((acct,i)=>({canonical:f.a.sessionAccountKey(acct),slot:1,character:f.heroes[i].name,
   reward:{at:NOW,region:f.content.id,instanceVisit:f.visit,nativeDungeonKill:true,encounter:'dungeon',monster:monster.id,
    type:monster.type,channelId:CH,x:f.heroes[i].x,y:f.heroes[i].y,gold:13,xp:17,drops:[]}}));
 const baseline=makeFrame(1,HEAD),award=makeFrame(2,baseline.digest,body);
 const seal=join(f.base,'source-seal.json'),lease=join(f.base,'issuer.lock');
 await writeFile(seal,JSON.stringify([baseline,award]),{flag:'wx',mode:0o600});
 const original=loadIssuer(f.world);
 assert.equal(persistIssuedFrame(f.world,original.token,baseline,evidence([baseline])).ok,true);
 const kill=(script,env)=>{
  const child=spawnSync('flock',['-F','-n','-x',lease,process.execPath,'--input-type=module','-e',script],{
   timeout:15000,encoding:'utf8',env:{PATH:process.env.PATH,ISSUER:issuerModule,...env}});
  assert.equal(child.signal,'SIGKILL',child.stderr||String(child.error));
 };
 kill(childIssue,{PROOF:JSON.stringify({world:f.world,seal})});
 const issued=loadIssuer(f.world),item=issued.state.pending[0];
 assert.equal(item.ordinal,1);assert.equal(item.id,issuerId(CH,EPOCH,1));
 assert.equal(issued.state.sourceThrough,2);
 assert.equal(persistIssuedFrame(f.world,original.token,award,()=>assert.fail('stale writer callback')).reason,'stale-issuer');
 const event={channel:CH,epoch:EPOCH,ordinal:item.ordinal,id:item.id};
 const data=body.map(b=>({...b,reward:{...b.reward,id:event.id}}));
 const acceptedHash=valueDigest(data.map(x=>[x.canonical,x.slot,x.character,x.reward]));
 const ack={...event,sourceDigest:award.digest,accountHash:acceptedHash};
 const diskFrontier=()=>readFile(join(f.dir,f.key),'utf8').then(JSON.parse);
 const before=await diskFrontier();
 assert.equal(planAck(issued.state,ack,()=>rewardFrontierDecision(before,event,acceptedHash).action==='already-queued').reason,'unverified-account-witness');
 const source=await readFile(join(root,'server/accounts.mjs'),'utf8'),marker='renameSync(temp,target)';
 assert.equal(source.split(marker).length,2);
 const crashFile=join(root,'server','issuer-account-death-lab-'+randomUUID()+'.mjs');
 await writeFile(crashFile,source.replace(marker,marker+";if(target.endsWith('/'+process.env.FRONTIER_FILE))process.kill(process.pid,'SIGKILL')"),
  {flag:'wx',mode:0o600});t.after(()=>rm(crashFile,{force:true}));
 kill(childAccount,{ACCOUNTS:pathToFileURL(crashFile).href,FRONTIER_FILE:f.key,
  PROOF:JSON.stringify({dir:f.dir,world:f.world,logins:[creds(0),creds(1)]})});
 assert.equal(loadIssuer(f.world).state.pending.length,1);
 let a=f.store(),actors=await Promise.all([0,1].map(async i=>a.authenticate((await a.login(creds(i))).token)));
 assert.equal(a.commitRecoveryDungeonRewardLab(event,actors.map((account,i)=>({account,slot:1,reward:data[i].reward}))).action,'already-queued');
 const after=await diskFrontier();
 const verify=(pending,proof)=>pending.source.digest===award.digest&&proof.accountHash===acceptedHash&&
  rewardFrontierDecision(after,event,acceptedHash).action==='already-queued';
 assert.equal(persistRewardAck(f.world,issued.token,{...ack,accountHash:valueDigest('wrong')},verify).reason,'unverified-account-witness');
 const done=persistRewardAck(f.world,issued.token,ack,verify);
 assert.equal(done.ok,true);assert.equal(done.next.pending.length,0);
 const reloaded=loadIssuer(f.world);
 assert.equal(reloaded.state.acked,1);
 assert.equal(planIssue(reloaded.state,award,evidence([award])).reason,'retired-origin');
 for(const [i,actor] of actors.entries()){
  const {character,revision}=a.presenceSlot(actor,1);
  assert.equal(a.putFieldSlot(actor,1,{character,revision,transaction:'apply-'+i},applyFieldProgress,
   {area:character.region,channelId:CH,x:character.x,y:character.y,instanceVisit:f.visit},NOW).ok,true);
 }
 a=f.store();actors=await Promise.all([0,1].map(async i=>a.authenticate((await a.login(creds(i))).token)));
 for(const actor of actors){const h=a.presenceSlot(actor,1).character;assert.equal(h.gold,113);assert.equal(h.xp,17);}
});
