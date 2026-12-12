import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtempSync,writeFileSync,rmSync,readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';
const base=resolve(process.argv[2]||'.'),work=resolve(process.argv[3]||'.');
if(!process.argv[3])throw Error('Provide verified synthetic replay and private disposable lab directory');
const a=await import(pathToFileURL(join(base,'server/accounts.mjs')).href);
const b=await import(pathToFileURL(join(base,'server/accounts-scope-lab.mjs')).href);
const digest=s=>createHash('sha256').update(s).digest('hex');
const now0=200000,email='isolated-viewer@example.test',pwd='synthetic tester pass 456';
const owner=digest('email:'+email),scope={area:'forest',channelId:'CH-1',x:0,y:0};
const dense=process.argv.includes('--dense');
const radius=(await import(pathToFileURL(join(base,'server/sharedFieldLoot.mjs')).href)).LOOT_VIEW_RADIUS;
const samples=dense?16:24,batch=dense?64:128;
function stats(us){
 const a=us.slice().sort((x,y)=>x-y),p=q=>Number(a[Math.ceil(a.length*q)-1].toFixed(3));
 return {p50:p(.5),p95:p(.95),max:p(1)};
}
function readMeasure(view,actor,poses){
 for(let j=0;j<4*batch;j++)view.bossLootView(actor,1,poses[j%poses.length]);
 const wall=[],cpu0=process.cpuUsage();let items=0;
 for(let j=0;j<samples;j++){
  const t0=performance.now();
  for(let n=0;n<batch;n++)items+=view.bossLootView(actor,1,poses[n%poses.length]).length;
  wall.push(1000*(performance.now()-t0)/batch);
 }
 const cpu=process.cpuUsage(cpu0);
 return {requests:samples*batch,responseItems:items,wallMicrosecondsPerView:stats(wall),cpuMicrosecondsPerView:Number(((cpu.user+cpu.system)/(samples*batch)).toFixed(3))};
}
function plant(store,size){
 for(let i=0;i<size;i++){
  const inRange=dense||i%40===0;
  const matching=dense||i%5!==4;
  const channel=matching?'CH-1':i%2?'CH-2':'CH-3',region=matching?'forest':'north';
  const at=now0-(i%11===9?88000:i%5*1000);
  const x=inRange?25+i%100:4500+i%200;
  const entry={id:'synthetic-drop-'+i,region,x,y:35,item:{id:'wolfFang',quantity:1},createdAt:at};
  const plan={at,channel,ownerSlot:1,allowed:i%80===0?[owner+':1']:null,witnesses:[],placed:[entry]};
  const canonical='lab-boss-owner-'+i;
  writeFileSync(join(store,digest(canonical)+'.json'),JSON.stringify({canonical,labBossLootPlan:{entry:plan}}),{flag:'wx',mode:0o600});
 }
}
const root=mkdtempSync(join(work,'auralis-synthetic-ground-loot-'));
try{
 const results=[];
 for(const n of (dense?[96]:[24,96,512])){
  const dir=mkdtempSync(join(root,'scope-'));let now=now0;
  const opts={dataDir:dir,clock:()=>now,bossLootWalkable:()=>true};
  await a.createAccounts(opts).registerEmail({email,password:pwd,confirmPassword:pwd,age:30});
  plant(dir,n);
  const viewers=[a.createAccounts(opts),b.createAccounts(opts)];
  const handles=[];
  for(const viewer of viewers){
   const {token}=await viewer.login({email,password:pwd});
   handles.push(viewer.authenticate(token));
  }
  const onEdge={...scope,x:25-radius,y:35},beyondEdge={...onEdge,x:onEdge.x-0.01};
  const scenarios=[scope,onEdge,beyondEdge,{...scope,privateArea:true}, {...scope,x:NaN},
   {...scope,channelId:'CH-2'}, {...scope,area:'north',channelId:'CH-2'},
   {...scope,x:6000}, {...scope,x:98000}, null];
  const response=(i,p)=>JSON.stringify(viewers[i].bossLootView(handles[i],1,p));
  for(const p of scenarios)assert.equal(response(0,p),response(1,p));
  assert.ok(JSON.parse(response(1,onEdge)).some(x=>x.id==='synthetic-drop-0'));
  assert.ok(!JSON.parse(response(1,beyondEdge)).some(x=>x.id==='synthetic-drop-0'));
  const loot=JSON.parse(response(0,scope));
  assert.ok(loot.length&&loot.some(item=>item.canPickup));
  if(n>=96)assert.ok(loot.some(item=>!item.canPickup));
  const workspaces=dense?[{name:'dense-96-all-in-range',poses:[scope]}]:[{
   name:'active-realm-near-and-far',
   poses:[scope,scope,scope,{...scope,x:6000}]
  },{
   name:'quiet-neighborhood-in-active-realm',
   poses:[{...scope,x:98000}]
  }];
  const reports=workspaces.map(({name,poses})=>{
   const outcomes=[0,1,1,0].map(i=>({variant:i?'scope-radius-first':'baseline',...readMeasure(viewers[i],handles[i],poses)}));
   assert.ok(outcomes.every(row=>row.responseItems===outcomes[0].responseItems),name);
   return {name,outcomes};
  });
  let elapsed=0;
  for(const ms of [2200,88000,90000]){
   now=now0+ms;
   for(const p of scenarios){assert.equal(response(0,p),response(1,p));elapsed++;}
  }
  assert.equal(response(0,scope),'[]');
  results.push({drops:n,scopeVisibleAtStart:loot.length,expiryMatches:elapsed,report:reports});
 }
 console.log(JSON.stringify({node:process.version,scope:'Linux exact AccountStore method on synthetic in-memory views; no server or wire, no real players',results},null,2));
}finally{rmSync(root,{recursive:true,force:true});}
