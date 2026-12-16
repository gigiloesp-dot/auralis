const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');
const state=page=>page.evaluate(()=>{
 const h=Auralis.game.scene.getScene('world').hero;
 return {stage:h.starterGiftClaimed||0,items:h.inventory.map(x=>x.id),gold:h.gold,potions:h.potions,equip:Object.keys(h.equipment)};
});
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 const browser=await chromium.launch(launchOptions);
 try{
  for(const [lang,t] of Object.entries({
   ru:{cont:'Продолжить',create:'Создать персонажа',start:'Начать приключение',equip:'Надеть',title:'Сундук 1-го уровня',next:'Сундук 5-го уровня',open:'Открыть сундук'},
   en:{cont:'Continue',create:'Create character',start:'Begin adventure',equip:'Equip',title:'Level 1 chest',next:'Level 5 chest',open:'Open chest'},
   es:{cont:'Continuar',create:'Crear personaje',start:'Comenzar aventura',equip:'Equipar',title:'Cofre de nivel 1',next:'Cofre de nivel 5',open:'Abrir cofre'},
  })){
   const page=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}});
   const errors=[];page.on('pageerror',err=>errors.push(err.message));
   await page.addInitScript(lang=>localStorage.setItem('auralis_language',lang),lang);
   await page.goto(process.env.AURALIS_URL||host.url);
   await page.locator('[data-menu-action=continue]').tap();
   await page.getByRole('button',{name:t.create,exact:true}).first().tap();
   await page.locator('.class-card:has(.hero-archer)').tap();
   await page.locator('input').fill('StarterQA');
   await page.getByRole('button',{name:t.start,exact:true}).tap();
   await page.waitForFunction(()=>!!window.Auralis?.game.scene.getScene('world').inventoryPanel);
   await page.locator('#pause-btn').tap();await page.locator('[data-pause-action=inventory]').tap();
   const bag=page.locator('#inventory-panel');
   const chest=bag.locator('[data-starter-gift]');
   assert.equal(await chest.getAttribute('aria-label'),t.title);
   assert.equal(await chest.locator('path').count()>5,true);
   const detail=bag.locator('.starter-gift-detail');
   const before=await state(page);
   assert.deepEqual(before.items,[]);
   await chest.tap();assert.equal(await detail.getAttribute('aria-label'),t.title);
   const claim=detail.locator('[data-starter-gift-claim]');
   assert.equal(await claim.innerText(),t.open);
   await claim.tap();
   assert.deepEqual(await state(page),{stage:1,items:['chest_0','gloves_0','pants_0','boots_0','weapon_archer_0'],gold:before.gold,potions:{hp:before.potions.hp+5,mp:before.potions.mp+5},equip:[]});
   assert.equal(await chest.getAttribute('aria-label'),t.next);
   await chest.tap();assert.equal(await claim.isDisabled(),true);
   await detail.locator('.item-actions button').last().tap();
   await bag.locator('.inventory-cell.occupied').first().tap();
   await bag.getByRole('button',{name:t.equip,exact:true}).tap();
   assert.deepEqual((await state(page)).equip,['chest']);
   if(lang==='ru'){
    await page.reload();
    await page.locator('[data-menu-action=continue]').tap();
    await page.getByRole('button',{name:t.cont,exact:true}).first().tap();
    await page.waitForFunction(()=>!!window.Auralis?.game.scene.getScene('world').inventoryPanel);
    await page.locator('#pause-btn').tap();await page.locator('[data-pause-action=inventory]').tap();
    assert.equal(await chest.getAttribute('aria-label'),t.next);
    assert.deepEqual((await state(page)).equip,['chest']);
    assert.equal((await state(page)).items.length,4);
    // Simulate leveling for the test only; use real touch through every chest.
    for(const level of [5,10,15,20]){
     await page.evaluate(n=>Auralis.game.scene.getScene('world').hero.level=n,level);
     await chest.tap();
     assert.equal(await claim.getAttribute('data-starter-gift-claim'),String(level));
     await claim.tap();
    }
    assert.equal(await chest.count(),0);
    const final=await state(page);
    assert.equal(final.stage,5);
    assert.deepEqual(final.items.slice(-2),['ring_2','weapon_archer_3']);
    assert.equal(final.gold,before.gold+10000);
   }
   assert.deepEqual(errors,[]);
   await page.close();
   console.log('PASS '+lang+' real Android landscape touches, separate equip, locked next chest'+(lang==='ru'?' and reload plus remaining stages':''));
  }
 }finally{await browser.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
