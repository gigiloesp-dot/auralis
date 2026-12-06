const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');
const matrix=[['forest','ru','VIP-магазин','Защита и удача для заточки.'],['north','en','VIP Shop','Protection and luck for refinement.'],['ancient','es','Tienda VIP','Protección y suerte para mejorar equipo.'],['desert','ru','VIP-магазин','Защита и удача для заточки.']];
(async()=>{
 const external=process.env.AURALIS_URL,server=external?null:await startServer();
 let browser;
 try{
  browser=await chromium.launch(launchOptions);
  const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:740,height:320},screen:{width:740,height:320}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(external||server.url);
  await p.locator('[data-menu-action=new]').tap();
  await p.locator('input').fill('VipShopQA');
  await p.locator('.menu-content>button.primary').tap();
  const ready=()=>Auralis.game.scene.getScene('world')?.world && document.querySelector('#world-loading')?.hidden;
  await p.waitForFunction(ready,null,{timeout:85000});
  const offers=[['weaponRefinementWard',1,80000],['weaponRefinementWard',10,600000],['armorRefinementWard',1,50000],['armorRefinementWard',10,300000],['refinementLuckyStone',1,300000],['refinementLuckyStone',10,2500000]];
  for(const [region,language,title,hint] of matrix){
   const state=await p.evaluate(async ({region,language})=>{
    const s=Auralis.game.scene.getScene('world'),{getRegionContent}=await import('/js/world/regionContent.js');
    const {npcLineClear}=await import('/js/world/settlementNpcPatrols.js');
    const content=getRegionContent(region),n=content.npcs.find(n=>n.id==='vip-merchant-'+region);
    s.setLanguage(language);s.hero.gold=3000000;s.hero.inventory=[];
    await s.withWorldLoading(region,()=>s.world.load({region,x:n.x+20,y:n.y}));
    return {expected:n.id,gold:s.hero.gold,inventory:JSON.stringify(s.hero.inventory),visiblePath:npcLineClear({x:s.hero.x,y:s.hero.y},n,p=>s.world.isWalkable(p.x,p.y))};
   },{region,language});
   assert.ok(state.visiblePath);
   await p.waitForFunction(ready,null,{timeout:85000});
   await p.waitForFunction(({id,title})=>{
    const s=Auralis.game.scene.getScene('world');
    return s.npcPanel.nearest()?.id===id&&!s.npcPanel.button.hidden
     &&s.children.list.some(root=>Array.isArray(root.list)&&root.list.some(x=>x.npcLabelId===id&&x.text===title&&x.visible));
   },{id:state.expected,title});
   await p.locator('.npc-interact').tap();
   assert.ok(await p.locator('[data-npc-service=craft]').isDisabled());
   await p.locator('[data-npc-service=shop]').tap();
   assert.equal(await p.locator('.npc-panel h2').textContent(),title);
   assert.equal(await p.locator('.npc-vip-hint').textContent(),hint);
   assert.equal(await p.locator('.npc-vip-card').count(),3);
   assert.equal(await p.locator('.npc-panel [data-vip-offer]').count(),6);
   for(const [id,quantity,price] of offers){
    const button=p.locator('[data-vip-offer="'+id+':'+quantity+'"]');
    assert.ok((await button.textContent()).includes(price.toLocaleString(language)));
    const bounds=await button.boundingBox();assert.ok(bounds.width>=70&&bounds.height>=44);
   }
   const [id,quantity,price]=region==='ancient'?offers[2]:region==='desert'?offers[5]:offers[1];
   const image=p.locator('[data-vip-item='+id+'] svg image'),path=await image.getAttribute('href');
   assert.match(path,/^assets\/icons\/vip\/.*\.svg$/);
   const asset=await p.request.get(new URL(path,p.url()).href);
   assert.ok(asset.ok());assert.match(await asset.text(),/<svg/);
   const buy=p.locator('[data-vip-offer="'+id+':'+quantity+'"]');
   await buy.tap();
   assert.equal(await p.locator('[data-npc-buy-quantity]').count(),0);
   assert.equal(await buy.evaluate(n=>n.classList.contains('npc-purchased')),true);
   await p.locator('.npc-panel [role=status]').waitFor({state:'visible'});
   await p.locator('[data-npc-close]').tap();
   assert.equal(await p.locator('.npc-panel').isVisible(),false);
   const after=await p.evaluate(async ()=>{
    const {Save}=await import('/js/systems/save.js');
    const s=Auralis.game.scene.getScene('world'),h=s.hero,saved=Save.load(s.saveSlot);
    return {gold:h.gold,inventory:h.inventory,storedGold:saved.gold,storedInventory:saved.inventory};
   });
   const inventory=[{id,rarity:'common',quantity}];
   assert.deepEqual(after,{gold:state.gold-price,inventory,storedGold:state.gold-price,storedInventory:inventory});
   await p.evaluate(()=>Auralis.game.scene.getScene('world').inventoryPanel.show());
   const inventoryArtwork=await p.locator('#inventory-panel .inventory-cell.occupied svg image').getAttribute('href');
   assert.equal(inventoryArtwork,path);
   await p.locator('#inventory-panel .inventory-heading button').tap();
   console.log('PASS '+region+' '+language+' six prices, real pack purchase, saved gold+inventory and shared icons');
  }
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();await server?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
