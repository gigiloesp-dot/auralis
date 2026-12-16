// Reproduce a release28 fixture from immutable Git code in an anonymous local browser.
// The only target-origin data is synthetic localStorage; no public requests are made.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {launchOptions,root}=require('./browserHarness.cjs'),{startRoadServer}=require('./aur205BrowserHarness.cjs');
const {execFileSync}=require('node:child_process'),{createHash}=require('node:crypto');
const [url]=process.argv.slice(2),sha='848178353c7a910a8419a598ee538c1e944ca606',destination=process.env.AURALIS_UPGRADE_STATE;
assert.ok(url?.startsWith('https://'),'Synthetic capture requires HTTPS');
assert.match(sha||'',/^[0-9a-f]{40}$/,'Synthetic capture requires exact source SHA');
assert.ok(destination,'AURALIS_UPGRADE_STATE must name the output state file');
const target=new URL(url);assert.ok(!target.username&&!target.password,'Target origin must not contain credentials');
const out=path.resolve(destination);
assert.ok(!fs.existsSync(out),'Synthetic capture refuses to overwrite an existing state file');
(async()=>{let browser;const host=await startRoadServer(sha);try{
 browser=await chromium.launch(launchOptions);
 const context=await browser.newContext({viewport:{width:740,height:320},isMobile:true,hasTouch:true});
 const sourceFiles=['index.html','js/characters/Character.js','js/systems/save.js','js/world/regionContent.js'];
 const exactSourceSha256={};
 for(const file of sourceFiles){const expected=execFileSync('git',['show',sha+':'+file],{cwd:root,maxBuffer:16*1024*1024}),response=await context.request.get(new URL('/'+file,host.url).href);assert.ok(response.ok(),file);const actual=await response.body();assert.deepEqual(actual,expected,file+' must be exact immutable Git source');exactSourceSha256[file]=createHash('sha256').update(actual).digest('hex');}
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 assert.equal((await page.goto(host.url)).status(),200);
 const fixture=await page.evaluate(async()=>{
  const [{createCharacter},{Save},{getRegionContent}]=await Promise.all([import('/js/characters/Character.js'),import('/js/systems/save.js'),import('/js/world/regionContent.js')]);
  // New browser context guarantees these are anonymous synthetic slots only.
  if([1,2,3].some(slot=>localStorage.getItem(Save.key(slot))!==null))throw Error('Fresh capture unexpectedly contains save slots');
  const summaries=[],beforeCoreFields=[];
  const coreKeys=['name','classId','level','xp','gold','potions','inventory','equipment','stats','attributePoints','skills','learnedSkills','skillSlots','skillPoints','skillPointPolicy','quests'];
  for(const [index,classId]of ['warrior','archer','mage'].entries()){
   const slot=index+1,region=['forest','north','ancient'][index],spawn=getRegionContent(region).spawn,skill=classId+'_0';
   const hero=createCharacter({name:'ExistingSlot'+slot,classId,level:40,region,...spawn,gold:12345+slot,xp:234+slot,attributePoints:9,skillPoints:8,
    inventory:[{id:'wolfFang',rarity:'common',quantity:7+slot},{id:'wolfPelt',rarity:'common',quantity:3},{id:'copperRing',rarity:'rare',quantity:1}],
    equipment:{weapon:{id:'weapon_'+classId+'_0',rarity:'common'},chest:{id:'leatherVest',rarity:'common'},boots:{id:'leatherBoots',rarity:'common'}},
    learnedSkills:{[skill]:1},skillSlots:[skill,null,null,null],quests:{forestWolves:{state:'active',progress:1},__trackingV1:{version:1,id:'forestWolves',disabled:false}}});
   if(!Save.write(hero,slot))throw Error('Could not write synthetic slot '+slot);
   const loaded=Save.load(slot);if(!loaded||loaded.name!==hero.name||loaded.level!==40||!loaded.inventory.length||!loaded.equipment.weapon||loaded.learnedSkills[skill]!==1||loaded.skillSlots[0]!==skill)throw Error('Synthetic slot did not round-trip '+slot);
   beforeCoreFields.push({slot,fields:Object.fromEntries(coreKeys.map(key=>[key,loaded[key]??null]))});
   summaries.push({slot,name:loaded.name,classId:loaded.classId,level:loaded.level,region:loaded.region,x:loaded.x,y:loaded.y});
  }
  return {slots:summaries,beforeCoreFields,localStorage:Object.entries(localStorage).map(([name,value])=>({name,value}))};
 });
 assert.deepEqual(errors,[]);
 // Deliberately omit cookies and any other browser session data.
 const state={cookies:[],origins:[{origin:new URL(url).origin,localStorage:fixture.localStorage}]};
 fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(state,null,2)+'\n',{flag:'wx',mode:0o600});
 const proof={url,sourceCommit:sha,sourceMethod:'startRoadServer(immutable Git SHA): exact Git JS/CSS/HTML with current immutable actor assets; fresh anonymous local context, no public requests',exactSourceSha256,synthetic:true,cookies:0,slots:fixture.slots,beforeCoreFields:fixture.beforeCoreFields,localStorageKeys:fixture.localStorage.map(v=>v.name),errors};
 fs.writeFileSync(out+'.verification.json',JSON.stringify(proof,null,2)+'\n');
 console.log('PASS captured three anonymous synthetic level40 slots',JSON.stringify({sourceCommit:sha,state:out,proof:out+'.verification.json'}));
 }finally{await browser?.close();await host.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
