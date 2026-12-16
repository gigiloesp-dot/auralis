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
    localStorage.setItem('auralis_save_v2_slot_1',JSON.stringify({version:3,name:'HelmetQACase',classId:'archer',x:1030,y:1140,level:25,gold:713,equipment:{weapon:{id:'weapon_archer_2',rarity:'rare'},helmet:{id:'helmet_4',rarity:'epic'}},inventory:full?Array.from({length:60},()=>({id:'copperRing',rarity:'common'})):[{id:'helmet_0',rarity:'rare'}]}));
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
   assert.equal(first.items.length,full?60:0);
   assert.equal(first.retired.length,full?1:2);
   assert.ok(first.retired.some(i=>i.id==='helmet_4'&&i.rarity==='epic'));
   assert.equal(await page.locator('#inventory-panel .inventory-cell.occupied').count(),full?60:0);
   await page.reload();await play();await bag();
   const final=await state();
   assert.deepEqual(final.retired,first.retired);
   assert.equal(final.items.length,full?60:0);
   assert.ok(final.items.every(i=>!i.id.startsWith('helmet_')));
   assert.deepEqual(errors,[]);
   console.log('PASS retired helmet, real UI and old save migration',language,full?'full bag + reload':'room available');
   await ctx.close();
  }
 }finally{await browser?.close();await host.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
