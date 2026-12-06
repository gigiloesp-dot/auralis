const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');
const matrix=[['forest','ru','VIP-магазин','VIP-товаров пока нет.'],['north','en','VIP Shop','No VIP items are available yet.'],['ancient','es','Tienda VIP','Todavía no hay artículos VIP.'],['desert','ru','VIP-магазин','VIP-товаров пока нет.']];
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
  for(const [region,language,title,empty] of matrix){
   const state=await p.evaluate(async ({region,language})=>{
    const s=Auralis.game.scene.getScene('world'),{getRegionContent}=await import('/js/world/regionContent.js');
    const {npcLineClear}=await import('/js/world/settlementNpcPatrols.js');
    const content=getRegionContent(region),n=content.npcs.find(n=>n.id==='vip-merchant-'+region);
    s.setLanguage(language);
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
   assert.equal(await p.locator('.npc-panel h2').textContent(),title);
   assert.equal(await p.locator('.npc-vip-empty').textContent(),empty);
   assert.equal(await p.locator('.npc-panel button').count(),1,'close is the only action while VIP inventory is empty');
   await p.locator('.npc-heading button').tap();
   assert.equal(await p.locator('.npc-panel').isVisible(),false);
   const after=await p.evaluate(()=>{const h=Auralis.game.scene.getScene('world').hero;return {gold:h.gold,inventory:JSON.stringify(h.inventory)};});
   assert.deepEqual(after,{gold:state.gold,inventory:state.inventory});
   console.log('PASS '+region+' '+language+' visibility, touch, empty VIP stock, no transactions');
  }
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();await server?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
