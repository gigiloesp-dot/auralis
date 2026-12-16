const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {startServer,launchOptions,root,tapGroundDrop}=require('./browserHarness.cjs');
const path=require('node:path');
const {assertTouchTarget}=require('./touchGeometry.cjs');

// Prepare a level-appropriate position and one lethal hit/RNG in the fixture.
// The dungeon handler, boss equipment-roll, marker, and tap/pickup are real.
(async()=>{
 const external=process.env.AURALIS_DUNGEON_LOOT_URL,host=external?{url:external,close:async()=>{}}:await startServer();
 let browser;
 try{
  browser=await chromium.launch(launchOptions);
  for(const [language,width,height]of [['ru',740,320],['en',640,276],['es',844,390],['es',568,246]]){
   const context=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true});
   const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
   await context.addInitScript(l=>localStorage.setItem('auralis_language',l),language);
   await page.clock.setFixedTime(new Date());
   await page.goto(host.url);
   await page.locator('[data-menu-action=new]').tap();
   await page.locator('input').fill('BossLootQA');
   await page.locator('.menu-content>button.primary').tap();
   await page.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.groundLoot?.panel);
   const fixture=await page.evaluate(async()=>{
    const s=Auralis.game.scene.getScene('world'),{dungeonDefinition}=await import('/js/dungeons/dungeonData.js');
    const {createGroundDrops}=await import('/js/loot/groundLoot.js'),{groundDropName,groundDropDefinition}=await import('/js/loot/groundConsumables.js');
    const d=dungeonDefinition('dungeon1');s.hero.level=d.level;s.world.load({region:d.region,x:d.x,y:d.y});
    if(!s.enterDungeon(d.id,'easy').ok)throw Error('Could not enter the real dungeon.');
    const boss=s.world.content.bosses[0],x=boss.x-120,y=boss.y;
    if(!s.world.isWalkable(x,y,12))throw Error('Unsafe room start');
    // Keep an unrelated closer marker to reproduce the lost selection.
    s.hero.x=x;s.hero.y=y;s.body.setPosition(...Object.values(s.project(x,y)));
    s.cameras.main.centerOn(s.body.x,s.body.y);s.monsters.update(s.playNow,0);
    const enemy=s.monsters.monsters.find(m=>m.id===boss.id&&m.alive);if(!enemy)throw Error('Real boss did not stream.');
    const previous=Math.random;Math.random=()=>.15;
    try{s.monsters.hit(enemy,enemy.hp,s.playNow);}finally{Math.random=previous;}
    const reward=s.hero.dungeonProgress[d.id+':easy'];
    if(!reward?.completed||!reward?.rewarded)throw Error('Actual dungeon death/reward handler not run.');
    const drop=s.groundLoot.nearbyDrops().find(value=>groundDropDefinition(value.item)?.slot==='weapon');
    if(!drop)throw Error('Boss did not roll a nearby weapon.');
    const extra=createGroundDrops(s.hero,{id:'nearer-qafixture',key:'nearer-qafixture',x:x+2,y:y+4},[{id:'wolfFang',rarity:'common',quantity:1}],Date.now());
    if(!extra.ok)throw Error('Could not place closer item: '+extra.reason);
    s.groundLoot.update(true);
    return {selected:drop.id,nearer:extra.ids[0],nearby:s.groundLoot.nearbyDrops().map(value=>value.id),item:drop.item,name:groundDropName(drop.item,s.language),classes:groundDropDefinition(drop.item).allowedClasses,level:groundDropDefinition(drop.item).level};
   });
   assert.equal(fixture.nearby[0],fixture.nearer,'fixture begins with a different item nearest');
   assert.notEqual(fixture.selected,fixture.nearer);
   const read=()=>page.evaluate(()=>{const s=Auralis.game.scene.getScene('world');return {items:s.hero.inventory,drops:s.groundLoot.nearbyDrops().map(d=>d.id),room:s.hero.region};});
   assert.deepEqual((await read()).items,[]);
   await tapGroundDrop(page,fixture.selected);
   const panel=page.locator('.loot-panel'),first=panel.locator('.loot-row').first();
   await panel.waitFor({state:'visible'});
   assert.equal(await first.getAttribute('data-loot-id'),fixture.selected,'the tapped, farther boss weapon is first before scrolling');
   assert.equal(await first.getAttribute('aria-current'),'true');
   assert.equal(await first.locator('.loot-copy strong').textContent(),fixture.name);
   assert.equal(await first.locator('svg[data-item-kind]').count(),1);
   assert.ok(fixture.classes.length);
   const texts={ru:{classes:'Класс:',rarity:'Мощный'},en:{classes:'Class:',rarity:'Mighty'},es:{classes:'Clase:',rarity:'Poderoso'}}[language];
   assert.ok((await first.innerText()).includes(texts.classes));
   assert.ok((await first.innerText()).includes(texts.rarity));
   assert.match(await first.innerText(),/×1/);
   const geo=await first.evaluate(row=>{
    const f=row.closest('.loot-panel'),list=f.querySelector('.loot-items'),between=(a,b)=>a.top>=b.top-.5&&a.bottom<=b.bottom+.5&&a.left>=b.left-.5&&a.right<=b.right+.5;
    const r=f.getBoundingClientRect(),l=list.getBoundingClientRect();
    const withinRow=selector=>between(row.querySelector(selector).getBoundingClientRect(),l);
    return {name:withinRow('strong'),art:withinRow('.item-art-wrap'),button:withinRow('button'),viewport:r.top>=0&&r.left>=0&&r.right<=innerWidth+.5&&r.bottom<=innerHeight+.5,scrolls:list.scrollHeight>list.clientHeight,intersections:[...document.querySelectorAll('#joy,#attack,#skills .skill,#potions,#minimap')].filter(n=>{const c=n.getBoundingClientRect();return c.width&&c.height&&r.left<c.right&&r.right>c.left&&r.top<c.bottom&&r.bottom>c.top;}).map(n=>n.id||n.className)};
   });
   assert.deepEqual({...geo,scrolls:undefined},{name:true,art:true,button:true,viewport:true,scrolls:undefined,intersections:[]},language);
   assert.equal(await panel.locator('.loot-items').evaluate(list=>list.scrollTop),0,'icon and Take are visible without an initial scroll');
   if(height===276)assert.ok(await first.locator('.loot-gear-stats').evaluate(el=>el.clientHeight>parseFloat(getComputedStyle(el).lineHeight)*1.25),'the English short-view fixture has wrapped weapon stats');
   if(height<=320){
    assert.equal(geo.scrolls,true,'short view keeps the other row scrollable');
    const list=panel.locator('.loot-items'),b=await list.boundingBox();
    await page.mouse.move(b.x+Math.round(b.width*.45),b.y+Math.round(b.height*.5));
    await page.mouse.wheel(0,200);
    await page.waitForFunction(()=>document.querySelector('.loot-items').scrollTop>0);
   }
   await panel.locator('.loot-items').evaluate(list=>list.scrollTop=0);
   await assertTouchTarget(first.locator('[data-loot-action=pickup]'));
   await assertTouchTarget(panel.locator('[data-loot-action=close]'));
   await assertTouchTarget(panel.locator('[data-loot-action=all]'));
   assert.deepEqual((await read()).items,[],'opening/preview is not pickup');
   if(process.env.AURALIS_DUNGEON_LOOT_SCREENSHOT)await page.screenshot({path:path.join(root,'work/browser','dungeon-loot-'+language+'-'+height+'.png')});
   await panel.locator('[data-loot-action=close]').tap();
   assert.deepEqual((await read()).items,[],'closing does not acquire anything');
   await tapGroundDrop(page,fixture.selected);
   await first.locator('[data-loot-action=pickup]').tap();
   await page.waitForFunction(id=>Auralis.game.scene.getScene('world').hero.inventory.some(item=>item.id===id),fixture.item.id);
   const picked=await read();
   assert.deepEqual(picked.items,[fixture.item]);assert.equal(picked.drops.includes(fixture.selected),false);assert.equal(picked.drops.includes(fixture.nearer),true);
   assert.deepEqual(errors,[]);
   console.log('PASS prepared dungeon lethal hit → real '+language+' boss weapon marker → readable selected item → explicit pickup ('+width+'×'+height+')');
   await context.close();
  }
 }finally{await browser?.close();await host.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
