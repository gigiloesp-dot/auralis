const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');
const {startServer,launchOptions,root,openNpc}=require('./browserHarness.cjs');
const {openPausePanel,resumeGame}=require('./panelNavigation.cjs');
const {assertTouchTarget}=require('./touchGeometry.cjs');
const collision=(a,b)=>a&&b&&a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height;
(async()=>{const host=process.env.AURALIS_URL?null:await startServer();let browser;
try{
 browser=await chromium.launch(launchOptions);
 const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,userAgent:'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36'});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(process.env.AURALIS_URL||host.url);await p.locator('[data-menu-action=new]').tap();await p.locator('input').fill('CompactHud');await p.locator('.menu-content>button.primary').tap();
 await p.waitForFunction(()=>Auralis.game.scene.getScene('world')?.battleHud&&document.querySelector('#world-loading')?.hidden);
 const hp=p.locator('#potions .hp'),mp=p.locator('#potions .mp'),skill=p.locator('#skills .skill').first(),quest=p.locator('.quest-tracker'),notice=p.locator('#notice');
 await p.evaluate(async()=>{const s=Auralis.game.scene.getScene('world'),{acceptQuest}=await import('/js/quests/quests.js');acceptQuest(s.hero,'forestWolves');s.hero.potions={hp:4,mp:4};s.questTracker.update(true);s.save();});
 assert.equal(await notice.isVisible(),false);
 for(const [width,height]of [[568,320],[640,360],[740,320],[844,390],[915,412],[1536,695]]){
  await p.setViewportSize({width,height});
  for(const lang of ['ru','en','es']){
   await p.evaluate(lang=>{const s=Auralis.game.scene.getScene('world');s.setLanguage(lang);s.questTracker.update(true);s.targetPanel.position();},lang);
   const h=await hp.boundingBox(),m=await mp.boundingBox(),sk=await skill.boundingBox(),q=await quest.boundingBox();
   assert.ok(h&&m&&h.x>=0&&m.x+h.width<=width&&h.y+h.height<=height);
   assert.ok(m.x-h.x-h.width>=4&&sk.x-m.x-m.width>=14&&sk.x-m.x-m.width<=27,'potions need a separate reachable touch zone near skill 1');
   for(const btn of [hp,mp]){await assertTouchTarget(btn);assert.equal(await btn.locator('img').evaluate(i=>i.complete&&i.naturalWidth===96),true);assert.match(await btn.getAttribute('title'),/60%/);}
   for(const selector of ['#joy','#attack','#minimap','#pause-btn',...Array.from({length:4},(_,i)=>'#skills .skill:nth-child('+(i+1)+')')]){
    const b=await p.locator(selector).boundingBox();assert.equal(Boolean(collision(b,h)||collision(b,m)),false,selector+' overlaps potion at '+width);
   }
   const feed=await p.locator('.game-chat-preview').boundingBox();
   assert.ok(Math.abs(q.width-Math.min(180,width*.23333))<1&&q.y>=feed.y+feed.height&&q.y-(feed.y+feed.height)<60);
   const ui=await quest.evaluate(e=>{const style=getComputedStyle(e);return {background:style.backgroundColor,border:style.borderTopWidth,title:getComputedStyle(e.querySelector('strong')).whiteSpace,goal:e.querySelector('.quest-tracker-goal').textContent}});
   assert.equal(ui.background,'rgba(0, 0, 0, 0)');assert.equal(ui.border,'0px');assert.equal(ui.title,'normal');assert.ok(ui.goal);
   for(const id of ['#hero-level','#hptext','#mptext','#xptext']){
    const b=await p.locator(id).boundingBox(),t=(await p.locator(id).textContent()).trim();assert.ok(b?.width>0&&b.height>=9&&t, id+' is readable');
    if(id!=='#hero-level')assert.match(t,/\d+\s*\/\s*\d+/);
   }
   assert.equal(await notice.isVisible(),false);
   const targets=await p.evaluate(()=>{
    const s=Auralis.game.scene.getScene('world'),panel=s.targetPanel,results=[];
    for(const [id,maxHp]of [['normal',999],['miniboss',4445],['boss',9090]]){
     panel.update({id,hp:201,maxHp,level:30,kind:{boss:id!=='normal',name:'Test target'}});
     const b=panel.root.getBoundingClientRect(),map=document.querySelector('#minimap').getBoundingClientRect(),hero=document.querySelector('#hud').getBoundingClientRect(),chat=document.querySelector('.game-chat-preview').getBoundingClientRect();
     results.push({visible:!panel.root.hidden,value:panel.values.textContent,inside:b.left>=hero.right&&b.right<=map.left&&b.top>=chat.bottom&&b.top<=chat.bottom+8&&b.width<=160});
    }
    panel.update(null);return results;
   });
   assert.deepEqual(targets.map(x=>x.value),['201 / 999','201 / 4445','201 / 9090']);
   assert.ok(targets.every(x=>x.visible&&x.inside));
  }
  console.log('PASS responsive HUD, potion hit targets and resource labels',width,height);
 }
 await p.setViewportSize({width:740,height:320});
 await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world');s.setLanguage('ru');s.hero.hp=10;s.hero.mp=10;s.monsters.lastCombat=s.playNow;s.refreshHud();s.refreshPotions();});
 const before=await p.evaluate(()=>{const h=Auralis.game.scene.getScene('world').hero;return {hp:h.hp,mp:h.mp,maxHp:h.maxHp,maxMp:h.maxMp};});
 await hp.tap();await p.waitForFunction(()=>document.querySelector('#potions .hp .potion-count').textContent==='3');
 assert.equal(await p.evaluate(()=>Auralis.game.scene.getScene('world').hero.hp),Math.min(before.maxHp,before.hp+Math.ceil(before.maxHp*.60)));
 assert.equal(await mp.isDisabled(),true);assert.equal(await mp.locator('.potion-cooldown').isVisible(),true);assert.equal(await mp.locator('.potion-count').textContent(),'4');
 await p.waitForFunction(()=>!document.querySelector('#potions .mp').disabled);await mp.tap();
 await p.waitForFunction(()=>document.querySelector('#potions .mp .potion-count').textContent==='3');
 assert.equal(await p.evaluate(()=>Auralis.game.scene.getScene('world').hero.mp),Math.min(before.maxMp,before.mp+Math.ceil(before.maxMp*.60)));
 await openPausePanel(p,'inventory');assert.equal(await p.locator('#inventory-panel .inventory-cell').count(),60);
 for(const resource of ['hp','mp']){
  const tile=p.locator('.inventory-potion[data-resource='+resource+']');assert.equal(await tile.locator('b').textContent(),'×3');
  assert.equal(await tile.locator('img').getAttribute('src'),await p.locator('#potions .'+resource+' img').getAttribute('src'));
  assert.match(await tile.getAttribute('aria-label'),/60%/);
 }
 await p.screenshot({path:path.join(root,'work/browser/compact-hud-bag.png')});
 await p.locator('.inventory-heading button').tap();await resumeGame(p);
 await p.screenshot({path:path.join(root,'work/browser/compact-hud-world.png')});
 await p.reload();await p.locator('[data-menu-action=continue]').tap();await p.locator('.slot-row').filter({hasText:'CompactHud'}).locator('button.primary').tap();
 await p.waitForFunction(()=>Auralis.game.scene.getScene('world')?.battleHud&&document.querySelector('#world-loading')?.hidden);
 assert.equal(await hp.locator('.potion-count').textContent(),'3');assert.equal(await mp.locator('.potion-count').textContent(),'3');assert.equal(await quest.getAttribute('data-quest-id'),'forestWolves');
 await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world'),npc=s.regionContent.npcs.find(n=>n.id==='mira');s.hero.level=6;s.hero.gold=10000;s.hero.x=npc.x;s.hero.y=npc.y;s.interactions.update();});
 await openNpc(p,'mira');await p.getByRole('button',{name:'Купить',exact:true}).first().tap({timeout:8000});
 const timing=await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world');return {npc:s.npcPanel.messageUntil-Date.now(),toast:s.noticeUntil-Date.now()};});
 assert.ok(timing.npc>2100&&timing.npc<=3000&&timing.toast>2100&&timing.toast<=3000,JSON.stringify(timing));assert.equal(await notice.isVisible(),true);
 await p.waitForFunction(()=>!document.getElementById('notice').textContent);
 assert.equal(await p.locator('.npc-status').count(),0);
 assert.deepEqual(errors,[]);
 console.log('PASS potion effect, shared cooldown, identical backpack icons, save reload and real three-second merchant toast');
}finally{await browser?.close();await host?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
