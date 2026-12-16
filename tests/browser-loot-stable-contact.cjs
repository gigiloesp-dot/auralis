// Real touchscreen input around a nearby drop disappearing while Take is held.
const {chromium,devices}=require('playwright');
const assert=require('node:assert/strict');
const {startServer,launchOptions,tapGroundDrop}=require('./browserHarness.cjs');
(async()=>{
 const host=await startServer();let browser;
 try{
  browser=await chromium.launch(launchOptions);
  for(const [language,viewport] of [['ru',{width:740,height:320}],['en',{width:640,height:360}],['es',{width:844,height:390}]]){
   const context=await browser.newContext({...devices['Pixel 7'],viewport,screen:viewport});
   await context.addInitScript(l=>localStorage.setItem('auralis_language',l),language);
   const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.goto(host.url);await p.locator('[data-menu-action=new]').tap();
   await p.locator('input').fill('LootTouchQA');await p.locator('.menu-content>button.primary').tap();
   await p.waitForFunction(()=>Auralis.game.scene.getScene('world')?.groundLoot?.panel);
   const ids=await p.evaluate(async()=>{
    const s=Auralis.game.scene.getScene('world'),{normalizeGroundLoot,createGroundDrops}=await import('/js/loot/groundLoot.js');
    s.world.load({region:'forest',x:1330,y:1240});s.hero.inventory=[];s.hero.worldState.groundLoot=normalizeGroundLoot(null);
    const spawn=(key,x,item,now)=>createGroundDrops(s.hero,{id:key,key:'forest:'+key,x,y:1240},[{id:item,rarity:'common',quantity:1}],now,{region:'forest'}).ids[0];
    const now=Date.now();const other=spawn('other',1360,'wolfFang',now),target=spawn('target',1420,'wolfPelt',now);
    s.groundLoot.clearVisuals();s.groundLoot.update(true);return {other,target};
   });
   assert.ok(ids.other&&ids.target);
   await tapGroundDrop(p,ids.target);
   const pick=p.locator('[data-loot-id="'+ids.target+'"] [data-loot-action=pickup]');
   await pick.scrollIntoViewIfNeeded();
   const xy=await pick.evaluate(b=>{const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};});
   assert.equal(await pick.evaluate((b,{x,y})=>document.elementFromPoint(x,y)===b,xy),true,'target visible and unobstructed before holding');
   await pick.evaluate(b=>{
    window.__lootHeld={node:b,events:[]};
    for(const name of ['pointerdown','pointerup','pointercancel','click'])
     document.addEventListener(name,e=>window.__lootHeld.events.push([name,e.target.closest?.('[data-loot-id]')?.dataset.lootId||null]),true);
   });
   const cdp=await context.newCDPSession(p);
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...xy,id:1}]});
   await p.waitForFunction(()=>window.__lootHeld.events.some(e=>e[0]==='pointerdown'));
   let during;
   try{
    during=await p.evaluate(id=>{
     const s=Auralis.game.scene.getScene('world');
     s.hero.worldState.groundLoot.drops[id].createdAt=Date.now()-60000;
     s.groundLoot.update(true);
     return {otherExpired:!s.hero.worldState.groundLoot.drops[id],heldStillInDOM:window.__lootHeld.node.isConnected,held:window.__lootHeld.events};
    },ids.other);
   }finally{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
   const state=await p.evaluate(id=>{
    const s=Auralis.game.scene.getScene('world');
    return {collected:s.hero.inventory.filter(i=>i.id==='wolfPelt').reduce((n,i)=>n+i.quantity,0),remaining:!!s.hero.worldState.groundLoot.drops[id]};
   },ids.target);
   assert.equal(during.otherExpired,true);
   assert.equal(during.heldStillInDOM,true,language+': keep the live pickup target connected while a separate drop expires');
   assert.deepEqual(state,{collected:1,remaining:false},language+': expiry of a separate drop cannot swallow a real tap');
   assert.deepEqual(errors,[]);
   console.log('PASS stable loot touch',language,viewport);
   await context.close();
  }
 }finally{await browser?.close();await host.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
