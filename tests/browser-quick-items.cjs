const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer,openNpc}=require('./browserHarness.cjs');
const {openPausePanel,resumeGame}=require('./panelNavigation.cjs');

(async()=>{
 const external=process.env.AURALIS_URL,host=external?null:await startServer();
 const browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  for(const [language,width,height]of [['ru',844,390],['en',640,320],['es',520,290]]){
   const context=await browser.newContext({...devices['Pixel 7'],viewport:{width,height},screen:{width,height}});
   const p=await context.newPage(),errors=[];p.on('pageerror',err=>errors.push(err.message));
   const url=external||host.url;
   await p.goto(url);await p.locator('[data-menu-action=new]').tap();
   await p.locator('input').fill('QuickItemsQA');await p.locator('.menu-content>button.primary').tap();
   await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.npcPanel,undefined,{timeout:55000});
   const read=()=>p.evaluate(()=>{
    const s=Auralis.game.scene.getScene('world'),h=s.hero;
    return {gold:h.gold,slots:h.quickItemSlots,hp:h.hp,potions:h.potions,inventory:h.inventory,wind:h.windPotionUntil,ready:s.battleHud.potionState.readyAt};
   });
   const slot=n=>p.locator('[data-quick-item-slot="'+n+'"]');
   const bag=p.locator('#inventory-panel');
   const detail=bag.locator('.item-detail');
   const assign=n=>detail.locator('[data-quick-assign="'+n+'"]');
   const returnId=await p.evaluate(async language=>{
    const s=Auralis.game.scene.getScene('world'),n=s.world.npcResidents().find(n=>n.id==='mira');
    const {merchantReturnScroll}=await import('/js/systems/trading.js');
    s.setLanguage(language);Object.assign(s.hero,{x:n.x,y:n.y,gold:1000,inventory:[]});
    const projected=s.project(n.x,n.y);s.cameras.main.centerOn(projected.x,projected.y);s.world.update();
    return merchantReturnScroll(n).id;
   },language);
   const layout=await p.evaluate(()=>{
    const nodes=[...document.querySelectorAll('#potions button')],rects=nodes.map(n=>n.getBoundingClientRect());
    const other=[...document.querySelectorAll('#joy,#attack,#skills .skill')].map(n=>n.getBoundingClientRect());
    const excluded=rects.every(r=>other.every(q=>r.right<=q.left||r.left>=q.right||r.bottom<=q.top||r.top>=q.bottom));
    return {valid:rects.every((r,i)=>r.width>=44&&r.height>=44&&r.x>=0&&r.right<=innerWidth&&r.y>=0&&r.bottom<=innerHeight&&(!i||r.x>=rects[i-1].right)),
     excluded,rects:rects.map(r=>[r.x,r.y,r.width,r.height]),other:other.map(r=>[r.x,r.y,r.width,r.height]),classes:nodes.map(n=>n.className)};
   });
   assert.equal(layout.valid,true,JSON.stringify(layout));assert.equal(layout.excluded,true,JSON.stringify(layout));
   assert.deepEqual(layout.classes,['potion quick-item-slot','potion quick-item-slot','potion hp','potion mp']);
   await openNpc(p,'mira');await p.locator('[data-npc-service=shop]').tap();
   const purchase=async(id,count)=>{
    await p.locator('[data-npc-consumable-buy="'+id+'"]').tap();
    await p.locator('[data-npc-buy-quantity]').fill(String(count));await p.locator('[data-npc-trade-confirm]').tap();
   };
   const windIcon=p.locator('[data-wind-potion] .item-art image');
   assert.equal(await windIcon.getAttribute('href'),'assets/icons/potions/wind.png');
   assert.ok((await p.request.get(new URL(await windIcon.getAttribute('href'),url).href)).ok());
   assert.match(await p.locator('[data-wind-potion]').innerText(),/40%.*60/);
   await purchase('windPotion',2);await purchase(returnId,1);
   await p.locator('[data-npc-close]').tap();

   await openPausePanel(p,'inventory');
   assert.equal(await bag.locator('.inventory-potions').count(),1);
   assert.equal(await bag.locator('.inventory-potions').locator('[data-starter-gift],[data-resource]').count(),3);
   await bag.locator('.inventory-cell.occupied').first().tap();
   assert.ok(await detail.locator('[data-quick-use=windPotion]').isVisible());
   await assign(1).tap();assert.equal(await assign(1).getAttribute('aria-pressed'),'true');
   await detail.locator('.item-actions button').last().tap();
   await bag.locator('.inventory-cell.occupied').nth(1).tap();
   await assign(2).tap();assert.equal(await assign(2).getAttribute('aria-pressed'),'true');
   await detail.locator('.item-actions button').last().tap();

   await bag.locator('[data-resource=hp]').tap();await assign(2).tap();
   assert.deepEqual((await read()).slots,['windPotion','potion:hp']);
   await assign(2).tap();assert.deepEqual((await read()).slots,['windPotion',null]);
   const oldHp=await p.evaluate(()=>{
    const h=Auralis.game.scene.getScene('world').hero;h.hp=Math.floor(h.maxHp/4);return h.hp;
   });
   await detail.locator('[data-quick-use="potion:hp"]').tap();
   assert.ok((await read()).hp>oldHp);
   const potion=(await read()).potions.hp;
   assert.equal(potion,2);
   await bag.locator('.inventory-cell.occupied').nth(1).tap();
   await assign(2).tap();
   await detail.locator('.item-actions button').last().tap();
   await bag.locator('.inventory-heading button').tap();await resumeGame(p);
   await slot(1).tap();await p.waitForFunction(()=>Auralis.game.scene.getScene('world').hero.windPotionUntil>Date.now());
   assert.equal((await read()).inventory.find(i=>i.id==='windPotion').quantity,1);
   assert.match(await slot(1).locator('.potion-cooldown').innerText(),/^([3-6][0-9])$/);
   await p.reload();await p.locator('[data-menu-action=continue]').tap();
   await p.locator('.slot-row').filter({hasText:'QuickItemsQA'}).locator('button.primary').tap();
   await p.waitForFunction(()=>Auralis.game.scene.getScene('world').hero?.windPotionUntil>Date.now());
   assert.deepEqual((await read()).slots,['windPotion',returnId]);
   await slot(2).tap();
   await p.waitForFunction(id=>!Auralis.game.scene.getScene('world').hero?.inventory.some(item=>item.id===id),returnId);
   assert.equal(await slot(2).locator('.potion-count').innerText(),'0');
   assert.deepEqual(errors,[]);
   console.log('PASS '+language+' '+width+'×'+height+': wind purchase, all slot assignments, bag use, buff, reload and return');
   await context.close();
  }
 }finally{await browser.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
