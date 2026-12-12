import {createHash,randomBytes} from 'node:crypto';
import {provisionChannelEpochLedgers} from './channelBridge/bridge/channel-epoch-ledger.mjs';
import {hotp} from './adminMfa.mjs';
import {monsterDescriptors} from "../game/js/monsters/MonsterStream.js";
import {applyFieldProgress} from "../game/js/systems/fieldProgress.js";
import {groundGoldAmount} from '../game/js/loot/groundGold.js';
import {consumableEventRoll} from '../game/js/loot/groundConsumables.js';
import {SIEGE_MAPS} from '../game/js/world/castleSiegeMaps.js';
import {CASTLE_SITES} from '../game/js/world/castleSites.js';
import {buildPartyCaravanCourse} from '../game/js/world/partyCaravanCourse.js';
import {buildPartyHuntArena} from '../game/js/world/partyHuntArena.js';
import {CATACOMB_ENTRANCES} from '../game/js/dungeons/catacombSystem.js';
import {createCatacombContent} from '../game/js/dungeons/catacombData.js';
import {fieldWalkable} from './fieldNavigation.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {appendFile,cp,mkdtemp,readFile,readdir,rename,rm,writeFile} from 'node:fs/promises';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import {tmpdir,freemem} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {createAccounts} from './accounts.mjs';
import {createCharacter} from '../game/js/characters/Character.js';
import {MARKET_NPCS} from '../game/js/npc/marketNpcs.js';
import {marketFee} from '../game/js/equipment/marketRules.js';
import {capitalTown} from '../game/js/world/towns.js';
import {getRegionContent} from '../game/js/world/regionContent.js';
import {monsterKind} from '../game/js/monsters/monsters.js';
import {monsterKillXp} from '../game/js/systems/progression.js';
const flags=['SHARED_FIELD_COMBAT','SHARED_FIELD_AUTHORITY','SHARED_FIELD_ACTIONS','PRIVATE_INSTANCES','SHARED_FIELD_SKILLS','SHARED_FIELD_AI','AUTHORED_BASIC','ENEMY_ABILITIES'];
const PASSWORD='only lab channel account 20';
const spot={x:9588,y:13713};
const target='forest-starter-wolves-hunt-1-mob-3';
const ids=['AlphaWolf','BetaWolf','GammaWolf','DeltaWolf'];
async function boot(t,capacity=1,location=spot,{dropMapConfirmation=false,fixtureState,bossSolo=false,bossCrash=false,bossGroup=false,bossLootRng=false,restartSignal=false,pvpBasic=false,pvpCrash=false,pvpSkills=false,pvpLoss=false,pvpBag=.1,pvpGear=.05,pkGuards=false,guardCrash=false,seedGuild=false,guildRace=false,guildAfter=false,arenaLab=false,catacombLab=false,huntLab=false,caravanLab=false,siegeLab=false,checkpointCrash=false,handoffPhase,fieldBreak,fieldGroup=false,durableFence=false,portableLedger=false,preparedHomes=false,adminHost='',huntClock,actors=ids,releaseFixture=null,memorySample=false,staffSummon=false}={}){
 const data=fixtureState?.data??await mkdtemp(join(tmpdir(),'auralis-channel-lab-'));
 if(!fixtureState?.data){
  if(fixtureState)fixtureState.data=data;
 if(portableLedger)provisionChannelEpochLedgers(data,['CH-1','CH-2','CH-3','CH-4','CH-5']);
 const acc=createAccounts({dataDir:data});
 let founder;const owners=[];
 for(const name of actors){
  const login={email:name.toLowerCase()+'@example.com',password:PASSWORD};
  await acc.registerEmail({...login,age:30,confirmPassword:PASSWORD});
  const {token}=await acc.login(login),a=acc.authenticate(token);
  acc.acceptRules(a,{accept:true,version:acc.rulesStatus(a).version});
  if(name===ids[0])founder=a.username;owners.push(a.username);
  const point=Array.isArray(location)?location[actors.indexOf(name)]:location;
  if(point)acc.putSlot(a,1,{version:3,...createCharacter({name,classId:point.classId??'warrior',level:point.level??56,learnedSkills:point.learnedSkills,skillSlots:point.skillSlots,gold:point.gold??100,xp:point.xp,quests:point.quests,hp:point.hp,potions:point.potions,dungeonSession:point.dungeonSession,returnLocation:point.returnLocation,inventory:point.inventory??[],equipment:point.equipment??{},pkRating:point.pkRating??0,pkOrangeUntil:point.orange?Date.now()+30_000:0,stats:{strength:point.strength??500,endurance:point.endurance},region:point.region??'forest',x:point.x,y:point.y})});
 }
 if(siegeLab){
  const member=(i,rank)=>({id:'siege-member-'+i,user:owners[i],slot:1,name:ids[i],key:JSON.stringify([owners[i],1,ids[i].toLowerCase()]),rank,level:45,classId:'warrior'});
  const guild=(id,name,members)=>({id,name,level:1,createdAt:Date.now(),announcement:'',members,depositRank:'deputy',withdrawRank:'deputy',inviteRank:'deputy',kickRank:'master'});
  await writeFile(join(data,'.guilds-v1.json'),JSON.stringify({version:1,guilds:[guild('east-lab','East Lab',[member(0,'master'),member(1,'member')]),guild('west-lab','West Lab',[member(2,'master')])]}),{mode:0o600});
 }
 if(seedGuild){
  const member={id:'synthetic-master',user:founder,slot:1,name:ids[0],key:JSON.stringify([founder,1,ids[0].toLowerCase()]),rank:'master',level:35,classId:'warrior'};
  await writeFile(join(data,'.guilds-v1.json'),JSON.stringify({version:1,guilds:[{id:'synthetic-guild',name:'Lab Guild',level:1,createdAt:Date.now(),announcement:'',members:[member],depositRank:'deputy',withdrawRank:'master',inviteRank:'deputy',kickRank:'master'}]}),{mode:0o600});
 }
 }
 const profilePath=join(data,'release-fixture.json');
 if(releaseFixture){
  await writeFile(profilePath,JSON.stringify(releaseFixture.profile),{mode:0o600});
  if(releaseFixture.boss)await writeFile(join(data,'world-boss-respawns-v1.json'),JSON.stringify(releaseFixture.boss),{mode:0o600});
 }
 if(Number.isSafeInteger(huntClock))await writeFile(join(data,'hunt-clock.lab'),String(huntClock));
 if(memorySample)await writeFile(join(data,'memory-sample.lab'),'2400');
 const server=spawn(process.execPath,[fileURLToPath(new URL('./start.mjs',import.meta.url))],{env:{PATH:process.env.PATH,...(adminHost?{AURALIS_PRIVATE_ORIGIN:'https://'+adminHost,AURALIS_OPERATOR_CANONICAL:'email:'+actors[0].toLowerCase()+'@example.com'}:{}),HOST:'127.0.0.1',PORT:'0',AURALIS_CHANNEL_PROFILE_FILE:releaseFixture?profilePath:'',AURALIS_CHANNEL_STAFF_SUMMON_LAB:staffSummon?'1':'0',AURALIS_CHANNEL_MEMORY_PRESSURE_LAB:memorySample?'1':'0',AURALIS_CHANNEL_MEMORY_SAMPLE_LAB:memorySample?'1':'0',AURALIS_CHANNEL_LAB:releaseFixture?'0':'1',AURALIS_CHANNEL_CAPACITY:String(capacity),AURALIS_CHANNEL_PROCESS_LAB:releaseFixture?'0':'1',AURALIS_BOSS_SOLO_LAB:bossSolo?'1':'0',AURALIS_BOSS_GROUP_LAB:bossGroup?'1':'0',AURALIS_BOSS_LOOT_TEST_RNG:bossLootRng?'1':'0',AURALIS_CHANNEL_RESTART_SIGNAL_LAB:restartSignal==='observe'?'observe':restartSignal?'1':'0',AURALIS_CHANNEL_PVP_BASIC_LAB:pvpBasic?'1':'0',AURALIS_CHANNEL_PVP_CRASH_LAB:pvpCrash?'1':'0',AURALIS_CHANNEL_PVP_SKILL_LAB:pvpSkills?'1':'0',AURALIS_CHANNEL_PVP_LOSS_LAB:pvpLoss?'1':'0',AURALIS_CHANNEL_PK_GUARD_LAB:pkGuards?'1':'0',AURALIS_CHANNEL_PK_GUARD_CRASH_LAB:guardCrash?'1':'0',AURALIS_CHANNEL_GUILD_RACE_LAB:guildRace?'1':'0',AURALIS_CHANNEL_GUILD_AFTER_LAB:guildAfter?'1':'0',AURALIS_CHANNEL_ARENA_LAB:arenaLab?'1':'0',AURALIS_CHANNEL_CATACOMB_LAB:catacombLab?'1':'0',AURALIS_CHANNEL_CHECKPOINT_LAB:checkpointCrash||handoffPhase?'1':'0',AURALIS_CHANNEL_HANDOFF_PHASE_LAB:handoffPhase??'',AURALIS_CHANNEL_PREPARED_HOMES_LAB:preparedHomes?'1':'0',AURALIS_CHANNEL_DURABLE_LEDGER_LAB:portableLedger&&!releaseFixture?'1':'0',AURALIS_CHANNEL_DURABLE_FENCE_LAB:durableFence?'1':'0',AURALIS_CHANNEL_FIELD_GROUP_LAB:fieldGroup?'1':'0',AURALIS_CHANNEL_FIELD_CRASH_LAB:fieldBreak?'1':'0',AURALIS_CHANNEL_FIELD_BREAK_LAB:fieldBreak??'',AURALIS_CHANNEL_CHECKPOINT_CRASH_LAB:checkpointCrash?'1':'0',AURALIS_CHANNEL_SIEGE_LAB:siegeLab?'1':'0',AURALIS_CHANNEL_CARAVAN_LAB:caravanLab?'1':'0',AURALIS_CHANNEL_HUNT_LAB:huntLab?'1':'0',AURALIS_CHANNEL_HUNT_CLOCK_LAB:Number.isSafeInteger(huntClock)?'1':'0',AURALIS_PK_BAG_CHANCE:String(pvpBag),AURALIS_PK_GEAR_CHANCE:String(pvpGear),AURALIS_BOSS_SOLO_CRASH_LAB:bossCrash?'1':'0',AURALIS_CHANNEL_LAB_DROP_MAP_CONFIRMATION:dropMapConfirmation?'1':'0',AURALIS_HANDOFF_LAB:releaseFixture?'0':'1',AURALIS_CHANNEL_CLOCK_FIXTURE:process.env.AURALIS_CHANNEL_CLOCK_FIXTURE,AURALIS_DATA_DIR:data,AURALIS_DIAG_DIR:join(data,'diag'),...Object.fromEntries(flags.map(x=>['AURALIS_'+x,'1']))},stdio:['ignore','pipe','inherit']});
 const stop=async()=>{if(server.exitCode===null&&server.signalCode===null){const exited=once(server,'exit');server.kill();await exited;}};
 if(fixtureState){fixtureState.stop=stop;fixtureState.coordinatorPid=server.pid;fixtureState.kill=async()=>{if(server.exitCode!==null||server.signalCode!==null)return;const exited=once(server,'exit');server.kill('SIGKILL');await exited;};}
 if(fixtureState&&(guildRace||guildAfter))fixtureState.guildGate=()=>new Promise((res,rej)=>{
  let seen='';
  const timeout=setTimeout(()=>{server.stdout.off('data',read);rej(Error('Guild race not reached'));},8000);timeout.unref();
  function read(chunk){seen+=chunk;if(seen.includes('GUILD_RACE_LAB ready')){
   clearTimeout(timeout);server.stdout.off('data',read);res();
  }};
  server.stdout.on('data',read);
 });
 if(fixtureState&&restartSignal)fixtureState.restart=()=>new Promise((resolve,reject)=>{
  let bytes='';
  const timeout=setTimeout(()=>{server.stdout.off('data',read);reject(Error('Settle channel restart timeout'));},15000);
  function read(chunk){
   bytes+=chunk;
   const line=bytes.match(/CHANNEL_RESTART_LAB ([^\n]+)\n/)?.[1];
   if(!line)return;
   clearTimeout(timeout);server.stdout.off('data',read);resolve(JSON.parse(line));
  }
  server.stdout.on('data',read);
  server.kill('SIGUSR2');
 });
 t.after(async()=>{await stop();if(!fixtureState||fixtureState.stop===stop)await rm(data,{recursive:true,force:true});});
 return await new Promise((ok,bad)=>{let buf='';server.stdout.on('data',d=>{buf+=d;const url=buf.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];if(url)ok(url)});server.once('exit',c=>bad(Error('test process exit '+c)));});
}
async function authenticate(url,name,location=spot,headers={}){
 const r=await fetch(url+'/api/login',{method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify({email:name.toLowerCase()+'@example.com',password:PASSWORD})});
 assert.equal(r.status,200);assert.equal((await r.json()).channelsEnabled,true);
 const cookie=r.headers.get('set-cookie').split(';')[0];
 let binding=null,seq=0,visit='905-a';
 async function api(path,body,epoch=binding?.token,method=body===undefined?'GET':'POST'){
  const r=await fetch(url+'/api/'+path,{method,headers:{cookie,...headers,...(body===undefined?{}:{'content-type':'application/json'}),...(epoch?{'x-auralis-channel':epoch}:{})},body:body===undefined?undefined:JSON.stringify(body)});
  const raw=await r.text();
  const value={status:r.status,...JSON.parse(raw)};
  Object.defineProperty(value,'benchmarkDecodedBytes',{value:Buffer.byteLength(raw)});
  return value;
 }
 return {get binding(){return binding;},get visit(){return visit;},api,
  arrive(point){location=point;visit='906-'+(++seq).toString(36);},unassign(){binding=null;},
  async prepare(channel){return api('channels/prepare',{slot:1,channel,visit});},
  async choose(channel,ticket){const r=await api('channels/select',{slot:1,channel,epoch:binding?.token,visit,ticket});if(r.ok){binding=r.binding;visit='905-'+String.fromCharCode(97+seq);};return r;},
  async pvp(pvp){return api('world/presence',{slot:1,seq:++seq,visit,area:location.region??'forest',x:location.x,y:location.y,fieldTupleWire:1,pvp});},
  async presence(strike,epoch,point=location,requestVisit=visit,skill=null){return api('world/presence',{slot:1,seq:++seq,visit:requestVisit,area:location.region??'forest',x:point.x,y:point.y,fieldTupleWire:1,...(strike?{strike}:{}),...(skill?{skill}:{})},epoch);},
 };
}
const hp=r=>{const m=r.field.find(v=>(v.id??v[0])===target);assert.ok(m);return {hp:m.hp??m[3],life:m.life??m[5]};};

const locations={
 forest:{x:9944,y:13722,atlas:'forestWolf'},
 north:{x:16556,y:17428,atlas:'north-species-071'},
 ancient:{x:7964,y:14826,atlas:'ancient-species-028'},
 desert:{x:1060,y:11131,atlas:'desert-species-003'}
};
const timing=Number(process.env.AURALIS_TEXTURE_DELAY??6500);
const selected=(process.env.AURALIS_TEXTURE_REGIONS??'forest,north,ancient,desert').split(',');
test('trace original monster atlases in four regions', {timeout:185000,skip:!process.env.PLAYWRIGHT_MODULE||!process.env.CHROMIUM_BIN},async t=>{
 const {chromium}=await import(process.env.PLAYWRIGHT_MODULE);
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_BIN,headless:true,
  args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 t.after(()=>b.close());
 for(const region of selected)await t.test(region,async variant=>{
  const {atlas,...point}=locations[region],url=await boot(variant,1,{...point,region,classId:'warrior'},{actors:ids.slice(0,1)});
  const p=await b.newPage({viewport:{width:740,height:360},hasTouch:true,isMobile:true});
  const failures=[],requests=[];const mask=new RegExp('/'+atlas+'\\.(?:webp|json)(?:[?]|$)','i');
  p.on('response',r=>{if(mask.test(r.url()))requests.push([new URL(r.url()).pathname,r.status()]);});
  p.on('pageerror',err=>failures.push(err.message));
  if(timing)await p.route(new RegExp('/'+atlas+'\\.webp(?:[?]|$)','i'),async route=>{await delay(timing);await route.continue().catch(()=>{});});
  await p.addInitScript(target=>{
   performance.setResourceTimingBufferSize(2000);
   const trace=window.__actorAtlasProbe={rows:[],frames:[]};
   let previous='',previousFrame=0;
   function frame(now){
    const loading=document.querySelector('#world-loading'),scene=window.Auralis?.game.scene.getScene('world'),view=scene?.cameras.main.worldView;
    if(loading&&view){
     const visible=(scene.monsters?.monsters??[]).filter(m=>m.body?.visible&&m.painted?.entry.atlasURL?.endsWith('/'+target+'.json')&&
      m.body.x>=view.left-60&&m.body.x<=view.right+60&&m.body.y>=view.top-60&&m.body.y<=view.bottom+120);
     const state=[loading.hidden,visible.length,visible.filter(m=>!m.paintedActive).length,scene.actorTextures?.diagnostics.actorAtlasEarlyReady??0];
     if(previous!==JSON.stringify(state)){trace.rows.push([Math.round(now),...state]);previous=JSON.stringify(state);}
     if(previousFrame&&now-previousFrame>33)trace.frames.push([Math.round(now),Math.round(now-previousFrame),loading.hidden]);
    }
    previousFrame=now;requestAnimationFrame(frame);
   }
   requestAnimationFrame(frame);
  },atlas);
  try{
   await p.goto(url);
   await p.locator('[name=identifier]').fill(ids[0].toLowerCase()+'@example.com');await p.locator('[data-entry=login] [name=password]').fill(PASSWORD);
   await p.locator('[data-entry=login] .entry-primary').click();
   await p.locator('[data-entry=servers] label.entry-server').click({timeout:8000});
   await p.locator('[data-entry=servers] .entry-primary').click();
   await p.getByRole('button',{name:'Выбрать CH-1'}).click({timeout:15000});
   await p.locator('[data-menu-action=continue]').click();await p.locator('.slot-row .primary').first().click();
   await p.waitForFunction(()=>window.__actorAtlasProbe.rows.some(r=>r[1]&&r[2]>0),{},{timeout:27000});
   await p.waitForFunction(()=>window.__actorAtlasProbe.rows.some(r=>r[1]&&r[2]>0&&r[3]===0),{},{timeout:16000});
   const diag=await p.evaluate(target=>({
    ...window.__actorAtlasProbe,
    resources:performance.getEntriesByType('resource').filter(r=>r.name.includes('/'+target+'.')).map(r=>[new URL(r.name).pathname,r.initiatorType,Math.round(r.startTime),Math.round(r.responseEnd),r.transferSize]),
    cache:window.Auralis.game.scene.getScene('world').actorTextures.diagnostics
   }),atlas);
   const reveal=diag.rows.find(r=>r[1]&&r[2]>0),ready=diag.rows.find(r=>r[1]&&r[2]>0&&r[3]===0);
   assert.ok(requests.some(([path,status])=>path.endsWith('.webp')&&status===200),JSON.stringify(requests));
   if(process.env.AURALIS_EXPECT_EARLY_ATLAS==='1'){
    assert.equal(reveal[3],0,'no visible fallback for the selected original atlas');
    assert.equal(requests.filter(([path,status])=>path.endsWith('.webp')&&status===200).length,1,'deduplicated original WebP');
    assert.ok(diag.cache.actorAtlasEarlyReady>=1,'early decode path registered the atlas');
   }
   variant.diagnostic(JSON.stringify({region,timing,reveal,ready,visibleFallbackMs:ready[0]-reveal[0],resources:diag.resources,requests,cache:diag.cache,failures,largestPostFrame:Math.max(0,...diag.frames.filter(r=>r[2]).map(r=>r[1]))}));
  }catch(err){console.error(region,requests,failures,await p.evaluate(()=>window.__actorAtlasProbe?.rows.slice(-10)));throw err;}
  finally{await p.close();}
 });
});
