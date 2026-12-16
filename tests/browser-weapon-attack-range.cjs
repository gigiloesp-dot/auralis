const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');
const {openPausePanel,resumeGame}=require('./panelNavigation.cjs');
(async()=>{
 const external=process.env.AURALIS_URL,server=external?null:await startServer();
 let browser;
 try{
  browser=await chromium.launch(launchOptions);
  for(const [language,classId] of [['ru','archer'],['en','mage'],['es','warrior']]){
   const page=await browser.newPage({...devices['Pixel 7'],viewport:{width:740,height:320},screen:{width:740,height:320}});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.addInitScript(language=>localStorage.setItem('auralis_language',language),language);
   await page.goto(external||server.url);
   await page.locator('[data-menu-action=new]').tap();
   await page.locator('.class-card:has(.hero-'+classId+')').tap();
   await page.locator('input').fill('WeaponRangeQA');
   await page.locator('.menu-content>button.primary').tap();
   await page.waitForFunction(()=>Auralis.game.scene.getScene('world')?.equipmentPanel&&!Auralis.game.scene.getScene('world').loadingTicket);
   const item='weapon_'+classId+'_11';
   const expected=await page.evaluate(async ({language,item})=>{
    const s=Auralis.game.scene.getScene('world'),h=s.hero;
    const {heroAttackRange}=await import('/js/combat/heroAttackRange.js');
    const {weaponAttackRange}=await import('/js/equipment/items.js');
    const {gearRangeValue}=await import('/js/ui/gearLabels.js');
    const weapon={id:item,rarity:'legendary',quantity:1,affix:'vampirism2'};
    h.gold=12345;
    h.level=56;h.equipment={weapon,ring:{id:'ring_5',rarity:'epic',quantity:1}};h.inventory=[];
    const fmt=(r,signed=false)=>gearRangeValue('attack',r.min,r.max,language,signed);
    const physical=fmt(heroAttackRange(h)),magic=fmt(heroAttackRange(h,true));
    const actual=s.monsters,random=Math.random;
    let low,high;
    try{let rolls=[.999,0];Math.random=()=>rolls.shift()??.999;low=actual.damage(1,false,s.playNow);rolls=[.999,1];high=actual.damage(1,false,s.playNow);}
    finally{Math.random=random;}
    return {weapon:fmt(weaponAttackRange(weapon,h),true),physical,magic,low:low.damage,high:high.damage,gold:h.gold.toLocaleString(language)};
   },{language,item});
   assert.ok(expected.high>expected.low);
   await openPausePanel(page,'equipment');
   const magic=classId==='mage';
   const stat=magic?'magicAttack':'physicalAttack',absent=magic?'physicalAttack':'magicAttack';
   assert.equal(await page.locator('[data-equipment-stat='+stat+'] strong').innerText(),magic?expected.magic:expected.physical);
   assert.equal(await page.locator('[data-equipment-stat='+absent+']').count(),0);
   assert.match(await page.locator('[data-equipment-stat=lifeSteal] strong').innerText(),/3%/);
   await page.locator('[data-equipment-slot=weapon]').tap();
   assert.ok((await page.locator('#equipment-panel .item-detail').innerText()).includes(expected.weapon));
   await page.locator('.equipment-close').tap();await resumeGame(page);
   await openPausePanel(page,'inventory');
   const badge=page.locator('.inventory-gold');
   assert.ok((await badge.textContent()).includes(expected.gold));
   const layout=await badge.evaluate(b=>({coin:b.getBoundingClientRect().right,close:b.nextElementSibling.getBoundingClientRect().left}));
   assert.ok(layout.coin<=layout.close);
   await page.evaluate(()=>{const s=Auralis.game.scene.getScene('world');s.hero.gold=0;s.refreshHud();});
   assert.match(await badge.textContent(),/: 0$/);
   await page.locator('.inventory-heading button').tap();await resumeGame(page);
   await openPausePanel(page,'character');
   const summary=await page.locator('.character-summary').innerText();
   assert.ok(summary.includes(magic?expected.magic:expected.physical));
   assert.doesNotMatch(summary,language==='ru'?/Магическая атака/:language==='en'?/Physical attack/i:/Ataque mágico/i);
   assert.match(await page.locator('.character-summary').innerText(),/3%/);
   assert.deepEqual(errors,[]);
   console.log('PASS '+[language,classId].join(' '),expected);
   await page.close();
  }
 }finally{await browser?.close();await server?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
