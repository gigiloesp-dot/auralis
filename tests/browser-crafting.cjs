const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions,openNpc}=require('./browserHarness.cjs');

(async()=>{
 const external=process.env.AURALIS_URL,host=external?null:await startServer();
 const browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  for(const [lang,width,height,labels] of [
   ['ru',844,390,['Магазин','Задания','Крафт','Где добыть']],
   ['en',740,320,['Shop','Quests','Craft','Where to find']],
   ['es',640,276,['Tienda','Misiones','Fabricar','Dónde encontrarlo']],
  ]){
   const context=await browser.newContext({...devices['Pixel 7'],viewport:{width,height},screen:{width,height}});
   const p=await context.newPage(),errors=[];
   p.on('pageerror',err=>errors.push(err.message));
   await p.goto(external||host.url);
   await p.locator('[data-menu-action=new]').tap();
   await p.locator('input').fill('CraftQA');
   await p.locator('.menu-content>button.primary').tap();
   await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.world,undefined,{timeout:55000});
   const vendor=async kind=>p.evaluate(async([kind,lang])=>{
    const s=Auralis.game.scene.getScene('world');
    const {npcShopCategory}=await import('/js/npc/shopCategories.js');
    const {isVipMerchant}=await import('/js/npc/settlementVipMerchants.js');
    const npc=s.world.npcResidents().find(n=>kind==='vip'?isVipMerchant(n):npcShopCategory(n)===kind);
    if(!npc)throw new Error('No '+kind+' shop in test region');
    s.npcPanel.close();
    s.setLanguage(lang);Object.assign(s.hero,{x:npc.x,y:npc.y});
    const point=s.project(npc.x,npc.y);s.cameras.main.centerOn(point.x,point.y);s.world.update();
    return npc.id;
   },[kind,lang]);
   const panel=p.locator('.npc-panel');
   const open=async kind=>openNpc(p,await vendor(kind));
   const service=id=>panel.locator('[data-npc-service="'+id+'"]');
   await open('weapon');
   assert.deepEqual(await panel.locator('[data-npc-service]').allInnerTexts(),labels.slice(0,3));
   const chooser=await panel.boundingBox();
   assert.ok(chooser.width<=320&&chooser.y>=0&&chooser.y+chooser.height<=height);
   await service('shop').tap();
   assert.ok(await panel.locator('[data-npc-tab=shop]').isVisible());
   await panel.locator('[data-npc-back]').tap();
   await service('craft').tap();
   const branch=key=>panel.locator('[data-craft-key="'+key+'"]');
   assert.equal(await panel.locator('select').count(),0);
   assert.equal(await panel.locator('[data-craft-recipe]').count(),0);
   await branch('archer').tap();
   await branch('1').tap();
   const candidate=panel.locator('[data-craft-rarity=common]').first();
   await candidate.tap();
   const selected=await candidate.getAttribute('data-craft-recipe');
   const source=panel.locator('[data-craft-material]').first();await source.tap();
   assert.ok((await panel.locator('.npc-craft-source').innerText()).includes(labels[3]));
   assert.ok(await panel.locator('.npc-craft-source small').count()>0);
   assert.ok(await panel.locator('.npc-craft-source p').count()>0);
   const preview=await p.evaluate(async id=>{
    const s=Auralis.game.scene.getScene('world'),{craftPreview}=await import('/js/systems/crafting.js');
    const {STACK_LIMIT}=await import('/js/equipment/stacking.js');
    const preview=craftPreview(s.hero,s.npcPanel.npc,id);
    s.hero.inventory=preview.recipe.ingredients.flatMap(i=>Array.from({length:Math.ceil(i.quantity/STACK_LIMIT)},(_,j)=>({id:i.id,quantity:Math.min(STACK_LIMIT,i.quantity-j*STACK_LIMIT)})));
    s.hero.gold=preview.gold;
    s.npcPanel.render();
    return {item:preview.recipe.item,oldEquipment:structuredClone(s.hero.equipment)};
   },selected);
   const create=panel.locator('[data-craft-create]');
   assert.ok(await create.isEnabled());
   await create.tap();
   const confirm=p.locator('[data-npc-trade-confirm]');
   await p.locator('[data-npc-trade-cancel]').tap();
   await create.tap();
   await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world');s.__saveCraftQA=s.save;s.save=()=>false;});
   await confirm.tap();
   assert.ok(await p.locator('.npc-trade-error').innerText());
   assert.equal(await p.evaluate(()=>Auralis.game.scene.getScene('world').hero.inventory.some(item=>item.id.startsWith('weapon_archer_'))),false);
   await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world');s.save=s.__saveCraftQA;});
   await confirm.tap();
   assert.ok((await panel.locator('.npc-craft-feedback').innerText()).length>4);
   const actual=await p.evaluate(()=>{
    const {hero:h}=Auralis.game.scene.getScene('world');
    const item=h.inventory.find(i=>i.id.startsWith('weapon_archer_'));
    return {gold:h.gold,item,equipment:structuredClone(h.equipment),saved:Auralis.Save.load().inventory.some(i=>i.id===item?.id)};
   });
   assert.equal(actual.gold,0);assert.equal(actual.item.id,preview.item.id);assert.equal(actual.item.rarity,preview.item.rarity);
   assert.deepEqual(actual.equipment,preview.oldEquipment);assert.equal(actual.saved,true);
   const geom=await panel.evaluate(el=>{
    const r=el.getBoundingClientRect(),scroll=[...el.querySelectorAll('.npc-craft-catalog,.npc-craft-detail')];
    return {inside:r.x>=0&&r.right<=innerWidth&&r.y>=0&&r.bottom<=innerHeight,fit:scroll.every(p=>p.scrollWidth<=p.clientWidth+1&&p.clientHeight>=55)};
   });
   assert.deepEqual(geom,{inside:true,fit:true});
   await open('armor');await service('craft').tap();assert.equal(await panel.locator('[data-craft-workshop]').getAttribute('data-craft-workshop'),'armor');
   await branch('paladin').tap();assert.equal(await branch('shield').count(),0);assert.ok(await branch('chest').count());
   await open('consumables');await service('craft').tap();
   assert.deepEqual(await panel.locator('[data-craft-key]').evaluateAll(nodes=>nodes.map(el=>el.dataset.craftKey)),['amulet','ring','scroll','galaKey']);
   for(const kind of ['amulet','ring']){
    await branch(kind).tap();
    assert.equal(await branch('56').count(),1);await branch('56').scrollIntoViewIfNeeded();await branch('56').tap();
    assert.equal(await panel.locator('[data-craft-recipe^="'+kind+'_"]').count(),1);
   }
   await branch('scroll').tap();await branch('1').tap();
   assert.equal(await panel.locator('[data-craft-recipe]').count(),2);
   await open('vip');assert.ok(await service('craft').isEnabled());await service('shop').tap();assert.ok(await panel.locator('[data-vip-item]').count());
   assert.deepEqual(errors,[]);await context.close();
   console.log('PASS '+lang+' '+width+'×'+height+': chooser, recipes, sources, cross-class craft, rollback, durable success, shops and VIP');
  }
 }finally{await browser.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
