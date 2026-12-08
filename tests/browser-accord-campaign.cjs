const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
const {resumeGame}=require('./panelNavigation.cjs');
(async()=>{
 const server=await startServer();
 const browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390}}),errors=[];
  p.on('pageerror',err=>errors.push(err.message));
  const ready=()=>p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.npcPanel&&document.querySelector('#world-loading')?.hidden);
  await p.goto(server.url);await p.locator('[data-menu-action=new]').tap();
  await p.locator('input').fill('AccordQA');await p.locator('.menu-content>button.primary').tap();await ready();
  const state=()=>p.evaluate(()=>{const h=Auralis.game.scene.getScene('world').hero;return {level:h.level,x:h.x,y:h.y,region:h.region,items:h.inventory,quests:h.quests,potions:h.potions};});
  const first=await state();
  assert.deepEqual([first.level,first.region,first.x,first.y],[1,'forest',8367,12800]);
  await p.locator('#pause-btn').tap();await p.locator('[data-pause-action=quests]').tap();
  assert.match(await p.locator('[data-campaign-journal]').innerText(),/Четвёртая зарубка.*Орен/s);
  await p.keyboard.press('Escape');await resumeGame(p);
  const close=()=>p.locator('[data-npc-close]').tap();
  async function talk(id,quest){
   await p.evaluate(id=>{
    const s=Auralis.game.scene.getScene('world'),n=s.regionContent.npcs.find(n=>n.id===id);
    const spot=[[10,17],[24,5],[0,20],[-13,0],[0,-20]].map(([dx,dy])=>({x:n.x+dx,y:n.y+dy})).find(a=>s.world.isWalkable(a.x,a.y));
    if(!spot)throw Error('No walkable approach to '+id);
    Object.assign(s.hero,spot);const at=s.project(spot.x,spot.y);s.body.setPosition(at.x,at.y);s.cameras.main.centerOn(at.x,at.y);
    s.world.chunkWorld.update(s.hero,undefined,true);
   },id);
   await p.waitForFunction(id=>Auralis.game.scene.getScene('world').npcPanel.nearest()?.id===id,id);
   await p.locator('.npc-interact.active-interaction').tap();
   await p.waitForFunction(id=>Auralis.game.scene.getScene('world').npcPanel.npc?.id===id,id);
   const services=p.locator('[data-npc-quests]');if(await services.count()&&await services.isVisible())await services.tap();
   await p.locator('article.npc-quest[data-quest-id="'+quest+'"]').waitFor({state:'visible'});
   return p.locator('article.npc-quest[data-quest-id="'+quest+'"]');
  }
  let offer=await talk('oren','accord-prologue');
  assert.match(await offer.locator('.npc-story-dialogue').innerText(),/В полночь Веларон поднялся от звона/);
  await offer.locator('[data-quest-accept]').tap();await close();
  offer=await talk('sella','accord-prologue');await offer.locator('[data-quest-claim]').tap();
  await p.locator('article.npc-quest[data-quest-id="accord-wolves"] [data-quest-accept]').tap();await close();
  const nav=await p.evaluate(async()=>{
   const s=Auralis.game.scene.getScene('world'),{questNavigation}=await import('/js/quests/questNavigation.js');
   return questNavigation(s.hero,{content:s.regionContent,liveMonsters:[]}).objective;
  });
  assert.deepEqual([nav.x,nav.y],[9200,13225]);
  // Use real, persisted monster deaths near this capital. The fixture moves
  // and deals an instant hit; it is not a timed playthrough of combat.
  await p.evaluate(()=>{
   const s=Auralis.game.scene.getScene('world'),h=s.hero;Object.assign(h,{x:9200,y:13225});
   const at=s.project(h.x,h.y);s.body.setPosition(at.x,at.y);s.cameras.main.centerOn(at.x,at.y);
   s.world.chunkWorld.update(h,undefined,true);s.monsters.stream.update();
   const pack=s.monsters.monsters.filter(m=>m.campId==='forest-starter-wolves'&&m.alive&&Math.hypot(m.x-h.x,m.y-h.y)<220);
   if(pack.length!==15)throw Error('Expected the entire live 15-wolf pack, found '+pack.length);
   for(const wolf of pack.slice(0,5))s.monsters.hit(wolf,1000,s.playNow);
  });
  offer=await talk('oren','accord-wolves');await offer.locator('[data-quest-claim]').tap();
  await p.locator('article.npc-quest[data-quest-id="accord-ledger"] [data-quest-accept]').tap();await close();
  offer=await talk('forest-weaponsmith','accord-ledger');await offer.locator('[data-quest-claim]').tap();await close();
  assert.equal((await state()).level,4);
  offer=await talk('oren','accord-gatewatch');await offer.locator('[data-quest-accept]').tap();await close();
  await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world');Object.assign(s.hero,{x:9200,y:13225});});
  assert.equal((await state()).quests['accord-gatewatch'].state,'active');
  offer=await talk('lyra','accord-gatewatch');await offer.locator('[data-quest-claim]').tap();
  await p.locator('article.npc-quest[data-quest-id="accord-lantern-report"] [data-quest-accept]').tap();await close();
  offer=await talk('oren','accord-lantern-report');await offer.locator('[data-quest-claim]').tap();await close();
  assert.equal((await state()).level,5);
  assert.ok((await state()).items.some(i=>i.id==='weapon_warrior_1'&&i.rarity==='uncommon'));
  assert.ok((await state()).potions.hp>=13);
  // Death from another region must land in the same capital and leave quest
  // journal and reward records available after an actual save reload.
  await p.evaluate(async()=>{
   const s=Auralis.game.scene.getScene('world'),{CAPITAL_LOCATIONS,capitalLanding}=await import('/js/world/capitalLocations.js');
   s.world.load({region:'north',...capitalLanding(CAPITAL_LOCATIONS.north)});
   s.hero.hp=0;
  });
  await p.waitForFunction(()=>{const h=Auralis.game.scene.getScene('world').hero;return h.region==='forest'&&h.x===8367&&h.y===12800&&h.hp>0;});await ready();
  await p.reload();await p.locator('[data-menu-action=continue]').tap();await p.locator('.slot-row').filter({hasText:'AccordQA'}).locator('button.primary').tap();await ready();
  const reloaded=await state();assert.equal(reloaded.quests['accord-gatewatch'].state,'claimed');
  assert.deepEqual([reloaded.region,reloaded.x,reloaded.y],['forest',8367,12800]);
  assert.deepEqual(errors,[]);
  console.log('PASS mobile new level-1 Velaron start, first five story quests to level 5, actual wolves, rewards and resurrection from North');
 }finally{await browser.close();await server.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
