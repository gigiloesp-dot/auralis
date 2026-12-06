const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');
const matrix=[
 ['forest','ru',844,390,['Оружие','Доспехи','Легендарный']],
 ['north','en',740,320,['Weapons','Armor','Legendary']],
 ['ancient','es',640,276,['Armas','Armaduras','Legendario']],
 ['desert','ru',520,290,['Оружие','Доспехи','Легендарный']]
];
(async()=>{
 const external=process.env.AURALIS_URL,server=external?null:await startServer();
 const browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(external||server.url);
  await p.locator('[data-menu-action=new]').tap();
  await p.locator('input').fill('VipCraftQA');await p.locator('.menu-content>button.primary').tap();
  const ready=()=>Auralis.game.scene.getScene('world')?.world && document.querySelector('#world-loading')?.hidden;
  await p.waitForFunction(ready,null,{timeout:85000});
  const panel=p.locator('.npc-panel'),service=id=>panel.locator('[data-npc-service="'+id+'"]'),branch=key=>panel.locator('[data-craft-key="'+key+'"]');
  const list=panel.locator('[data-craft-recipe]');
  for(const [region,language,width,height,labels]of matrix){
   await p.setViewportSize({width,height});
   await p.evaluate(async ({region,language})=>{
    const s=Auralis.game.scene.getScene('world'),{getRegionContent}=await import('/js/world/regionContent.js');
    const n=getRegionContent(region).npcs.find(n=>n.id==='vip-merchant-'+region);
    s.setLanguage(language);s.hero.gold=1_000_000_000;s.hero.inventory=[];
    await s.withWorldLoading(region,()=>s.world.load({region,x:n.x+20,y:n.y}));
   },{region,language});
   await p.waitForFunction(ready,null,{timeout:85000});
   await p.waitForFunction(region=>Auralis.game.scene.getScene('world').npcPanel.nearest()?.id==='vip-merchant-'+region,region);
   await p.locator('.npc-interact').tap();
   assert.deepEqual(await panel.locator('[data-npc-service]').evaluateAll(nodes=>nodes.map(n=>[n.dataset.npcService,n.disabled])),[['shop',false],['quest',true],['craft',false]]);
   await service('shop').tap();
   assert.equal(await panel.locator('[data-vip-offer]').count(),6);
   await panel.locator('[data-npc-back]').tap();await service('craft').tap();
   assert.equal(await panel.locator('.npc-craft').getAttribute('data-craft-workshop'),'vip');
   assert.equal(await panel.locator('select').count(),0);
   assert.equal(await list.count(),0);
   assert.ok((await panel.locator('[data-craft-branch=weapon-0]').innerText()).includes(labels[0]));
   assert.ok((await branch('armor').innerText()).includes(labels[1]));
   await panel.locator('[data-craft-branch=weapon-0]').tap();await branch('paladin').tap();
   await branch('shield').tap();await branch('32').tap();
   assert.ok(await list.count()>0);
   assert.ok((await list.evaluateAll(ns=>ns.map(n=>n.dataset.craftRecipe))).every(id=>id.includes('shield')&&id.endsWith(':legendary')));
   await branch('armor').tap();await branch('paladin').tap();
   assert.equal(await branch('shield').count(),0);
   for(const slot of ['boots','chest','gloves','pants'])assert.equal(await branch(slot).count(),1);
   await panel.locator('[data-craft-branch=weapon-0]').press('Enter');
   assert.equal(await panel.locator('[data-craft-branch=weapon-0]').getAttribute('aria-expanded'),'true');
   await branch('archer').tap();
   const lv=region==='desert'?'56':'33';await branch(lv).tap();
   const geometry=await panel.evaluate(el=>{
    const shell=el.getBoundingClientRect(),rows=[...el.querySelectorAll('[data-craft-branch], [data-craft-recipe]')].map(e=>e.getBoundingClientRect());
    const left=el.querySelector('.npc-craft-catalog'),right=el.querySelector('.npc-craft-detail');
    return [shell.x>=0&&shell.y>=0&&shell.right<=innerWidth&&shell.bottom<=innerHeight,rows.every(r=>r.height>=42),right.clientHeight>62,left.getBoundingClientRect().right<=right.getBoundingClientRect().left,right.scrollWidth<=right.clientWidth+1];
   });assert.deepEqual(geometry,[true,true,true,true,true]);
   const item=list.first();await item.tap();const recipeId=await item.getAttribute('data-craft-recipe');
   assert.match(recipeId,/:legendary$/);
   assert.ok((await item.innerText()).includes(labels[2]));
   assert.match(await panel.locator(".npc-craft-fixed").innerText(),/100%/);
   const create=panel.locator('[data-craft-create]');
   assert.ok(await create.isDisabled(),'without materials there must be no craft');
   const seal=region==='desert'?'duneSeal':'frostSeal';
   const requirement=panel.locator('[data-craft-material="'+seal+'"]');
   assert.match(await requirement.innerText(),region==='desert'?/0\s*\/\s*6/:/0\s*\/\s*4/);
   await requirement.tap();assert.ok(await panel.locator('.npc-craft-source p').count()>0);
   const original=await p.evaluate(async ({recipeId,craft})=>{
    const s=Auralis.game.scene.getScene('world'),h=s.hero,{craftPreview}=await import('/js/systems/crafting.js');
    const {STACK_LIMIT}=await import('/js/equipment/stacking.js');
    const preview=craftPreview(h,s.npcPanel.npc,recipeId);
    if(craft){
     h.inventory=preview.ingredients.flatMap(i=>Array.from({length:Math.ceil(i.quantity/STACK_LIMIT)},(_,j)=>({id:i.id,quantity:Math.min(STACK_LIMIT,i.quantity-j*STACK_LIMIT)})));
     h.gold=preview.gold;
     s.npcPanel.render();
    }
    return {gold:h.gold,recipe:preview.recipe,inventory:structuredClone(h.inventory),equipment:structuredClone(h.equipment)};
   },{recipeId,craft:region==='desert'});
   assert.equal(original.recipe.item.rarity,'legendary');assert.equal(original.recipe.ingredients.length,3);assert.equal(original.recipe.gold,region==='desert'?254500:89700);
   if(region==='desert'){
    assert.ok(await create.isEnabled());await create.tap();
    await p.locator('[data-npc-trade-cancel]').tap();assert.ok(await create.isEnabled());
    await create.tap();await p.locator('[data-npc-trade-confirm]').tap();
    const actual=await p.evaluate(id=>{
     const s=Auralis.game.scene.getScene('world'),h=s.hero,save=Auralis.Save.load();
     return {gold:h.gold,item:h.inventory.find(i=>i.id===id),stored:save.inventory.find(i=>i.id===id),equipment:h.equipment};
    },original.recipe.item.id);
    assert.equal(actual.gold,0);assert.equal(actual.item.rarity,'legendary');assert.ok(actual.item.affix);
    assert.deepEqual(actual.item,actual.stored);assert.deepEqual(actual.equipment,original.equipment);
   }
   await panel.locator('[data-npc-close]').tap();
   console.log('PASS '+region+' '+language+' '+width+'×'+height+': VIP craft tree, legendary recipes, shields, armor, sources'+(region==='desert'?', saved craft':''));
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close();await server?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
