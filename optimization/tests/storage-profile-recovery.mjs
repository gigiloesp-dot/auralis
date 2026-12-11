import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync,existsSync,symlinkSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const source=resolve(process.argv[2]??'.');
const fixture=mkdtempSync('/tmp/auralis-http-load-'),dataDir=join(fixture,'data');
const disk=process.argv.includes('--workspace-disk')?mkdtempSync(join(process.cwd(),'auralis-storage-disk-')):null;
if(disk)symlinkSync(disk,dataDir,'dir');else mkdirSync(dataDir,{mode:0o700});
Object.assign(process.env,{HOST:'127.0.0.1',PORT:'0',AURALIS_DATA_DIR:dataDir,AURALIS_STORAGE_PROFILE_TEST:'1'});
const get=p=>import(pathToFileURL(resolve(source,'server',p)));
const {createAccounts}=await get('accounts.mjs');
const {accountStorageProfile}=await get('accountStorageProfile.mjs');
const {createAccountReadScope}=await get('accountReadScope.mjs');
const {makeTradeSide,exchangeTradeOffers}=await get('playerTrade.mjs');
const file=id=>join(dataDir,createHash('sha256').update(id).digest('hex')+'.json');
try {
 const a=createAccounts({dataDir});
 for(const [username,gold,bag] of [['audit-left',80,['sword']],['audit-right',20,['coat']]]){
  const issued=await a.register({username,password:'synthetic testing only'});
  a.putSlot(a.authenticate(issued.token),1,{name:username,classId:'warrior',gold,bag,hp:100,inventory:[]});
 }
 const names=['audit-left','audit-right'];
 const records=names.map(id=>JSON.parse(readFileSync(file(id),'utf8')));
 records[0].slots[0]={...records[0].slots[0],gold:53,bag:['coat']};
 records[1].slots[0]={...records[1].slots[0],gold:47,bag:['sword']};
 const journal=join(dataDir,'.pending-player-trade.json');
 writeFileSync(journal,JSON.stringify({version:1,records}),{flag:'wx',flush:true,mode:0o600});
 // Model a crash just after one half had been committed to the local fixture.
 writeFileSync(file(names[0]),JSON.stringify(records[0]),{flush:true,mode:0o600});
 for(let restart=0;restart<2;restart++){
  createAccounts({dataDir});
  assert.equal(existsSync(journal),false);
  for(let i=0;i<2;i++)assert.deepEqual(JSON.parse(readFileSync(file(names[i]),'utf8')),records[i]);
 }
 assert.equal(records[0].slots[0].gold+records[1].slots[0].gold,100);
 const profile=accountStorageProfile(dataDir),scope=createAccountReadScope({profile});
 let raw='{"x":1}',release,started;
 const go=new Promise(r=>release=r),ready=new Promise(r=>started=r);
 const pending=scope.run(async()=>{
  assert.equal(scope.json('A',()=>raw).x,1);started();
  await go;
  assert.equal(scope.json('A',()=>raw).x,1);
  raw='{"x":2}';scope.invalidate('A');assert.equal(scope.json('A',()=>raw).x,2);
  assert.equal(scope.json('A',()=>{throw Error('cache miss')}).x,2);
 });
 await ready;scope.invalidate('B');release();await pending;
 const observed=profile.collect();
 assert.equal(observed.counters['unchanged.otherAccount'],1);
 assert.equal(observed.counters['reread.same'],1);
 assert.equal(observed.counters['unchanged.same'],undefined);
 assert.equal(observed.times['parse.hit'].n,1);
 if(process.argv.includes('--durable-run')){
  const store=createAccounts({dataDir}),pair=[];
  for(const username of names){
   const issued=await store.login({username,password:'synthetic testing only'});
   pair.push({account:store.authenticate(issued.token),slot:1});
  }
  await new Promise(resolve=>setTimeout(resolve,1300)); // separate startup/recovery from timed transactions
  for(let i=0;i<24;i++){
   const result=store.commitTradeSlots(pair[0],pair[1],(x,y)=>{
    const one=makeTradeSide(x,[],i%2===0?1:0),two=makeTradeSide(y,[],i%2!==0?1:0);
    assert.ok(one.ok&&two.ok);
    return exchangeTradeOffers(x,y,one.side,two.side);
   });
   assert.ok(result.ok);
  }
  for(const [i,peer] of pair.entries()){
   const actual=store.slots(peer.account)[0];
   assert.equal(actual.gold,records[i].slots[0].gold);
   assert.deepEqual(actual.bag,records[i].slots[0].bag);
   assert.deepEqual(actual.inventory,records[i].slots[0].inventory);
  }
  assert.equal(existsSync(journal),false);
  await new Promise(resolve=>setTimeout(resolve,1100));
 }
 console.log(JSON.stringify({profileClassification:true,cacheFresh:true,journalRecoveredAndIdempotent:true,itemsAndGoldConserved:true}));
} finally{rmSync(fixture,{recursive:true,force:true});if(disk)rmSync(disk,{recursive:true,force:true});}
