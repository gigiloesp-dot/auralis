const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');

(async()=>{
 const external=process.env.AURALIS_URL,server=external?null:await startServer();
 let browser;
 try{
  browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(external||server.url,{waitUntil:'domcontentloaded'});
  await p.locator('[data-menu-action=new]').tap();
  await p.locator('input').fill('ReinforcementsQA');
  await p.locator('.menu-content>button.primary').tap();
  await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.world && document.querySelector('#world-loading')?.hidden,null,{timeout:85000});
  const results=await p.evaluate(async()=>{
   const s=Auralis.game.scene.getScene('world'),{getRegionContent}=await import('/js/world/regionContent.js');
   const {patrolCampRadius}=await import('/js/monsters/patrolTerritory.js');
   const {movementProfile}=await import('/js/monsters/movementProfiles.js');
   return ['forest','north','ancient','desert'].map(region=>{
    const c=getRegionContent(region),camp=region==='forest'?c.camps.find(a=>a.id==='forest-starter-wolves'):c.camps[0];
    s.world.load({region,x:camp.x,y:camp.y});s.monsters.stream.update();
    const d=s.monsters.stream.descriptors.filter(x=>x.campId===camp.id&&x.outdoorReinforcement);
    const streamed=[];
    for(const home of d){
     s.world.load({region,x:home.x,y:home.y});s.monsters.stream.update();
     const m=s.monsters.monsters.find(a=>a.id===home.id);
     if(!m)throw Error('Missing local reinforcement: '+home.id);
     streamed.push({
      rendered:!!m.body,atHome:m.x===home.x&&m.y===home.y,
      walkable:s.world.isWalkable(m.x,m.y,movementProfile(m.kind).collisionRadius),
      bounds:patrolCampRadius(m),authored:camp.radius,
      clearOfStart:Math.hypot(m.x-c.spawn.x,m.y-c.spawn.y)>410
     });
    }
    s.world.load({region,x:c.spawn.x,y:c.spawn.y});s.monsters.stream.update();
    return {region,camp:camp.id,ordinary:s.monsters.stream.descriptors.filter(a=>!a.bossType).length,loaded:s.monsters.stream.loaded.size,streamed};
   });
  });
  assert.deepEqual(results.map(r=>r.ordinary),[1455,1410,930,1320]);
  for(const row of results){
   assert.equal(row.streamed.length,4,row.camp);
   assert.ok(row.loaded<100,row.region+' streaming stays local at the city arrival');
   for(const actor of row.streamed){
    assert.ok(actor.rendered&&actor.atHome&&actor.walkable&&actor.clearOfStart,row.camp);
    assert.equal(actor.bounds,actor.authored*3);
   }
  }
  assert.deepEqual(errors,[]);
  console.log('PASS actual mobile world: active actors, walkable placements and doubled patrol envelope across four regions',results.map(({region,ordinary,loaded})=>({region,ordinary,loaded})));
 }finally{await browser?.close();await server?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
