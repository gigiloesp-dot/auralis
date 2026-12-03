const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
const {openPausePanel,resumeGame}=require('./panelNavigation.cjs');
(async()=>{
 const host=await startServer();let browser;
 try{
  browser=await chromium.launch(launchOptions);
  for(const [language,full] of [['ru',true],['en',false],['es',false]]){
   const ctx=await browser.newContext({viewport:{width:740,height:320},isMobile:true,hasTouch:true}),page=await ctx.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await ctx.addInitScript(({language,full})=>{
    if(localStorage.getItem('old-helmet-fixture'))return;
    localStorage.setItem('auralis_language',language);
    localStorage.setItem('old-helmet-fixture','1');
    localStorage.setItem('auralis_save_v2_slot_1',JSON.stringify({version:3,name:'HelmetQACase',classId:'archer',x:1030,y:1140,level:25,gold:713,equipment:{weapon:{id:'weapon_archer_2',rarity:'rare'},helmet:{id:'helmet_4',rarity:'epic'}},inventory:full?Array.from({length:60},()=>({id:'copperRing',rarity:'common'})):[]}));
   },{language,full});
   const play=async()=>{await page.locator('[data-menu-action=continue]').tap();await page.locator('.slot-row button.primary').first().tap();await page.waitForFunction(()=>Auralis.game.scene.getScene('world')?.equipmentPanel);};
   await page.goto(host.url);await play();
   const state=()=>page.evaluate(()=>{
    const s=Auralis.game.scene.getScene('world'),h=s.hero;
    const raw=JSON.parse(localStorage.getItem('auralis_save_v2_slot_1_before_headgear_retirement'));
    return {wear:h.equipment,items:h.inventory,retired:h.retiredHeadgear??[],gold:h.gold,old:raw.equipment.helmet};
   });
   const first=await state();
   assert.equal(first.wear.helmet,undefined);assert.equal(first.wear.weapon.id,'weapon_archer_2');assert.equal(first.gold,713);
   assert.deepEqual(first.old,{id:'helmet_4',rarity:'epic'});
   await openPausePanel(page,'equipment');assert.equal(await page.locator('[data-equipment-slot=helmet]').count(),0);
   await page.locator('.equipment-close').tap();await resumeGame(page);
   const bag=async()=>openPausePanel(page,'inventory');
   await bag();
   if(full){
    assert.equal(first.items.length,60);assert.equal(first.retired.length,1);
    assert.match(await page.locator('#inventory-panel .inventory-message').innerText(),/Старый шлем сохранён/);
    await page.locator('.inventory-cell.occupied').first().tap();await page.getByRole('button',{name:'Выкинуть',exact:true}).tap();await page.getByRole('button',{name:'Да, выкинуть',exact:true}).tap();
    await page.reload();await play();await bag();
   }
   const final=await state(),index=final.items.findIndex(i=>i.id==='helmet_4');
   assert.ok(index>=0);assert.equal(final.retired.length,0);assert.equal(final.items.filter(i=>i.id==='helmet_4').length,1);assert.equal(final.items[index].rarity,'epic');
   await page.locator('.inventory-cell').nth(index).tap();
   assert.equal(await page.locator('#inventory-panel .item-actions .primary').count(),0);
   assert.match(await page.locator('#inventory-panel .item-detail-body').innerText(),({ru:/надеть нельзя/,en:/cannot be equipped/,es:/no se puede equipar/})[language]);
   assert.deepEqual(errors,[]);
   console.log('PASS retired helmet, real UI and old save migration',language,full?'full bag + reload':'room available');
   await ctx.close();
  }
 }finally{await browser?.close();await host.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
