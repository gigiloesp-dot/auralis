import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,rmSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
const src=resolve(process.argv[2]??'.');
const get=p=>import(pathToFileURL(resolve(src,'server',p)));
const fixture=mkdtempSync('/tmp/auralis-http-load-'),dataDir=join(fixture,'data');
mkdirSync(dataDir,{mode:0o700});
Object.assign(process.env,{HOST:'127.0.0.1',PORT:'0',AURALIS_DATA_DIR:dataDir,AURALIS_CARAVAN_PROOF_TEST:'1'});
const {createAccountReadScope}=await get('accountReadScope.mjs');
const {createAccounts}=await get('accounts.mjs');
const {createPartyCaravanDesk}=await get('partyCaravanDesk.mjs');
const {createPartyCaravanRuntime}=await get('partyCaravanRuntime.mjs');
const scope=createAccountReadScope({validationProof:true});
try{
 await scope.run(async()=>{
  assert.equal(scope.wasValidated('A'),false);
  scope.rememberValid('A');assert.equal(scope.wasValidated('A'),false);
  const a=scope.json('A',()=>'{"gold":1}');
  scope.rememberValid('A');assert.equal(scope.wasValidated('A'),true);
  a.gold=99;assert.equal(scope.json('A',()=>{throw Error('cache miss')}).gold,1);
  await scope.run(()=>assert.equal(scope.wasValidated('A'),false));
  scope.invalidate();assert.equal(scope.wasValidated('A'),false);
  assert.equal(scope.json('A',()=>'{"gold":2}').gold,2);
 });
 assert.equal(scope.wasValidated('A'),false);
 let now=Date.parse('2026-12-11T13:50:00Z');
 const clock=()=>now,accounts=createAccounts({dataDir,clock});
 const {token}=await accounts.register({username:'fixture-aar',password:'isolated test account'});
 const handle=accounts.authenticate(token),hero={name:'Caravan',classId:'warrior',region:'ancient',level:42,hp:100,gold:80};
 accounts.putSlot(handle,1,hero);
 const registrar={x:1000,y:1000},pose={...registrar,slot:1,account:handle,area:'ancient',hp:100,name:hero.name};
 const world={partyPlayer:(a,s)=>s===1&&a===handle?pose:null};
 const desk=createPartyCaravanDesk({accounts,world,registrar,enabled:true,clock});
 const oldDesk={...desk,inspect:undefined},legacy=createPartyCaravanRuntime({desk:oldDesk,registrar,enabled:true,clock}),
 current=createPartyCaravanRuntime({desk,registrar,enabled:true,clock});
 assert.equal(desk.get(handle).eligible,true);
 assert.ok(desk.register(handle,'gorge').ok);
 now=Date.parse('2026-12-11T14:00:00Z');
 desk.tick(now);
 const joined=legacy.travel(hero,pose,{type:'party_caravan_enter',bracket:'40-44'},handle,1,{inCombat:false});
 assert.ok(joined.ok);
 const compare=async()=>{
  for(const sample of [hero,joined.character,{...joined.character,hp:0}]){
   assert.deepEqual(current.area(sample,handle,1),legacy.area(sample,handle,1));
   assert.deepEqual(current.area(sample,handle,1,{combat:true}),legacy.area(sample,handle,1,{combat:true}));
   assert.deepEqual(current.status(handle,1,sample,pose),legacy.status(handle,1,sample,pose));
  }
  assert.deepEqual(desk.inspect(handle,1),{...desk.lookup(handle,1),h:undefined});
 };
 await compare();
 await accounts.withReadScope(async()=>{
  const parsed=accounts.slots(handle)[0];parsed.gold=0;
  await compare();
  accounts.putSlot(handle,1,{...hero,gold:81});
  assert.equal(accounts.slots(handle)[0].gold,81);
  await compare();
  accounts.logout(token);
  assert.throws(()=>desk.inspect(handle,1),{status:401});
 });
 console.log(JSON.stringify({scopedProof:true,staleWritesInvalidated:true,revokedRejected:true,caravanParity:true,activeRegistrationTravel:true}));
}finally{rmSync(fixture,{recursive:true,force:true});}
