const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
(async()=>{
 const server=await startServer();
 const browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390}}),errors=[];
  p.on('pageerror',err=>errors.push(err.message));
  await p.goto(server.url);
  await p.locator('[data-menu-action=new]').tap();
  await p.locator('input').fill('SanctumQA');
  await p.locator('.menu-content>button.primary').tap();
  const ready=()=>p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.dungeonPanel&&document.querySelector('#world-loading')?.hidden,undefined,{timeout:55000});
  await ready();
  await p.evaluate(()=>{
   const s=Auralis.game.scene.getScene('world');s.hero.level=15;s.hero.hp=s.hero.maxHp;s.hero.inventory=[];
   s.world.load({region:'ancient',x:7418,y:12865});
  });
  const door=p.locator('.dungeon-interact.active-interaction');
  await door.tap();assert.equal(await p.locator('[data-gala-difficulty]:disabled').count(),3);
  assert.doesNotMatch(await p.locator('.dungeon-panel').innerText(),/добыча|ориентир|Пеплогривый|15–20/i);
  await p.locator('.dungeon-panel header button').tap();
  await p.evaluate(()=>{
   const s=Auralis.game.scene.getScene('world');
   s.hero.inventory=[40,46,54].map(level=>({id:'galaKey'+level,rarity:'common',quantity:1}));
   s.save();
  });
  for(const [index,[mode,tier]] of [['easy',40],['medium',46],['hard',54]].entries()){
   const key='galaKey'+tier,pick=p.locator(`[data-gala-difficulty="${mode}"]`);
   await door.tap();assert.equal(await p.locator('[data-gala-difficulty]:disabled').count(),index);
   if(index===0){
    // A failed save must not enter the dungeon or consume its key.
    await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world');s._testSave=s.save;s.save=()=>false;});
    await pick.tap();await p.getByRole('status').filter({hasText:'Ключ остался'}).waitFor();
    assert.ok(await p.evaluate(()=>Auralis.game.scene.getScene('world').hero.inventory.some(x=>x.id==='galaKey40')));
    await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world');s.save=s._testSave;});
   }
   await pick.tap();await ready();
   const setup=await p.evaluate(({key,tier})=>{
    const s=Auralis.game.scene.getScene('world'),c=s.regionContent,h=s.hero,b=c.bosses?.[0],saved=Auralis.Save.load();
    if(c.galaTier!==tier||!b)throw Error('Incorrect Gala transit');
    const before={level:h.level,saved:saved.region===c.id&&!saved.inventory.some(i=>i.id===key)};
    Object.assign(h,{level:tier,x:b.x-132,y:b.y,hp:10000,maxHp:10000});
    s.world.chunkWorld.update(h,undefined,true);s.monsters.update(s.playNow,0);
    return before;
   },{key,tier});
   assert.ok(setup.saved);if(index===0)assert.equal(setup.level,15);
   await p.waitForFunction(()=>Auralis.game.scene.getScene('world').monsters.monsters.find(m=>m.id==='gala-ember-dragon')?.paintedActive,undefined,{timeout:15000});
   const result=await p.evaluate(async tier=>{
    const s=Auralis.game.scene.getScene('world'),h=s.hero,c=s.regionContent,m=s.monsters.monsters.find(m=>m.id==='gala-ember-dragon');
    const {consumableEventRoll}=await import('/js/loot/groundConsumables.js'),{itemDefinition,equipmentItemStats}=await import('/js/equipment/items.js');
    const real=Date.now;let timestamp=real()-1000;
    while(consumableEventRoll(m.key,timestamp,'gala-jewelry-v1-count')>=.05)timestamp++;
    const gold=h.gold;
    try{Date.now=()=>timestamp;s.monsters.hit(m,20000000,s.playNow);}finally{Date.now=real;}
    s.exitPortal.update();
    const loot=Object.values(h.worldState.groundLoot.drops).filter(x=>x.region===c.id).map(x=>x.item);
    const jewelry=loot.filter(x=>x.id.startsWith('galaJewelry_')).map(item=>({level:itemDefinition(item).level,...equipmentItemStats(item,h)}));
    return {quick:!!s.exitPortal.state,regular:loot.length-jewelry.length,jewelry,gold:h.gold-gold,goldExpected:m.kind.gold*3};
   },tier);
   assert.ok(result.quick&&result.regular>=3);assert.equal(result.gold,result.goldExpected);
   assert.equal(result.jewelry.length,2);
   for(const item of result.jewelry){assert.equal(item.level,tier);assert.ok(item.lifeSteal===.02&&item.criticalDamageBonus===0||item.criticalDamageBonus===.15&&item.lifeSteal===0||item.criticalDamageBonus===0&&item.lifeSteal===0);}
   await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world');Object.assign(s.hero,{x:s.regionContent.exit.x,y:s.regionContent.exit.y});s.world.chunkWorld.update(s.hero,undefined,true);});
   await p.getByRole('button',{name:'Покинуть подземелье',exact:true}).tap();await ready();
   await p.waitForFunction(()=>Auralis.game.scene.getScene('world').hero.region==='ancient');
   console.log('PASS keyed entry, painted boss, 2 special drops, triple regular drops and exit',tier);
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close();await server.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
