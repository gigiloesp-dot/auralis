const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');

const text={
 ru:{supply:'Расходники',armor:'Магазин доспехов',weapon:'Магазин оружия',travel:'Телепорт',goods:'Товары',sell:'Продать',buy:'Купить'},
 en:{supply:'Consumables',armor:'Armor Shop',weapon:'Weapon Shop',travel:'Teleport',goods:'Goods',sell:'Sell',buy:'Buy'},
 es:{supply:'Consumibles',armor:'Tienda de armaduras',weapon:'Tienda de armas',travel:'Teletransporte',goods:'Productos',sell:'Vender',buy:'Comprar'},
};

(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 let browser;
 try{
  browser=await chromium.launch(launchOptions);
  for(const [language,width,height]of [['ru',740,320],['en',844,390],['es',640,360]]){
   const context=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true});
   const page=await context.newPage(),errors=[];
   page.on('pageerror',err=>errors.push(err.message));
   await page.goto(process.env.AURALIS_URL||host.url);
   await page.locator('[data-menu-action=new]').tap();
   await page.locator('input').fill('OakwatchQA');
   await page.locator('.menu-content>button.primary').tap();
   await page.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.world,undefined,{timeout:90000});
   await page.evaluate(async lang=>{
    const s=Auralis.game.scene.getScene('world'),{createCharacter}=await import('/js/characters/Character.js');
    Object.assign(s.hero,createCharacter({...s.hero,classId:'archer',level:25,gold:10000,potions:{hp:2,mp:3},inventory:[{id:'wolfFang',rarity:'common',quantity:2}]}));
    s.setLanguage(lang);
   },language);
   const p=page.locator('.npc-panel'),rows=p.locator('.npc-shop-row'),heading=p.locator('.npc-heading h2'),t=text[language];
   const open=async(id,label)=>{
    await page.evaluate(async id=>{
     const {NPCS}=await import('/js/npc/npcData.js'),n=NPCS.find(n=>n.id===id),s=Auralis.game.scene.getScene('world');
     s.world.load({region:n.region,x:n.x,y:n.y});
     const live=s.world.npcResidents().find(n=>n.id===id);
     s.hero.x=live.x;s.hero.y=live.y;s.world.update();
    },id);
    assert.equal(await p.isVisible(),false);
    await page.locator('.npc-interact').tap();
    assert.equal(await page.evaluate(()=>Auralis.game.scene.getScene('world').npcPanel.npc?.id),id);
    assert.equal(await heading.innerText(),label);
   };
   const tabs=async()=>assert.deepEqual(await p.locator('.npc-tabs button').allInnerTexts(),[t.goods,t.sell]);
   const hero=()=>page.evaluate(()=>{
    const h=Auralis.game.scene.getScene('world').hero;
    return {gold:h.gold,potions:h.potions,inventory:h.inventory};
   });
   const close=()=>p.locator('.npc-heading button').tap();
   await open('ronan',t.supply);await tabs();
   assert.equal(await rows.count(),5);
   assert.equal(await p.locator('[data-refinement-scroll]').count(),2);
   assert.equal(await p.getByRole('button',{name:t.buy,exact:true}).count(),2);
   assert.equal(await p.locator('[data-return-scroll=returnScroll-oakwatch]').count(),1);
   await p.getByRole('button',{name:t.buy,exact:true}).first().tap();
   await page.locator('[data-npc-trade-confirm]').tap();
   await p.locator('[data-return-scroll=returnScroll-oakwatch] button').tap();
   await page.locator('[data-npc-trade-confirm]').tap();
   assert.deepEqual(await hero(),{gold:9920,potions:{hp:3,mp:3},inventory:[{id:'wolfFang',rarity:'common',quantity:2},{id:'returnScroll-oakwatch',rarity:'common',quantity:1}]});
   assert.ok(await p.locator('[data-refinement-scroll=weaponRefinementScroll] button').isDisabled());
   await p.locator('[data-refinement-scroll=armorRefinementScroll] button').tap();
   await page.locator('[data-npc-trade-confirm]').tap();
   const afterRefinementScroll=await hero();
   assert.equal(afterRefinementScroll.gold,3920);
   assert.deepEqual(afterRefinementScroll.inventory.at(-1),{id:'armorRefinementScroll',rarity:'common',quantity:1});
   await p.locator('[data-npc-tab=sell]').tap();
   assert.equal(await rows.count(),2);
   assert.equal(await p.getByRole('button',{name:t.buy,exact:true}).count(),0);
   await close();

   await open('forest-armorsmith',t.armor);await tabs();
   assert.ok(await rows.count()>3);
   assert.equal(await p.locator('[data-return-scroll]').count(),0);
   assert.equal(await p.getByRole('button',{name:t.buy,exact:true}).count(),0);
   assert.equal(await p.locator('.npc-shop-row svg[data-item-kind=weapon]').count(),0);
   await close();

   await page.evaluate(()=>{Auralis.game.scene.getScene('world').hero.gold=100000;});
   await open('oakwatch-weaponsmith',t.weapon);await tabs();
   assert.equal(await rows.count(),3);
   assert.equal(await p.locator('[data-return-scroll]').count(),0);
   assert.equal(await p.getByRole('button',{name:t.buy,exact:true}).count(),0);
   const offers=await page.evaluate(async()=>{
    const s=Auralis.game.scene.getScene('world'),{merchantStock}=await import('/js/systems/trading.js'),{itemDefinition}=await import('/js/equipment/items.js');
    return merchantStock(s.hero,s.npcPanel.npc).map(i=>({rarity:i.rarity,slot:itemDefinition(i).slot}));
   });
   assert.ok(offers.every(o=>o.slot==='weapon'));
   assert.deepEqual(offers.map(o=>o.rarity),['common','uncommon','epic']); // Lv25 stock precedes Lv30 legendary gear.
   const buyWeapon=rows.first().locator('button');
   await buyWeapon.tap();
   assert.equal(await page.locator('[data-npc-buy-quantity]').count(),0);
   assert.equal(await buyWeapon.evaluate(n=>n.classList.contains('npc-purchased')),true);
   assert.equal(await page.locator('.npc-trade-feedback').innerText(),{ru:'Куплено',en:'Purchased',es:'Comprado'}[language]);
   await close();

   await open('forest-oakwatch-teleporter',t.travel);
   assert.deepEqual(await p.locator('.npc-tabs button').evaluateAll(nodes=>nodes.map(n=>n.dataset.npcTab)),['travel']);
   assert.equal(await rows.count(),0);
   assert.deepEqual(errors,[]);
   console.log('PASS actual touch: Oakwatch consumables, armor, weapons, and teleport; potion, return scroll and refinement scroll transactions; zero JS errors:',language,width,height);
   await context.close();
  }
 }finally{await browser?.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
