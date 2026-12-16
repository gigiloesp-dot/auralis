const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {startServer,launchOptions}=require('./browserHarness.cjs');
const labels={
 ru:['Начать приключение','Во весь экран','Выйти из полноэкранного режима'],
 en:['Begin adventure','Full screen','Exit full screen'],
 es:['Comenzar aventura','Pantalla completa','Salir de pantalla completa'],
};
(async()=>{
 const host=process.env.AURALIS_TEST_URL?{url:process.env.AURALIS_TEST_URL,close:async()=>{}}:await startServer();
 let browser;
 try{
  browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const ctx=await browser.newContext({viewport:{width:844,height:390},screen:{width:915,height:412},hasTouch:true,isMobile:true});
  const p=await ctx.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(host.url);
  await p.locator('[data-menu-action=new]').tap();
  await p.locator('#menu input').fill('FullscreenQA');
  await p.getByRole('button',{name:labels.ru[0],exact:true}).tap();
  await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.hero?.name==='FullscreenQA',{},{timeout:60000});
  await p.locator('#world-loading').waitFor({state:'hidden',timeout:60000});
  await p.locator('#pause-btn').tap();
  await p.waitForFunction(()=>Auralis.game.scene.isPaused('world'));
  const button=p.locator('[data-pause-action=fullscreen]');
  const checkFit=()=>p.waitForFunction(()=>{
   const {width,height}=Auralis.game.scale.gameSize;
   return width===document.documentElement.clientWidth&&height===document.documentElement.clientHeight;
  });
  const state=()=>p.evaluate(()=>{
   const {game,Save}=Auralis,scene=game.scene.getScene('world');
   return {url:location.href,paused:game.scene.isPaused('world'),hero:[scene.hero.name,scene.hero.x,scene.hero.y,scene.playNow],save:Save.load(Save.activeSlot)};
  });
  const initial=await state();
  for(const [lang,[,enter,exit]] of Object.entries(labels)){
   // Localize without forcing full screen: the click on the real button performs each request.
   if(lang!=='ru'){
    await p.locator('[data-pause-action=settings]').tap();
    await p.locator('#menu select').selectOption(lang);
    await p.locator('#menu .menu-content > button').last().tap();
   }
   assert.equal(await button.getAttribute('aria-label'),enter);
   await button.tap();
   await p.waitForFunction(()=>document.fullscreenElement===document.documentElement);
   assert.equal(await button.getAttribute('aria-label'),exit);
   await checkFit();

   await button.tap();
   await p.waitForFunction(()=>!document.fullscreenElement);
   assert.equal(await button.getAttribute('aria-label'),enter);
   await checkFit();
   await p.setViewportSize({width:915,height:412});
   await checkFit();
   await p.setViewportSize({width:844,height:390});
   await checkFit();
  }
  const after=await state();
  assert.equal(after.url,initial.url);
  assert.equal(after.paused,true);
  assert.deepEqual(after.hero,initial.hero);
  assert.equal(after.save.name,initial.save.name);
  assert.deepEqual(after.save.equipment,initial.save.equipment);
  // Chromium supports the API, but the same control must also gracefully
  // explain when it is disabled by the embedding context or browser.
  await p.evaluate(()=>Object.defineProperty(document,'fullscreenEnabled',{configurable:true,value:false}));
  await button.tap();
  assert.equal(await p.locator('[data-fullscreen-status]').isVisible(),true);
  assert.match(await p.locator('[data-fullscreen-status]').textContent(),/pestaña aparte/);
  assert.equal(await p.evaluate(()=>Auralis.game.scene.isPaused('world')),true);
  await p.reload();
  await p.waitForFunction(()=>window.Auralis?.Save.list().some(slot=>slot.name==='FullscreenQA'));
  assert.deepEqual(errors,[]);
  console.log('PASS pause fullscreen: native gesture enter/exit RU/EN/ES, canvas resize while paused, no navigation or loss of save, unsupported-browser message');
 }finally{await browser?.close();await host.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
