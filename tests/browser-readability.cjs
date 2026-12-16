const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');
const {openPausePanel}=require('./panelNavigation.cjs');
(async()=>{
 const external=process.env.AURALIS_URL,host=external?null:await startServer();
 const browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const viewport={width:844,height:390};
  const page=await browser.newPage({...devices['Pixel 7'],viewport,screen:viewport});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>localStorage.setItem('auralis_language','ru'));
  await page.goto(external||host.url);
  await page.locator('[data-menu-action=new]').tap();
  await page.locator('.class-card:has(.hero-paladin)').tap();
  await page.locator('input').fill('ReadabilityQA');
  await page.getByRole('button',{name:'Начать приключение',exact:true}).tap();
  await page.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.world?.chunkWorld&&document.querySelector('#world-loading')?.hidden);
  assert.equal(await page.locator('#minimap').evaluate(c=>c.width),240);
  await page.evaluate(async()=>{
   const s=Auralis.game.scene.getScene('world'),c=(await import('/js/world/regionContent.js')).getRegionContent('north');
   const town=c.towns.find(t=>t.id==='frostford');
   s.world.load({region:'north',...(town.spawn||town)});
  });
  const townLabels=await page.evaluate(()=>{
   const c=Auralis.game.scene.getScene('world').world.chunkWorld;
   return [...c.chunks.values()].flatMap(x=>x.npcRecords.flatMap(n=>n.body.list.filter(t=>t.npcLabelId))).map(n=>({label:n.text,resolution:n.style.resolution,size:n.style.fontSize,weight:n.style.fontStyle}));
  });
  assert.ok(townLabels.some(n=>n.label==='Телепорт'&&n.resolution===2&&n.size==='13px'&&n.weight==='bold'),JSON.stringify(townLabels));
  const ordinary=await page.evaluate(async()=>{
   const s=Auralis.game.scene.getScene('world'),m=s.monsters.spawn({type:'snowBear',id:'readability-fixture',x:s.hero.x,y:s.hero.y-70,level:33});
   m.kind={...m.kind,names:{...m.kind.names,ru:'Бивнебородый белый медведь'}};
   s.monsters.hit(m,2,s.playNow);s.targetPanel.update(m);
   return {nameAlloc:m.nameLabel!==null,shown:s.targetPanel.name.textContent};
  });
  assert.deepEqual(ordinary,{nameAlloc:false,shown:'Бивнебородый белый медведь'});
  const boss=await page.evaluate(()=>{
   const s=Auralis.game.scene.getScene('world'),m=s.monsters.spawn({type:'snowBear',id:'readability-boss-fixture',x:s.hero.x,y:s.hero.y-90,level:33,bossType:'mini',names:{ru:'Тестовый босс'}});
   s.monsters.hit(m,2,s.playNow);s.targetPanel.update(m);
   return {nameAlloc:m.nameLabel!==null,shown:s.targetPanel.name.textContent,boss:m.kind.boss};
  });
  assert.deepEqual(boss,{nameAlloc:false,shown:'Тестовый босс',boss:true});
  assert.equal(await page.locator('#target-name').evaluate(n=>getComputedStyle(n).whiteSpace),'normal');
  await openPausePanel(page,'equipment');
  const figure=page.locator('.equipment-avatar');await page.waitForFunction(()=>document.querySelector('.equipment-avatar')?.dataset.previewStatus==='ready');
  assert.equal(await figure.evaluate(n=>n.naturalWidth),640);
  const portrait=page.locator('.equipment-face-portrait');
  assert.match(await portrait.evaluate(n=>getComputedStyle(n).backgroundImage),/paladin-registered\.webp/);
  assert.ok((await portrait.boundingBox()).height>=44);
  assert.deepEqual(errors,[]);
  console.log('PASS: snowy-town NPC labels ×2, unobstructed target name, 240px minimap and matching 640px Paladin preview with portrait');
 }finally{await browser.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
