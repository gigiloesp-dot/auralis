const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
(async()=>{
 const external=process.env.AURALIS_URL,host=external?null:await startServer();
 let browser;
 try{
  browser=await chromium.launch(launchOptions);
  const c=await browser.newContext({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}}),p=await c.newPage();
  const errors=[];p.on('pageerror',e=>errors.push(String(e))&&console.error(e));
  await p.goto(external||host.url);
  await p.locator('[data-menu-action=new]').tap();
  await p.locator('input').fill('MedallionQA');
  await p.locator('.menu-content>button.primary').tap();
  await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.controls&&document.querySelector('#world-loading')?.hidden,undefined,{timeout:55000});
  assert.ok(await p.evaluate(async()=>{
   const attack=document.getElementById('attack'),style=getComputedStyle(attack,'::before'),image=new Image();
   image.src=style.backgroundImage.match(/url\("(.*)"\)/)[1];
   await image.decode();
   return image.naturalWidth===1086&&style.pointerEvents==='none'&&style.backgroundPosition==='49.9% 20%'&&style.borderRadius==='50%';
  }));
  for(const [width,height]of [[844,390],[640,276],[520,290]]){
   await p.setViewportSize({width,height});
   const attack=p.locator('#attack');
   assert.ok(await attack.getAttribute('aria-label'));
   const r=await attack.boundingBox();
   assert.ok(r.width===r.height&&r.width>=44&&r.x+r.width<=width&&r.y+r.height<=height);
   await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world');window.attackChanges=0;
    document.getElementById('attack').addEventListener('pointerdown',()=>{if(s.controls.attacking&&s.controls.attackQueued)window.attackChanges++;},{once:true});
   });
   await attack.tap();
   assert.equal(await p.evaluate(()=>window.attackChanges),1);
   if(width===844&&process.env.ATTACK_CAPTURE)await attack.screenshot({path:process.env.ATTACK_CAPTURE});
   console.log('PASS attack medallion and real touch',width,height);
  }
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();await host?.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
