const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
(async()=>{
 const external=process.env.AURALIS_STARTUP_URL;
 const host=external?{url:external,close:async()=>{}}:await startServer();
 let browser;
 try{
  browser=await chromium.launch(launchOptions);
  const ctx=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true}),page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(host.url);
  await page.locator('[data-menu-action=new]').tap();
  const name=page.locator('.menu-content input');
  await name.tap();
  // On Android the on-screen keyboard or a rotation can resize the viewport
  // while WorldScene exists but has not started yet.
  await page.setViewportSize({width:844,height:252});
  await name.fill('ResizeQAHero');
  await page.evaluate(async()=>{window.dispatchEvent(new Event('resize'));await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
  await page.setViewportSize({width:844,height:390});
  await page.evaluate(async()=>{window.dispatchEvent(new Event('orientationchange'));await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
  assert.deepEqual(errors,[],'must not access a missing camera from the create menu');
  await page.locator('#error').waitFor({state:'hidden',timeout:1500});
  await page.getByRole('button',{name:'Начать приключение',exact:true}).tap();
  await page.waitForFunction(()=>Auralis.game.scene.getScene('world')?.world);
  await page.setViewportSize({width:740,height:320});
  await page.waitForFunction(()=>{const s=Auralis.game.scene.getScene('world');return s.cameras.main.width===740&&s.cameras.main.height===320;});
  assert.equal(await page.evaluate(()=>Auralis.game.scene.getScene('world').hero.name),'ResizeQAHero');
  await page.locator('#pause-btn').tap();
  await page.getByRole('button',{name:'Главное меню',exact:true}).tap();
  await page.waitForFunction(()=>!Auralis.game.scene.isActive('world')&&!Auralis.game.scene.isPaused('world')&&!Auralis.game.scene.getScene('world').cameras?.main);
  await page.getByRole('button',{name:'Создать персонажа',exact:true}).first().tap();
  await name.tap();
  await page.setViewportSize({width:740,height:199});
  await name.fill('SecondResizeHero');
  await page.evaluate(async()=>{window.dispatchEvent(new Event('resize'));await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
  await page.setViewportSize({width:740,height:320});
  await page.evaluate(async()=>{window.dispatchEvent(new Event('orientationchange'));await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
  assert.deepEqual(errors,[],'must not access a removed camera after returning to the character chooser');
  await page.locator('#error').waitFor({state:'hidden',timeout:1500});
  await page.getByRole('button',{name:'Начать приключение',exact:true}).tap();
  await page.waitForFunction(()=>Auralis.game.scene.getScene('world')?.hero?.name==='SecondResizeHero');
  await page.reload();await page.locator('[data-menu-action=continue]').tap();await page.locator('.slot-row button.primary').first().tap();
  await page.waitForFunction(()=>Auralis.game.scene.getScene('world')?.hero?.name==='ResizeQAHero');
  await page.locator('#error').waitFor({state:'hidden',timeout:1500});
  assert.deepEqual(errors,[]);
  console.log('PASS touch creation, pre-world keyboard/orientation resizing, live camera resize and save reload');
 }finally{await browser?.close();await host.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
