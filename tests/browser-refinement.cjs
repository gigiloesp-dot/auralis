const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');
const {openPausePanel}=require('./panelNavigation.cjs');
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 const browser=await chromium.launch(launchOptions);
 try{
  for(const [language,create,start,title,unequip,hint] of [
   ['ru','Создать персонажа','Начать приключение','Дарование','Снять','Надетые вещи сначала сними.'],
   ['en','Create character','Begin adventure','Refinement','Unequip','Unequip worn gear first.'],
   ['es','Crear personaje','Comenzar aventura','Mejora de equipo','Desequipar','Quítate primero el equipo puesto.'],
  ]){
   const page=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}});
   const errors=[];page.on('pageerror',err=>errors.push(err.message));
   await page.addInitScript(lang=>localStorage.setItem('auralis_language',lang),language);
   await page.goto(process.env.AURALIS_URL||host.url);
   await page.locator('[data-menu-action=continue]').tap();
   await page.getByRole('button',{name:create,exact:true}).first().tap();
   await page.locator('.class-card:has(.hero-archer)').tap();
   await page.locator('input').fill('RefinementQA');
   await page.getByRole('button',{name:start,exact:true}).tap();
   await page.waitForFunction(()=>!!window.Auralis?.game.scene.getScene('world').inventoryPanel).catch(async err=>{
    const diagnostic=await page.locator('#error').textContent();
    throw new Error([err.message,diagnostic,...errors].filter(Boolean).join(' · '));
   });
   await page.evaluate(()=>{
    const s=Auralis.game.scene.getScene('world'),h=s.hero;
    h.gold=99999;
    h.inventory=[
     {id:'armorRefinementScroll',quantity:1},
     {id:'leatherVest'},
     {id:'weaponRefinementScroll',quantity:5},
     {id:'weaponRefinementWard',quantity:9},
     {id:'refinementLuckyStone',quantity:1}
    ];
    h.equipment={weapon:{id:'weapon_archer_0',refinement:12}};
   });
   await openPausePanel(page,'inventory');
   const bag=page.locator('#inventory-panel');
   const overlay=bag.locator('.refinement-overlay');
   const confirm=bag.locator('[data-refinement-field=confirm]');
   await bag.locator('[data-refinement-scroll=armorRefinementScroll]').tap();
   assert.equal(await bag.locator('[data-refinement-scroll=armorRefinementScroll]').getAttribute('aria-pressed'),'true');
   // The incompatible weapon is not offered under the armor scroll.
   assert.equal(await bag.locator('[data-refinement-slot=weapon]').count(),0);
   await bag.locator('.inventory-cell.refinement-compatible').tap();
   assert.equal(await overlay.getByRole('dialog').getAttribute('aria-label'),title);
   assert.equal(await overlay.locator('[data-refinement-chance]').getAttribute('data-refinement-chance'),'1');
   const size=await overlay.locator('.refinement-dialog').boundingBox();
   assert.ok(size.height<=390&&size.y>=0&&size.x>=0);
   await confirm.tap();
   assert.match(await overlay.locator('[role=status]').innerText(),/\+0 → \+1/);
   assert.equal(await confirm.count(),0,'The result does not allow an accidental second attempt.');
   await overlay.locator('[data-refinement-field=next]').tap();
   assert.equal(await confirm.isDisabled(),true,'Used first slot scroll; target still resolves after the bag index shifts.');
   await overlay.locator('[data-refinement-field=close]').tap();
   await bag.locator('[data-refinement-scroll=weaponRefinementScroll]').tap();
   assert.ok((await bag.locator('.refinement-strip').innerText()).includes(hint));
   assert.equal(await bag.locator('[data-refinement-slot=weapon], .inventory-cell.refinement-compatible').count(),0);
   assert.equal(await overlay.count(),0,'An equipped item is not offered for refinement.');
   await bag.locator('.inventory-heading button').tap();
   await openPausePanel(page,'equipment');
   await page.locator('[data-equipment-slot=weapon]').tap();
   await page.locator('#equipment-panel .item-actions').getByRole('button',{name:unequip,exact:true}).tap();
   await page.locator('.equipment-close').tap();
   await openPausePanel(page,'inventory');
   await bag.locator('[data-refinement-scroll=weaponRefinementScroll]').tap();
   await bag.locator('.inventory-cell.refinement-compatible').tap();
   assert.equal(await confirm.isDisabled(),true);
   assert.ok((await overlay.locator('h3').innerText()).startsWith('+12 '));
   assert.equal(await page.locator('[data-refine-glow]').count(),0,'Refined icons do not carry a glow');
   assert.match(await overlay.locator('.refinement-costs').innerText(),/100\s?000|100,000|100\.000/);
   await overlay.locator('[data-refinement-field=useProtection]').tap();
   await overlay.locator('[data-refinement-field=useLuckyStone]').tap();
   assert.equal(Number(await overlay.locator('[data-refinement-chance]').getAttribute('data-refinement-chance')).toFixed(3),'0.110');
   await page.evaluate(()=>{
    const s=Auralis.game.scene.getScene('world');
    s.hero.gold=100000;
    s.inventoryPanel.refinement.render();
    Math.random=()=>.9999;
   });
   assert.equal(await confirm.isDisabled(),false);
   await confirm.tap();
   assert.match(await overlay.locator('[role=status]').innerText(),/\+12 → \+12/);
   assert.deepEqual(await page.evaluate(()=>{
    const h=Auralis.game.scene.getScene('world').hero;
    return {inventory:h.inventory.map(x=>[x.id,x.refinement]),gold:h.gold,weapon:h.equipment.weapon};
   }),{inventory:[['leatherVest',1],['weapon_archer_0',12]],gold:0,weapon:undefined});
   assert.deepEqual(errors,[]);
   await page.close();
   console.log('PASS '+language+': landscape touch, backpack only, unequip through character screen, costs, repeat safety, protection and luck');
  }
 }finally{await browser.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
