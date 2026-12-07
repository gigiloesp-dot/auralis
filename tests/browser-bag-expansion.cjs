const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');
const {openPausePanel}=require('./panelNavigation.cjs');
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 const browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  for(const [language,width,height,create,start] of [
   ['ru',844,390,'Создать персонажа','Начать приключение'],
   ['en',640,320,'Create character','Begin adventure'],
   ['es',520,290,'Crear personaje','Comenzar aventura']
  ]){
   const page=await browser.newPage({...devices['Pixel 7'],viewport:{width,height},screen:{width,height}});
   const errors=[];page.on('pageerror',err=>errors.push(err.message));
   await page.addInitScript(lang=>localStorage.setItem('auralis_language',lang),language);
   const url=process.env.AURALIS_URL||host.url;
   await page.goto(url);
   await page.locator('[data-menu-action=continue]').tap();
   await page.getByRole('button',{name:create,exact:true}).first().tap();
   await page.locator('.class-card:has(.hero-archer)').tap();
   await page.locator('input').fill('BagExpansionQA');
   await page.getByRole('button',{name:start,exact:true}).tap();
   await page.waitForFunction(()=>!!window.Auralis?.game.scene.getScene('world').inventoryPanel);
   await page.evaluate(()=>{
    const s=Auralis.game.scene.getScene('world');
    s.hero.gold=9_500_000;s.hero.inventory=Array.from({length:60},()=>({id:'leatherVest'}));s.save();
   });
   await openPausePanel(page,'inventory');
   const bag=page.locator('#inventory-panel');
   const assertLeafFits=async()=>{
    const bounds=await bag.evaluate(panel=>{
     const leaf=panel.querySelector('.inventory-page'),grid=panel.querySelector('.bag-row-grid'),strip=panel.querySelector('.inventory-potions');
     const gift=panel.querySelector('[data-starter-gift]'),hp=panel.querySelector('[data-resource=hp]'),mp=panel.querySelector('[data-resource=mp]');
     return {scroll:leaf.scrollHeight-leaf.clientHeight,bottom:grid.getBoundingClientRect().bottom,limit:leaf.getBoundingClientRect().bottom,
      cellWidth:grid.querySelector('.inventory-cell')?.getBoundingClientRect().width??null,
      singleStrip:panel.querySelectorAll('.inventory-potions').length===1&&gift?.parentElement===strip&&hp?.parentElement===strip&&mp?.parentElement===strip};
    });
    assert.ok(bounds.singleStrip,'The gift and both potions share one row');
    assert.ok(bounds.scroll<=1&&bounds.bottom<=bounds.limit+1,JSON.stringify({language,width,height,...bounds}));
    if(bounds.cellWidth!==null)assert.ok(bounds.cellWidth>=({844:67,640:54,520:43})[width],JSON.stringify(bounds));
   };
   await assertLeafFits();
   const next=bag.locator('[data-bag-turn=next]'),prev=bag.locator('[data-bag-turn=previous]');
   assert.equal(await prev.isDisabled(),true);
   const checkSlots=async start=>assert.deepEqual(await bag.locator('[data-bag-slot]').evaluateAll(nodes=>nodes.map(n=>Number(n.dataset.bagSlot))),Array.from({length:20},(_,i)=>start+i));
   await checkSlots(0);assert.match(await bag.locator('.bag-page-label').innerText(),/1 \/ 13/);
   // Ten slot buttons fit in a row without horizontal scrolling on all tested devices.
   const rects=await bag.locator('[data-bag-slot]').evaluateAll(nodes=>nodes.slice(0,11).map(n=>n.getBoundingClientRect().toJSON()));
   assert.equal(rects[0].y,rects[9].y);assert.ok(rects[10].y>rects[0].y&&rects[9].right<width);
   for(const start of [20,40]){await next.tap();await assertLeafFits();await checkSlots(start);}
   await next.tap();await assertLeafFits();assert.equal(await bag.locator('[data-bag-row="2"]').isDisabled(),true);
   await bag.locator('[data-bag-row="1"]').tap();
   const modal=bag.locator('.bag-buy-dialog');
   assert.match(await modal.innerText(),/10[,.\s]?000/);
   await modal.locator('[data-bag-cancel]').tap();
   assert.match(await bag.locator('.inventory-heading strong').innerText(),/60 \/ 60/);
   if(language==='ru'){
    await page.evaluate(()=>{Auralis.game.scene.getScene('world').hero.gold=0;});
    await bag.locator('[data-bag-row="1"]').tap();await modal.locator('[data-bag-confirm]').tap();
    assert.match(await modal.locator('[role=alert]').innerText(),/Не хватает/);
    await modal.locator('[data-bag-cancel]').tap();
    await page.evaluate(()=>{Auralis.game.scene.getScene('world').hero.gold=9_510_000;});
   }
   for(let row=1;row<=(language==='ru'?20:2);row++){
    if(row>1&&(row-1)%2===0)await next.tap();
    await bag.locator('[data-bag-row="'+row+'"]').tap();
    await modal.locator('[data-bag-confirm="'+row+'"]').tap();
    assert.equal(await modal.count(),0);
    assert.equal(await bag.locator('[data-bag-slot="'+(59+row*10)+'"]').count(),1);
   }
   const end=language==='ru'?260:80;
   assert.match(await bag.locator('.inventory-heading strong').innerText(),new RegExp('60 / '+end));
   if(language==='ru')assert.equal(await next.isDisabled(),true);
   await page.evaluate(async({end})=>{
    const s=Auralis.game.scene.getScene('world'),{addItem}=await import('/js/equipment/items.js');
    while(s.hero.inventory.length<end-1)if(!addItem(s.hero,{id:'leatherVest'}))throw Error('bag refused unlocked slot');
    if(!addItem(s.hero,{id:'wolfFang'}))throw Error('bag refused final slot');
    if(addItem(s.hero,{id:'leatherVest'}))throw Error('bag exceeded capacity');
    if(!s.save())throw Error('fixture save failed');
   },{end});
   await page.reload();await page.locator('[data-menu-action=continue]').tap();
   await page.locator('.slot-row').filter({hasText:'BagExpansionQA'}).locator('button.primary').tap();
   await page.waitForFunction(()=>window.Auralis?.game.scene.getScene('world').hero?.inventory.length>=80);
   await openPausePanel(page,'inventory');
   assert.match(await bag.locator('.inventory-heading strong').innerText(),new RegExp(end+' / '+end));
   for(let i=0;i<(language==='ru'?12:3);i++){await next.tap();await assertLeafFits();}
   await bag.locator('[data-bag-slot="'+(end-1)+'"]').tap();
   assert.ok(await bag.locator('.item-detail h3').isVisible());
   await prev.tap();
   assert.equal(await bag.locator('.item-detail').count(),0);
   assert.deepEqual(errors,[]);
   console.log('PASS '+language+' '+width+'×'+height+': tap, pagination, save and exact gear slot '+end);
   await page.close();
  }
 }finally{await browser.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
