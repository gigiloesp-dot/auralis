import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,mkdirSync} from 'node:fs';
import {join,dirname,basename} from 'node:path';
import {fileURLToPath} from 'node:url';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import {createHash,randomBytes} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {createAccounts} from './server/accounts.mjs';
import {createSharedMonsters} from './server/sharedMonsters.mjs';
import {fieldWalkable} from './server/fieldNavigation.mjs';
import {fieldPlayerSafe} from './server/fieldMonsterMotion.mjs';
import {getRegionContent} from './game/js/world/regionContent.js';
import {monsterDescriptors} from './game/js/monsters/MonsterStream.js';
import {createCharacter} from './game/js/characters/Character.js';
import {RULES_VERSION} from './game/js/config/gameRules.js';
import {unpackFieldTuples} from './game/js/fieldTupleWire.js';
const root=dirname(fileURLToPath(import.meta.url));
assert.match(basename(root),/^LAN57-compact-preflight-[0-9-]+$/);
const testRoot=mkdtempSync(join(root,'synthetic-'));
const dataDir=join(testRoot,'data');mkdirSync(dataDir);
const mapIds=['forest','north','ancient','desert'],clients=[];
const pw=randomBytes(24).toString('hex');
const now=140000;
const monitors=[];
const digest=b=>createHash('sha256').update(b).digest('hex');
const fixtures=createAccounts({dataDir});
const runs=[];
function parity(m,region,p){
 const old=m.view(region,p),compact=m.view(region,p,true);
 assert.deepEqual(unpackFieldTuples(compact),old);
 return {rows:old.length,tuples:compact.filter(Array.isArray).length,compact};
}
for(const [i,id] of mapIds.entries()){
 const map=getRegionContent(id),p=monsterDescriptors(map).find(m=>fieldWalkable(map,m.x+45,m.y,12)&&!fieldPlayerSafe(map,{x:m.x+45,y:m.y}));
 assert.ok(p);
 const point={x:p.x+45,y:p.y};
 const monsters=createSharedMonsters({now:()=>now});
 const initial=parity(monsters,map,point);
 assert.ok(initial.rows>0&&initial.tuples>0);
 const actor=monsters.actors(map,point).find(x=>x.hp>0);
 assert.ok(actor);
 actor.melee={at:now-50,sequence:1,facing:0.1};
 actor.windup={at:now-10,angle:0.4};
 actor.bossProjectiles=[{id:'p',x:p.x,y:p.y,vx:12,vy:16,until:now+20}];
 actor.abilityVisuals={phase:{at:now-5,id:'test'},warnings:new Map([['w',{id:'w',releaseAt:now+200}]]),shots:new Map(),effects:[{at:now-4}]};
 const result=parity(monsters,map,point);
 const effect=result.compact.find(x=>x.id===actor.post.id);
 assert.ok(effect?.melee&&effect?.windup&&effect?.projectiles?.length===1&&effect?.abilityWarnings?.length===1&&effect?.abilityEffects?.length===1);
 actor.hp=0;actor.melee=null;actor.windup=null;actor.bossProjectiles=[];actor.abilityVisuals=null;actor.returning=true;actor.respawnAt=now+1000;
 assert.ok(parity(monsters,map,point).compact.some(x=>Array.isArray(x)&&x[0]===actor.post.id&&x[3]===0&&x[6]===now+1000&&x[7]===true));
 monitors.push({area:id,rows:initial.rows,ordinary:initial.tuples,richChecked:true});
 const username='CompactQA'+i;
 const h=createCharacter({name:username,classId:'warrior',region:id,x:point.x,y:point.y,level:25});
 h.learnedSkills={warrior_0:1};h.skillSlots=['warrior_0',null,null,null];
 const {token}=await fixtures.register({username,password:pw});
 const owner=fixtures.authenticate(token);
 fixtures.acceptRules(owner,{version:RULES_VERSION,accept:true});
 fixtures.putSlot(owner,1,h);
 clients.push({username,area:id,point,seq:0,visit:Date.now()+'-qa'+i});
}
console.log(JSON.stringify({kind:'serializer-parity',monitors}));
assert.equal(unpackFieldTuples([['invalid']]),null);
async function boot(flag){
 let child=spawn(process.execPath,['server/start.mjs'],{cwd:root,windowsHide:true,env:{
  Path:process.env.Path??process.env.PATH,SystemRoot:process.env.SystemRoot,HOST:'127.0.0.1',PORT:'0',AURALIS_DATA_DIR:dataDir,
  AURALIS_DIAG_DIR:join(testRoot,'incident'),AURALIS_BUG_DIR:join(testRoot,'bug'),
  AURALIS_FIELD_TUPLE_WIRE:flag,AURALIS_SHARED_FIELD_COMBAT:'1',AURALIS_SHARED_FIELD_AUTHORITY:'1',
  AURALIS_SHARED_FIELD_ACTIONS:'1',AURALIS_PRIVATE_INSTANCES:'1',AURALIS_SHARED_FIELD_AI:'1',
  AURALIS_SHARED_FIELD_SKILLS:'1',AURALIS_ENEMY_ABILITIES:'1',AURALIS_AUTHORED_BASIC:'1'
 }});
 let out='',err='';
 child.stdout.on('data',x=>out+=x);child.stderr.on('data',x=>err+=x);
 try{
  for(let i=0;i<200;i++){
   const m=out.match(/Auralis LAN: http:\/\/127\.0\.0\.1:(\d+)/);
   if(m)return {base:'http://127.0.0.1:'+m[1],child};
   if(child.exitCode!==null)throw Error('Local app exited: '+err.slice(0,320));
   await new Promise(r=>setTimeout(r,50));
  }
  throw Error('Local listener not ready');
 }catch(e){child.kill();throw e;}
}
async function stop(app){const exited=once(app.child,'exit');app.child.kill();await exited;}
async function req(app,route,body,c,method=body?'POST':'GET'){
 const start=performance.now();
 const r=await fetch(app.base+route,{method,signal:AbortSignal.timeout(6000),
 headers:{...(body?{'content-type':'application/json'}:{}),...(c?.cookie?{cookie:c.cookie}:{})},
 ...(body?{body:JSON.stringify(body)}:{})});
 const t=await r.text();const v=route.startsWith('/api/')&&t?JSON.parse(t):t;
 return {code:r.status,v,ms:performance.now()-start,bytes:Buffer.byteLength(t),cookie:r.headers.get('set-cookie')?.split(';')[0]};
}
async function check(x,status,tag){const r=await x;assert.equal(r.code,status,tag);return r;}
function presence(c,wire,more={}){
 return {slot:1,x:c.point.x,y:c.point.y,area:c.area,visit:c.visit,seq:++c.seq,motionWire:1,...(wire?{fieldTupleWire:1}:{}),...more};
}
async function login(app,c){
 c.cookie=null;
 const r=await check(req(app,'/api/login',{username:c.username,password:pw}),200,'normal login');
 assert.ok(r.cookie);c.cookie=r.cookie;c.rev=r.v.fieldVersions?.[0]??1;c.hero=r.v.slots[0];
 assert.equal(c.hero.classId,'warrior');assert.equal(c.hero.region,c.area);
 c.seq=0;
}
const oldAssets=[['/','game/index.html'],['/assets/vendor/phaser-3.90.0.min.js','game/assets/vendor/phaser-3.90.0.min.js']];
let app=await boot('1');
let accepted=0;
try{
 await check(req(app,'/api/world/presence',presence(clients[0],true)),401,'unauthenticated');
 await check(req(app,'/api/login',{username:'unknown-qa',password:pw}),401,'wrong login');
 for(const [url,file] of oldAssets){const a=await check(req(app,url),200,url);assert.equal(digest(a.v),digest(readFileSync(join(root,file))));}
 for(const f of ['/js/onlineAlpha.js','/js/fieldTupleWire.js'])await check(req(app,f),200,f);
 for(const c of clients){
  await login(app,c);
  let r=(await check(req(app,'/api/world/presence',presence(c,false),c),200,'legacy snapshot')).v;
  assert.ok(r.self&&r.field.length>0&&r.field.every(x=>!Array.isArray(x)));assert.equal(r.fieldTupleVersion,undefined);
  r=(await check(req(app,'/api/world/presence',presence(c,true),c),200,'compact snapshot')).v;
  assert.ok(r.self&&r.field.some(Array.isArray));assert.equal(r.fieldTupleVersion,1);
  c.target=unpackFieldTuples(r.field).filter(x=>x.hp>0).sort((a,b)=>Math.hypot(a.x-c.point.x,a.y-c.point.y)-Math.hypot(b.x-c.point.x,b.y-c.point.y))[0];
 }
 function percentile(rows,q){const s=rows.map(x=>x.ms).sort((a,b)=>a-b);return s[Math.ceil(q*s.length)-1];}
 for(const [k,wire] of [false,true,true,false].entries()){
  const out=[];
  for(let wave=0;wave<32;wave++){
   const w=await Promise.all(clients.map(c=>check(req(app,'/api/world/presence',presence(c,wire),c),200,'sample')));
   for(const r of w){assert.equal(r.v.fieldTupleVersion,wire?1:undefined);assert.ok(r.v.field.length>0);out.push(r);}
   await new Promise(r=>setTimeout(r,80));
  }
  runs.push({k,wire,p95:+percentile(out,.95).toFixed(2),n:out.length,bytes:out.reduce((n,r)=>n+r.bytes,0),monsters:out.reduce((n,r)=>n+r.v.field.length,0)});
 }
 console.log(JSON.stringify({kind:'http-abba',runs}));
 for(const c of clients){
  const q=(await check(req(app,'/api/world/presence',presence(c,true),c),200,'target refresh')).v;
  const target=unpackFieldTuples(q.field).filter(x=>x.hp>0).sort((a,b)=>Math.hypot(a.x-c.point.x,a.y-c.point.y)-Math.hypot(b.x-c.point.x,b.y-c.point.y))[0];
  const facing=Math.atan2(target.y-c.point.y,target.x-c.point.x);
  const a=(await check(req(app,'/api/world/presence',presence(c,true,{strike:{id:1,target:target.id,life:target.life,facing},swing:{id:1,facing,index:0,duration:1200,impactAt:.63,age:760}}),c),200,'basic combat')).v;
  if(a.combat?.ok)accepted++;
  const tx={visit:c.visit,revision:c.rev,transaction:'compact-qa-'+c.username,character:c.hero};
  const first=(await check(req(app,'/api/slots/1',tx,c,'PUT'),200,'save')).v;
  assert.ok(first.ok);
  const replay=(await check(req(app,'/api/slots/1',tx,c,'PUT'),200,'save retry')).v;
  assert.deepEqual(replay,first);c.rev=first.revision;
  const stored=(await check(req(app,'/api/account',undefined,c),200,'saved account')).v;
  c.saved=stored.slots[0];c.savedRev=stored.fieldVersions[0];assert.equal(c.savedRev,c.rev);
 }
 assert.ok(accepted>0,'Expected at least one real accepted attack');
}finally{await stop(app);}
app=await boot('0');
try{
 for(const c of clients){
  await login(app,c);assert.deepEqual(c.hero,c.saved);assert.equal(c.rev,c.savedRev);
  const d=(await check(req(app,'/api/world/presence',presence(c,true),c),200,'disabled format fallback')).v;
  assert.ok(d.field.every(x=>!Array.isArray(x)));assert.equal(d.fieldTupleVersion,undefined);
 }
}finally{await stop(app);}
console.log(JSON.stringify({kind:'game-and-persistence',accepted,saveReplays:4,reopened:4,legacyAndDisable:true}));
