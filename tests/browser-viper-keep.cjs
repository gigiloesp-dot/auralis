const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
(async()=>{
 const server=await startServer();
 const browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  const ready=()=>p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.dungeonPanel&&document.querySelector('#world-loading')?.hidden);
  await p.goto(server.url);
  await p.locator('[data-menu-action=new]').tap();
  await p.locator('input').fill('ViperQA');
  await p.locator('.menu-content>button.primary').tap();
  await ready();
  const atDoor=level=>p.evaluate(async level=>{
   const {VIPER_KEEP}=await import('/js/dungeons/viperKeep.js');
   const s=Auralis.game.scene.getScene('world');s.hero.level=level;s.hero.hp=s.hero.maxHp;s.world.load({region:'forest',x:VIPER_KEEP.x,y:VIPER_KEEP.y});
   const marker=[...s.world.chunkWorld.chunks.values()].flatMap(c=>c.objects).find(o=>o.getData?.('viperKeepEntrance')==='viper-keep');
   if(!marker||marker.list.some(o=>o.getData?.('catacombPortalArt')))throw Error('Viper should use the original castle door');
   return s.world.isWalkable(s.hero.x,s.hero.y);
  },level);
  assert.ok(await atDoor(34));
  const prompt=p.locator('.dungeon-interact.active-interaction');
  await prompt.tap();
  assert.equal(await p.locator('[data-viper-difficulty]:disabled').count(),3);
  assert.doesNotMatch(await p.locator('.dungeon-panel').innerText(),/добыча|ориентир|возрождаются|20–25/i);
  await p.locator('.dungeon-panel header button').tap();
  assert.ok(await atDoor(35));await prompt.tap();
  assert.equal(await p.locator('[data-viper-difficulty]:disabled').count(),2);
  for(const [index,mode] of ['easy','medium','hard'].entries()){
   if(index){assert.ok(await atDoor(56));await prompt.tap();}
   const entry=p.locator(`[data-viper-difficulty="${mode}"]`);
   assert.equal(await entry.isEnabled(),true);
   await entry.tap();await ready();
   const result=await p.evaluate(async mode=>{
    const s=Auralis.game.scene.getScene('world'),c=s.regionContent,h=s.hero,b=c.bosses?.[0];
    if(c.difficulty!==mode||!c.viperKeep||!b)throw Error('Incorrect dungeon transition');
    for(const {points:[a,b]} of c.roads)for(let i=0;i<=24;i++)if(!s.world.isWalkable(a.x+(b.x-a.x)*i/24,a.y+(b.y-a.y)*i/24))throw Error('Blocked route');
    // Fixture walks the render/streaming state to the boss and completes
    // through the same monster damage, XP and loot code as actual combat.
    Object.assign(h,{x:b.x-72,y:b.y,hp:h.maxHp});
    s.world.chunkWorld.update(h,undefined,true);s.monsters.update(s.playNow,0);
    const m=s.monsters.monsters.find(m=>m.id===b.id);
    if(!m?.alive)throw Error('Missing living Viper boss');
    if(m.maxHp!==({easy:142350,medium:230750,hard:336700}[mode]))throw Error('Incorrect reduced boss HP');
    assertBrowserBossArt();
    function assertBrowserBossArt(){if(m.painted?.entry?.key!=='task10-boss-desert-mini-7')throw Error('Missing painted double-headed Viper');}
    const before=h.gold;
    const painted=m.kind.bodyTint;
    s.monsters.hit(m,20000000,s.playNow);
    s.exitPortal.update();
    const drops=Object.values(h.worldState.groundLoot.drops).filter(x=>x.region===c.id).map(x=>x.item);
    const complete=h.dungeonSession.completed,quick=!!s.exitPortal.state;
    const gold=h.gold-before;
    return {drops,complete,quick,gold,painted,expectedGold:m.kind.gold*3};
   },mode);
   assert.ok(result.complete&&result.quick);
   assert.equal(result.gold,result.expectedGold);
   assert.equal(result.drops.filter(x=>x.id.endsWith('RefinementScroll')&&x.quantity===3).length,2);
   assert.equal(result.painted,[0x73f894,0xffe251,0xff695c][index]);
   await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world'),h=s.hero,{x,y}=s.regionContent.exit;Object.assign(h,{x,y,hp:h.maxHp});s.world.chunkWorld.update(h,undefined,true);});
   await p.getByRole('button',{name:'Покинуть подземелье',exact:true}).tap();await ready();
   await p.waitForFunction(()=>Auralis.game.scene.getScene('world').hero.region==='forest');
   assert.deepEqual(await p.evaluate(()=>{const h=Auralis.game.scene.getScene('world').hero;return [h.x,h.y];}),[8020,12803]);
  }
  await prompt.tap();assert.equal(await p.locator('[data-viper-difficulty]:disabled').count(),3);
  assert.match(await p.locator('.dungeon-status').innerText(),/закончились/);
  assert.deepEqual(errors,[]);
  console.log('PASS mobile touch: castle entrance, all three tiers, boss ×3 rewards, and fourth-entry block');
 }finally{await browser.close();await server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
