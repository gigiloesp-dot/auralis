const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer,openNpc}=require('./browserHarness.cjs');
(async()=>{
 const external=process.env.AURALIS_URL,host=external?null:await startServer();
 let browser;
 try{
  browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const context=await browser.newContext({...devices['Pixel 7'],deviceScaleFactor:2.75,viewport:{width:844,height:390},screen:{width:844,height:390}});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',err=>{errors.push(err.message);console.error(err.stack);});
  await page.goto(external||host.url);
  await page.locator('[data-menu-action=new]').tap();
  await page.locator('input').fill('SharpWorldQA');
  await page.locator('.menu-content>button.primary').tap();
  await page.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.npcPanel&&document.querySelector('#world-loading')?.hidden,undefined,{timeout:55000});
  const geometry=()=>page.evaluate(()=>{
   const {game}=Auralis,s=game.scene.getScene('world'),c=game.canvas,r=c.getBoundingClientRect(),cam=s.cameras.main;
   const hit=cam.getWorldPoint(game.scale.transformX(r.left+r.width/2),game.scale.transformY(r.top+r.height/2));
   return {css:[r.width,r.height],device:[c.width,c.height],zero:[r.left,r.top],worldWidth:cam.worldView.width,center:[hit.x,hit.y],actualCenter:[cam.worldView.centerX,cam.worldView.centerY],zoom:cam.zoom/game.renderMetrics.scaleX,inputX:game.scale.transformX(r.left+r.width/2)};
  });
  const a=await geometry();
  assert.deepEqual(a.css,[844,390]);assert.deepEqual(a.device,[1688,780]);assert.deepEqual(a.zero,[0,0]);assert.equal(a.inputX,844);
  assert.ok(Math.abs(a.worldWidth-844/a.zoom)<2);
  assert.ok(a.center.every((v,i)=>Math.abs(v-a.actualCenter[i])<2));
  const target=await page.evaluate(()=>{
   const {game}=Auralis,s=game.scene.getScene('world'),h=s.hero;
   s.world.load({region:'forest',x:1330,y:1240});h.hp=h.maxHp=10000;
   const a=s.monsters.monsters.find(m=>m.id==='forest-starter-wolf-0'),b=s.monsters.monsters.find(m=>m.id==='forest-starter-wolf-1'),camera=s.cameras.main;
   for(const [m,x,y] of [[a,55,0],[b,95,60]]){
    Object.assign(m,{x:h.x+x,y:h.y+y,homeX:h.x+x,homeY:h.y+y,kind:{...m.kind,speed:0},lastHit:s.playNow+60000});
    s.monsters.setMonsterVisible(m,true);
   }
   s.monsters.update(s.playNow,0);s.monsters.select(a,s.playNow);
   const p=camera.matrix.transformPoint(b.body.x-camera.scrollX,b.body.y-28-camera.scrollY,{});
   return {id:b.id,x:p.x/game.renderMetrics.scaleX,y:p.y/game.renderMetrics.scaleY};
  });
  assert.equal(await page.evaluate(p=>document.elementFromPoint(p.x,p.y)===Auralis.game.canvas,target),true);
  await page.touchscreen.tap(target.x,target.y);
  await page.waitForFunction(id=>document.querySelector('#target-panel').dataset.monsterId===id,target.id);
  await page.setViewportSize({width:640,height:276});
  await page.waitForFunction(()=>Auralis.game.canvas.width===1280&&Auralis.game.canvas.getBoundingClientRect().width===640);
  const b=await geometry();
  assert.deepEqual(b.device,[1280,552]);assert.deepEqual(b.zero,[0,0]);assert.equal(b.inputX,640);
  assert.ok(Math.abs(b.worldWidth-640/b.zoom)<2);
  const cdp=await context.newCDPSession(page);
  const pair=(spread)=>[{id:1,x:320-spread,y:143},{id:2,x:320+spread,y:143}];
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:pair(38)});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:pair(57)});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  assert.ok(Math.abs((await geometry()).zoom/b.zoom-1.5)<.04);
  await page.evaluate(()=>{
   const s=Auralis.game.scene.getScene('world'),n=s.world.npcResidents().find(n=>n.id==='borin');
   Object.assign(s.hero,{x:n.x,y:n.y});
   const v=s.project(n.x,n.y);s.cameras.main.centerOn(v.x,v.y);s.world.update();
  });
  await openNpc(page,'borin');
  const np=page.locator('.npc-panel');
  assert.equal(await np.locator('[data-npc-storage]').count(),1);
  assert.doesNotMatch(await np.innerText(),/Дороги ведут|Переходы в другие регионы|X \d+\s*\/\s*Y \d+/);
  await np.locator('[data-npc-storage]').tap();assert.ok(await page.locator('.storage-panel').isVisible());
  assert.deepEqual(errors,[]);
  console.log('PASS 2× live framebuffer, unchanged world framing, Phaser pointer conversion, two-finger pinch and compact Borin storage');
 }finally{await browser?.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
