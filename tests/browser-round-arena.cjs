const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
(async()=>{
 const external=process.env.AURALIS_URL,host=external?null:await startServer();
 let browser;
 try{
  browser=await chromium.launch(launchOptions);
  const page=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390}}),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(external||host.url);
  await page.locator('[data-menu-action=new]').tap();
  await page.locator('input').fill('RoundArenaQA');
  await page.locator('.menu-content>button.primary').tap();
  await page.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.hero?.name==='RoundArenaQA'&&document.querySelector('#world-loading')?.hidden);
  await page.evaluate(()=>{
   const s=Auralis.game.scene.getScene('world');s.hero.level=56;
   s.world.load({region:'forest',x:2280,y:1220});s.world.update();
  });
  await page.locator('.world-travel').tap();
  await page.waitForFunction(()=>Auralis.game.scene.getScene('world')?.regionContent?.id==='arena'&&document.querySelector('#world-loading')?.hidden);
  const actual=await page.evaluate(()=>{
   const s=Auralis.game.scene.getScene('world'),c=s.regionContent,m=s.monsters.monsters[0];
   const ground=s.world.chunkWorld.chunks.get('0,0').objects[0].list[0].texture.context;
   const exitArt=[...s.world.chunkWorld.chunks.values()].flatMap(c=>c.objects).find(o=>o.getData?.('arenaExit')==='arena-exit');
   return {id:m.id,level:m.kind.level,hp:m.hp,spawn:[s.hero.x,s.hero.y],entry:[c.entry.x,c.entry.y],exit:[c.exit.x,c.exit.y],back:s.hero.returnLocation,
    corner:s.world.isWalkable(170,170),boundary:s.world.isFlightWalkable(1068,600),outside:s.world.isFlightWalkable(1068.01,600),
    exitArt:exitArt?.list[0].getData('catacombPortalArt'),outsideInk:[...ground.getImageData(25,25,1,1).data],insideInk:[...ground.getImageData(420,420,1,1).data]};
  });
  assert.equal(actual.id,'trial-56');assert.equal(actual.level,56);assert.ok(actual.hp>0);
  assert.deepEqual(actual.entry,[250,600]);assert.deepEqual(actual.spawn,[250,600]);assert.deepEqual(actual.exit,[250,600]);
  assert.deepEqual(actual.back,{region:'forest',x:2280,y:1220});
  assert.equal(actual.exitArt,'arena');assert.equal(actual.corner,false);assert.equal(actual.boundary,true);assert.equal(actual.outside,false);assert.notDeepEqual(actual.outsideInk,actual.insideInk);
  await page.locator('#minimap').tap();
  assert.equal(await page.locator('.world-map circle[data-map-kind=floor]').getAttribute('r'),'480');
  await page.locator('.world-map header button').tap();
  if(process.env.AURALIS_ROUND_ARENA_SCREENSHOT){
   await page.evaluate(()=>{const s=Auralis.game.scene.getScene('world');s.world.load({region:'arena',x:585,y:600});s.cameras.main.stopFollow();s.cameras.main.setZoom(s.game.renderMetrics.scaleX*.72);});
   await page.waitForTimeout(500);
   await page.screenshot({path:process.env.AURALIS_ROUND_ARENA_SCREENSHOT});
  }
  await page.evaluate(()=>{
   const s=Auralis.game.scene.getScene('world'),m=s.monsters.monsters[0];
   s.monsters.hit(m,1000000000,s.playNow);
   // Populate a legitimate pre-v154 coordinate in a corner of the old square.
   s.hero.x=170;s.hero.y=170;s.save();
   if(m.alive)throw Error('Trial did not die');
  });
  await page.reload();
  await page.locator('[data-menu-action=continue]').tap();await page.locator('.slot-row').filter({hasText:'RoundArenaQA'}).locator('button.primary').tap();
  await page.waitForFunction(()=>Auralis.game.scene.getScene('world')?.regionContent?.id==='arena'&&document.querySelector('#world-loading')?.hidden);
  const restored=await page.evaluate(()=>{
   const s=Auralis.game.scene.getScene('world'),m=s.monsters.monsters[0];const state={id:m.id,alive:m.alive,cooldown:m.respawnAt>0,relocated:s.world.isWalkable(s.hero.x,s.hero.y)&&Math.hypot(s.hero.x-170,s.hero.y-170)>12,returnAnchor:s.hero.returnLocation?.x};
   s.hero.x=250;s.hero.y=600;s.world.update();return state;
  });
  assert.deepEqual(restored,{id:'trial-56',alive:false,cooldown:true,relocated:true,returnAnchor:2280});
  await page.locator('.world-travel').tap();
  await page.waitForFunction(()=>Auralis.game.scene.getScene('world')?.hero?.region==='forest'&&document.querySelector('#world-loading')?.hidden);
  assert.deepEqual(errors,[]);
  console.log('PASS Lv56 arena, circular terrain/maps/collision, real portal entry/exit, boss save/reload');
 }finally{await browser?.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
