const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions,openNpc}=require('./browserHarness.cjs');
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 let browser;
 try{
  browser=await chromium.launch(launchOptions);
  for(const [language,purchased] of [['ru','Куплено'],['en','Purchased'],['es','Comprado']]){
   const page=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}});
   const errors=[];page.on('pageerror',err=>errors.push(err.message));
   await page.goto(process.env.AURALIS_URL||host.url);
   await page.locator('[data-menu-action=new]').tap();
   await page.locator('input').fill('ShopQuantityQA');
   await page.locator('.menu-content>button.primary').tap();
   await page.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.npcPanel);
   await page.evaluate(async lang=>{
    const s=Auralis.game.scene.getScene('world'),{NPCS}=await import('/js/npc/npcData.js'),npc=NPCS.find(n=>n.id==='mira');
    s.setLanguage(lang);Object.assign(s.hero,{x:npc.x,y:npc.y,gold:10000,potions:{hp:3,mp:4},inventory:[{id:'ironSword',rarity:'common',refinement:7}]});
   },language);
   const state=()=>page.evaluate(()=>{
    const h=Auralis.game.scene.getScene('world').hero;
    return {gold:h.gold,potions:h.potions,inventory:h.inventory};
   });
   await openNpc(page,'mira');
   await page.locator('[data-npc-service=shop]').tap();
   const buy=page.locator('[data-npc-consumable-buy=hpPotion]'),confirm=page.locator('[data-npc-trade-confirm]');
   const cancel=page.locator('[data-npc-trade-cancel]'),qty=page.locator('[data-npc-buy-quantity]');
   await buy.tap();
   assert.equal(await qty.getAttribute('inputmode'),'numeric');
   assert.equal(await qty.getAttribute('enterkeyhint'),'done');
   await page.setViewportSize({width:844,height:230});
   await page.waitForFunction(()=>document.querySelector('.npc-trade-modal')?.getBoundingClientRect().bottom<=window.visualViewport.height);
   await page.setViewportSize({width:844,height:390});
   await qty.fill('0');assert.equal(await confirm.isDisabled(),true);
   await qty.fill('1.5');assert.equal(await confirm.isDisabled(),true);
   await qty.fill('12');assert.match(await page.locator('.npc-trade-total').innerText(),/120/);
   await cancel.tap();
   assert.equal((await state()).gold,10000);
   await buy.tap();await qty.fill('12');await confirm.tap();
   assert.equal(await confirm.count(),0);
   assert.equal(await buy.evaluate(n=>n.classList.contains('npc-purchased')),true);
   const feedback=page.locator('.npc-trade-feedback');
   assert.equal(await feedback.innerText(),purchased);
   const bounds=await feedback.boundingBox();assert.ok(bounds.y>0.65*390&&bounds.y+bounds.height<=390);
   let h=await state();
   assert.equal(h.gold,9880);assert.deepEqual(h.potions,{hp:15,mp:4});
   await buy.tap();await qty.fill('90');await confirm.tap();
   assert.ok(await page.locator('.npc-trade-error').isVisible());
   assert.deepEqual(await state(),h);
   await cancel.tap();
   const armor=page.locator('[data-npc-consumable-buy=armorRefinementScroll]');
   await armor.tap();await qty.fill('2');assert.match(await page.locator('.npc-trade-total').innerText(),/12[\s.,]?000/);
   await confirm.tap();assert.ok(await page.locator('.npc-trade-error').isVisible());assert.deepEqual(await state(),h);
   await qty.fill('1');await confirm.tap();h=await state();assert.equal(h.gold,3880);assert.equal(h.inventory.at(-1).id,'armorRefinementScroll');
   await page.locator('[data-npc-tab=sell]').tap();
   assert.match(await page.locator('.npc-shop-row .item-summary-name').first().innerText(),/^\+7 /);
   assert.equal(await page.locator('.npc-refinement-badge').first().innerText(),'+7');
   const sell=page.locator('[data-npc-sell-index="0"]');
   await sell.tap();assert.equal(await qty.count(),0);
   await cancel.tap();assert.deepEqual(await state(),h);
   await sell.tap();
   await page.evaluate(()=>{const inv=Auralis.game.scene.getScene('world').hero.inventory;inv[0]={...inv[0]};});
   await confirm.tap();assert.ok(await page.locator('.npc-trade-error').isVisible());assert.deepEqual(await state(),h);
   await cancel.tap();
   // A stale row cannot be used even after cancelling; refresh it via tabs.
   await page.locator('[data-npc-tab=shop]').tap();
   await page.locator('[data-npc-tab=sell]').tap();
   await sell.tap();await confirm.tap();assert.equal(await confirm.count(),0);
   const final=await state();assert.ok(final.gold>h.gold);assert.deepEqual(final.inventory,h.inventory.slice(1));
   assert.deepEqual(errors,[]);
   await page.close();
   console.log('PASS '+language+': numeric quantity, explicit total, nonpartial failures, bought feedback, refined sale cancel/stale/confirm');
  }
 }finally{await browser?.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
