const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');
(async()=>{
 const external=process.env.AURALIS_URL,host=external?null:await startServer();
 let browser;
 try{
  browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const context=await browser.newContext({...devices['Pixel 7'],viewport:{width:844,height:390}});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(external||host.url);
  await page.locator('[data-menu-action=new]').tap();
  await page.locator('input').fill('TargetQA');
  await page.locator('.menu-content>button.primary').tap();
  await page.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.npcPanel&&document.querySelector('#world-loading')?.hidden,undefined,{timeout:55000});
  const prepared=await page.evaluate(()=>{
   const s=Auralis.game.scene.getScene('world');s.setLanguage('ru');s.hero.level=56;
   s.world.load({region:'north',x:13102,y:16955});
   const system=s.monsters;
   system.stream.update();
   const bats=system.monsters.filter(m=>m.kind.speciesId==='north-species-075');
   const m=bats.sort((a,b)=>Math.hypot(a.x-s.hero.x,a.y-s.hero.y)-Math.hypot(b.x-s.hero.x,b.y-s.hero.y))[0];
   if(!m)return {near:system.monsters.slice(0,20).map(m=>m.kind.speciesId)};
   // Place the hero and closest bat on a clear patch just outside town.
   // Their actual pursuit and the HUD update still run unmodified.
   const start={x:m.x,y:m.y};
   for(const [dx,dy] of [[85,0],[-85,0],[0,85],[0,-85],[60,60],[-60,-60]]){
    const x=start.x+dx,y=start.y+dy;
    if(s.world.isWalkable(x,y,12)&&system.sight({x,y},m)){
     Object.assign(s.hero,{x,y});
     const pt=s.project(x,y);s.cameras.main.centerOn(pt.x,pt.y);
     if(!system.safe()&&!s.world.occludes(m))break;
    }
   }
   for(const other of system.monsters){other.lastHit=other.lastAbilityAt=s.playNow+60000;if(other!==m){other.alive=false;other.respawnAt=Date.now()+600000;}}
   return {key:m.key,safe:system.safe(),visible:system.canSee(m)};
  });
  assert.ok(prepared.key&&!prepared.safe,JSON.stringify(prepared));
  const target=page.locator('#target-panel');
  await page.waitForFunction(()=>!document.querySelector('#target-panel')?.hidden&&document.querySelector('#target-name')?.textContent.includes('Серпоухая'),undefined,{timeout:20000});
  const tracked=await target.getAttribute('data-monster-id');
  assert.match(await target.innerText(),/Серпоухая ледяная мышь/);
  const start=await page.evaluate(()=>Date.now());
  await page.waitForFunction(start=>{
   const s=Auralis.game.scene.getScene('world'),m=s.targetState.target;
   return Date.now()-start>4600&&m?.kind.speciesId==='north-species-075'&&s.monsters.isCombatHot(m,s.playNow)&&!document.querySelector('#target-panel').hidden;
  },start,{timeout:16000});
  assert.equal(await target.getAttribute('data-monster-id'),tracked);
  await page.evaluate(()=>{
   const s=Auralis.game.scene.getScene('world');
   s.world.load({region:'north',...(s.regionContent.towns[0].spawn||s.regionContent.towns[0])});
  });
  await target.waitFor({state:'hidden'});
  assert.deepEqual(errors,[]);
  console.log('PASS actual northern Crescent-ear ice bat pursuit, HUD past the old expiry, target cleared on map reload');
 }finally{await browser?.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
