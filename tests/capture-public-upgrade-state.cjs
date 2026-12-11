// Manual synthetic pre-upgrade fixture capture. Never attaches to owner sessions.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {launchOptions}=require('./browserHarness.cjs'),{publicBrowserTransport}=require('./publicBrowserTransport.cjs');
const [url,sha]=process.argv.slice(2),destination=process.env.AURALIS_UPGRADE_STATE;
assert.ok(url?.startsWith('https://'),'Synthetic capture requires HTTPS');
assert.match(sha||'',/^[0-9a-f]{40}$/,'Synthetic capture requires exact source SHA');
assert.ok(destination,'AURALIS_UPGRADE_STATE must name the output state file');
const transport=publicBrowserTransport(url),out=path.resolve(destination);
assert.ok(!fs.existsSync(out),'Synthetic capture refuses to overwrite an existing state file');
(async()=>{let browser;try{
 browser=await chromium.launch({...launchOptions,...transport});
 const context=await browser.newContext({...transport,viewport:{width:740,height:320},isMobile:true,hasTouch:true});
 const checkBuild=async()=>{const r=await context.request.get(new URL('/build.json',url).href,{headers:{'Cache-Control':'no-cache'}});assert.ok(r.ok(),'Public build.json must load');const b=await r.json();assert.equal(b.sourceCommit,sha,'Capture must use the exact pre-upgrade source');return b;};
 const buildBefore=await checkBuild(),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 assert.equal((await page.goto(url)).status(),200);
 const fixture=await page.evaluate(async()=>{
  const [{createCharacter},{Save},{getRegionContent}]=await Promise.all([import('/js/characters/Character.js'),import('/js/systems/save.js'),import('/js/world/regionContent.js')]);
  // New browser context guarantees these are anonymous synthetic slots only.
  if([1,2,3].some(slot=>localStorage.getItem(Save.key(slot))!==null))throw Error('Fresh capture unexpectedly contains save slots');
  const summaries=[];
  for(const [index,classId]of ['warrior','archer','mage'].entries()){
   const slot=index+1,region=['forest','north','ancient'][index],spawn=getRegionContent(region).spawn,skill=classId+'_0';
   const hero=createCharacter({name:'ExistingSlot'+slot,classId,level:40,region,...spawn,gold:12345+slot,xp:234+slot,attributePoints:9,skillPoints:8,
    inventory:[{id:'wolfFang',rarity:'common',quantity:7+slot},{id:'wolfPelt',rarity:'common',quantity:3},{id:'copperRing',rarity:'rare',quantity:1}],
    equipment:{weapon:{id:'weapon_'+classId+'_0',rarity:'common'},chest:{id:'leatherVest',rarity:'common'},boots:{id:'leatherBoots',rarity:'common'}},
    learnedSkills:{[skill]:1},skillSlots:[skill,null,null,null],quests:{forestWolves:{state:'active',progress:1},__trackingV1:{version:1,id:'forestWolves',disabled:false}}});
   if(!Save.write(hero,slot))throw Error('Could not write synthetic slot '+slot);
   const loaded=Save.load(slot);if(!loaded||loaded.name!==hero.name||loaded.level!==40||!loaded.inventory.length||!loaded.equipment.weapon||loaded.learnedSkills[skill]!==1||loaded.skillSlots[0]!==skill)throw Error('Synthetic slot did not round-trip '+slot);
   summaries.push({slot,name:loaded.name,classId:loaded.classId,level:loaded.level,region:loaded.region,x:loaded.x,y:loaded.y});
  }
  return {slots:summaries,localStorage:Object.entries(localStorage).map(([name,value])=>({name,value}))};
 });
 await checkBuild();assert.deepEqual(errors,[]);
 // Deliberately omit cookies and any other browser session data.
 const state={cookies:[],origins:[{origin:new URL(url).origin,localStorage:fixture.localStorage}]};
 fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(state,null,2)+'\n',{flag:'wx',mode:0o600});
 const proof={url,sourceCommit:sha,buildBefore,synthetic:true,cookies:0,slots:fixture.slots,localStorageKeys:fixture.localStorage.map(v=>v.name),errors};
 fs.writeFileSync(out+'.verification.json',JSON.stringify(proof,null,2)+'\n');
 console.log('PASS captured three anonymous synthetic level40 slots',JSON.stringify({sourceCommit:sha,state:out,proof:out+'.verification.json'}));
 }finally{await browser?.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
