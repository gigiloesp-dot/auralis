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
  const url=external||host.url;
  await page.goto(url);
  await page.locator('[data-menu-action=new]').tap();
  await page.locator('input').fill('WindWalkAndRun');
  await page.locator('.menu-content>button.primary').tap();
  await page.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.npcPanel&&document.querySelector('#world-loading')?.hidden,undefined,{timeout:55000});
  // A local item grant and speed sampler are fixtures. Movement and use
  // themselves run through the shipped joystick/quick-slot touch handlers.
  await page.evaluate(()=>{
   const scene=Auralis.game.scene.getScene('world'),move=scene.world.move;
   scene.hero.inventory=[{id:'windPotion',quantity:2}];scene.assignQuickItem(0,'windPotion');
   scene.world.move=function(axis,speed,dt){scene._measuredSpeed=speed;return move.call(this,axis,speed,dt);};
  });
  const wind=page.locator('[data-quick-item-slot="1"]');
  await wind.locator('img').waitFor();
  assert.equal(await wind.locator('svg,.item-art-wrap').count(),0);
  assert.match(await wind.locator('img').getAttribute('src'),/wind\.png$/);
  const look=await wind.evaluate(b=>{
   const style=getComputedStyle(b),image=getComputedStyle(b.querySelector('img')),hp=getComputedStyle(document.querySelector('#potions .hp img'));
   return {border:style.borderTopWidth,background:style.backgroundColor,shadow:style.boxShadow,dimensions:[image.width,image.height],sameSize:image.width===hp.width&&image.height===hp.height};
  });
  assert.equal(look.border,'0px');assert.equal(look.background,'rgba(0, 0, 0, 0)');assert.equal(look.shadow,'none');assert.equal(look.sameSize,true);
  const input=await context.newCDPSession(page),joy=await page.locator('#joy').boundingBox();
  assert.ok(joy);
  const sample=async magnitude=>{
   await page.evaluate(()=>Auralis.game.scene.getScene('world')._measuredSpeed=0);
   const finger={id:1,x:joy.x+joy.width*.5,y:joy.y+joy.height*(.5+magnitude*.25)};
   await input.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[finger]});
   await page.waitForFunction(()=>Auralis.game.scene.getScene('world')._measuredSpeed>0,undefined,{timeout:5000});
   const speed=await page.evaluate(()=>Auralis.game.scene.getScene('world')._measuredSpeed);
   await input.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   return speed;
  };
  const walk=await sample(.35),run=await sample(.9);
  await page.locator('[data-quick-item-slot="1"]').tap();
  await page.waitForFunction(()=>Auralis.game.scene.getScene('world').hero.windPotionUntil>Date.now());
  const boostedWalk=await sample(.35),boostedRun=await sample(.9);
  assert.ok(Math.abs(boostedWalk/walk-1)<.01);
  assert.ok(Math.abs(boostedRun/run-1.4)<.02);
  assert.ok(await page.locator('[data-effect-id="windPotion"]').isVisible());
  assert.ok((await page.request.get(new URL('/assets/icons/potions/wind.png',url).href)).ok());
  assert.equal(await page.evaluate(()=>Auralis.game.scene.getScene('world').hero.inventory.find(item=>item.id==='windPotion').quantity),1);
  // Move the existing wall-clock deadline instead of sleeping one minute.
  await page.evaluate(()=>{Auralis.game.scene.getScene('world').hero.windPotionUntil=Date.now()-1;});
  assert.ok(Math.abs((await sample(.9))/run-1)<.01);
  assert.deepEqual(errors,[]);
  console.log('PASS Wind Potion through real quick-slot/joystick touch: walk unchanged, run ×1.4, expiry restores ordinary speed.');
 }finally{await browser?.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
