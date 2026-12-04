const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {startServer,launchOptions,openNpc}=require('./browserHarness.cjs');

(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 let browser;
 try {
  browser=await chromium.launch(launchOptions);
  for(const [language,width,height] of [['ru',740,320],['en',844,390],['es',640,360]]){
   const context=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true});
   const page=await context.newPage(),errors=[];
   page.on('pageerror',err=>errors.push(err.message));
   await page.goto(process.env.AURALIS_URL||host.url);
   await page.locator('[data-menu-action=new]').tap();
   await page.locator('input').fill('ApothecaryQA');
   await page.locator('.menu-content>button.primary').tap();
   await page.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.world,undefined,{timeout:90000}).catch(async err=>{console.error(errors,await page.locator('body').innerText());throw err;});
   const stock=await page.evaluate(async lang=>{
    const s=Auralis.game.scene.getScene('world');
    const {NPCS}=await import('/js/npc/npcData.js'),{createCharacter}=await import('/js/characters/Character.js');
    const npc=NPCS.find(n=>n.id==='desert-apothecary'),smith=NPCS.find(n=>n.id==='desert-weaponsmith');
    Object.assign(s.hero,createCharacter({...s.hero,level:56,gold:100,potions:{hp:2,mp:3},inventory:[{id:'ironSword',rarity:'rare',quantity:1}]}));
    s.setLanguage(lang);
    s.world.load({region:npc.region,x:npc.x,y:npc.y});
    const {merchantReturnScroll}=await import('/js/systems/trading.js'),{itemName}=await import('/js/equipment/items.js');
    const scroll=merchantReturnScroll(npc);
    return {npc,smith,scroll,scrollName:itemName(scroll,lang)};
   },language);
   const panel=page.locator('.npc-panel');
   const labels=async()=>page.evaluate(()=>{
    const n=Auralis.game.scene.getScene('world').npcPanel;
    return {shop:n.text.shopTab,buy:n.text.buy,hp:n.text.hpPotion,mp:n.text.mpPotion,equipment:n.t.goods};
   });
   const hero=async()=>page.evaluate(()=>{
    const h=Auralis.game.scene.getScene('world').hero;
    return {gold:h.gold,potions:h.potions,inventory:h.inventory};
   });
   const rows=panel.locator('.npc-shop-row');
   await openNpc(page,stock.npc.id);
   assert.equal(await panel.locator('.npc-heading h2').innerText(),stock.npc.names[language]);
   const t=await labels();
   await panel.locator('.npc-tabs').getByRole('button',{name:t.shop,exact:true}).tap();
   const buys=panel.getByRole('button',{name:t.buy,exact:true});
   assert.equal(await buys.count(),2);
   assert.equal(await panel.getByRole('button',{name:new RegExp('^'+t.buy+':')}).count(),1);
   assert.equal(await panel.getByRole('heading',{name:t.equipment,exact:true}).count(),0);
   for(const [ix,title]of [t.hp,t.mp].entries()){
    const row=rows.nth(ix);
    assert.equal(await row.locator('.item-summary-name').innerText(),title);
    assert.match(await row.locator('.item-summary-price').innerText(),/\b10\b/);
    await row.getByRole('button',{name:t.buy,exact:true}).tap();
   }
   assert.equal(stock.scroll.id,'returnScroll-caravanOasis');
   assert.equal(stock.scrollName,{ru:'Свиток возврата в Караванный оазис',en:'Scroll of Return to Caravan oasis',es:'Pergamino de retorno a Oasis de caravanas'}[language]);
   const scrollRow=rows.filter({has:page.getByText(stock.scrollName,{exact:true})});
   assert.equal(await scrollRow.count(),1);
   assert.match(await scrollRow.locator('.item-summary-price').innerText(),/\b70\b/);
   await scrollRow.getByRole('button',{name:t.buy+': '+stock.scrollName,exact:true}).tap();
   const expected={gold:10,potions:{hp:3,mp:4},inventory:[{id:'ironSword',rarity:'rare',quantity:1},{id:'returnScroll-caravanOasis',rarity:'common',quantity:1}]};
   assert.deepEqual(await hero(),expected);
   await page.reload();
   await page.locator('[data-menu-action=continue]').tap();
   await page.locator('.slot-row').filter({hasText:'ApothecaryQA'}).locator('button.primary').tap();
   await page.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.world,undefined,{timeout:90000}).catch(async err=>{console.error(errors,await page.locator('body').innerText());throw err;});
   assert.deepEqual(await hero(),expected);
   await page.evaluate(()=>Auralis.game.scene.getScene('world').inventoryPanel.show());
   const inventory=page.locator('#inventory-panel');
   await inventory.getByRole('button',{name:stock.scrollName,exact:true}).tap();
   const detail=inventory.locator('.item-detail');
   assert.match(await detail.innerText(),/1 \/ 50/);
   assert.equal(await detail.getByRole('button',{name:{ru:'Использовать',en:'Use',es:'Usar'}[language],exact:true}).count(),1);
   await page.evaluate(([n,lang])=>{
    const s=Auralis.game.scene.getScene('world');
    s.setLanguage(lang);
    s.world.load({region:n.region,x:n.x,y:n.y});
   },[stock.smith,language]);
   await openNpc(page,stock.smith.id);
   await panel.locator('.npc-tabs').getByRole('button',{name:t.shop,exact:true}).tap();
   assert.ok(await panel.getByRole('button',{name:new RegExp('^'+t.buy+':')}).count()>0);
   assert.equal(await panel.getByRole('heading',{name:t.equipment,exact:true}).count(),1);
   assert.equal(await buys.count(),0);
   assert.deepEqual(errors,[]);
   console.log('PASS AUR-150 local scroll and potions, actual touch purchases, reload, and weaponsmith:',language);
   await context.close();
  }
 }finally{await browser?.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
