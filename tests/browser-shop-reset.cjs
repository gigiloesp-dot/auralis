const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {startServer,launchOptions,openNpc}=require('./browserHarness.cjs');
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 let browser;
 try{
  browser=await chromium.launch(launchOptions);
  for(const [language,width,height,label] of [['ru',740,320,'Задания'],['en',844,390,'Quests'],['es',640,276,'Misiones']]){
   const context=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true});
   const page=await context.newPage(),errors=[];
   page.on('pageerror',err=>errors.push(err.message));
   await page.goto(process.env.AURALIS_URL||host.url);
   await page.locator('[data-menu-action=new]').tap();
   await page.locator('input').fill('ShopResetQA');
   await page.locator('.menu-content>button.primary').tap();
   await page.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.world,undefined,{timeout:90000});
   await page.evaluate(language=>{
    const s=Auralis.game.scene.getScene('world');
    s.setLanguage(language);
    s.hero.level=56;
    s.hero.inventory=Array.from({length:14},()=>({id:'ironSword',rarity:'common',quantity:1}));
   },language);
   const p=page.locator('.npc-panel'),tabs=p.locator('.npc-tabs button');
   const move=async id=>page.evaluate(async id=>{
    const s=Auralis.game.scene.getScene('world'),{NPCS}=await import('/js/npc/npcData.js'),n=NPCS.find(n=>n.id===id);
    s.world.load({region:n.region,x:n.x,y:n.y});
    const live=s.world.npcResidents().find(n=>n.id===id);s.hero.x=live.x;s.hero.y=live.y;s.world.update();
   },id);
   const ids=()=>tabs.evaluateAll(ns=>ns.map(n=>n.dataset.npcTab));
   const active=()=>tabs.evaluateAll(ns=>ns.find(n=>n.getAttribute('aria-pressed')==='true')?.dataset.npcTab);
   const offset=()=>p.evaluate(n=>n.scrollTop);
   const close=()=>p.locator('[data-npc-close]').tap();
   const scroll=async()=>{
    assert.ok(await p.evaluate(n=>n.scrollHeight>n.clientHeight+30),'test needs real overflowing content');
    await p.evaluate(n=>{n.scrollTop=n.scrollHeight;});
    assert.ok(await offset()>30);
   };
   await move('frostford-armorsmith');
   const shop=p.locator('[data-npc-service=shop]'),quests=p.locator('[data-npc-service=quest]'),back=p.locator('[data-npc-back]');
   await openNpc(page,'frostford-armorsmith');
   assert.equal(await quests.innerText(),label);
   assert.equal(await p.locator('[data-npc-service]').count(),3);
   await shop.tap();
   assert.deepEqual(await ids(),['shop','sell']);
   assert.equal(await active(),'shop');
   await scroll();await close();await openNpc(page,'frostford-armorsmith');await shop.tap();
   assert.equal(await active(),'shop');assert.equal(await offset(),0,'reopened equipment stock starts at top');
   await p.locator('[data-npc-tab=sell]').tap();
   await scroll();await close();await openNpc(page,'frostford-armorsmith');await shop.tap();
   assert.equal(await active(),'shop');assert.equal(await offset(),0,'reopening after scrolled Sell resets to Goods');
   await back.tap();await quests.tap();
   const quest=p.locator('[data-quest-id=north_dispatch_1]');
   assert.equal(await quest.count(),1);
   await quest.locator('button').tap();
   assert.equal(await page.evaluate(()=>Auralis.game.scene.getScene('world').hero.quests.north_dispatch_1.state),'active');
   await close();await openNpc(page,'frostford-armorsmith');await shop.tap();
   assert.equal(await active(),'shop');assert.equal(await offset(),0,'reopening after Quests resets to Goods');
   await close();await move('forest-armorsmith');await openNpc(page,'forest-armorsmith');
   assert.ok(await quests.isDisabled(),'non-quest merchant shows unavailable quest service');
   await close();await move('gunnar');await openNpc(page,'gunnar');
   assert.equal(await p.locator('[data-quest-id=north_dispatch_1] button').count(),1,'old quest recipient still pays');
   await p.locator('[data-quest-id=north_dispatch_1] button').tap();
   assert.equal(await page.evaluate(()=>Auralis.game.scene.getScene('world').hero.quests.north_dispatch_1.state),'claimed');
   assert.deepEqual(errors,[]);
   console.log('PASS reset after scrolled Goods and Sell, Quest tab only when relevant, old recipient intact',language,width,height);
   await context.close();
  }
 }finally{await browser?.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
