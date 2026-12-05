const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 let browser;
 try {
  browser=await chromium.launch(launchOptions);
  const page=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}});
  const errors=[];page.on('pageerror',err=>errors.push(err.message));
  await page.goto(process.env.AURALIS_URL||host.url);
  await page.locator('[data-menu-action=new]').tap();
  await page.locator('input').fill('TownBoundaryQA');
  await page.locator('.menu-content>button.primary').tap();
  await page.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.hero?.name==='TownBoundaryQA');
  const towns=await page.evaluate(async()=>{
   const {getRegionContent}=await import('/js/world/regionContent.js');
   return ['forest','north','ancient','desert'].flatMap(id=>getRegionContent(id).towns);
  });
  assert.equal(towns.length,8);
  for(const town of towns){
   const result=await page.evaluate(town=>{
    const game=Auralis.game.scene.getScene('world');
    const center=town.spawn||town;
    game.world.load({region:town.region,x:center.x,y:center.y});
    if(game.hero.region!==town.region)throw Error(town.id+' load');
    const {hero,monsters,world}=game;
    // Place an isolated synthetic ordinary hostile in a clear line. We then
    // use the actual hostile-projectile update, not a mock damage handler.
    const measure=(shouldBeSafe)=>{
     for(let i=0;i<32;i++){
      const angle=Math.PI*2*i/32,dx=Math.cos(angle),dy=Math.sin(angle),distance=town.safeRadius+(shouldBeSafe?-16:16);
      const x=center.x+dx*distance,y=center.y+dy*distance;
      const start={x:x+dx*34,y:y+dy*34};
      if(!world.isWalkable(x,y,12)||!world.isWalkable(start.x,start.y,8)||!monsters.sight(start,{x,y},7))continue;
      Object.assign(hero,{x,y,hp:hero.maxHp,poison:null});
      if(monsters.safe()!==shouldBeSafe)continue;
      const m=monsters.spawn({id:'town-fixture-'+town.id+'-'+shouldBeSafe,type:'forestWolf',level:1,x:start.x,y:start.y});
      m.stunUntil=game.playNow+2000;
      const shot=monsters.shootHostile(m,{...start,targetX:x,targetY:y,speed:460,range:65,damage:30,magic:false});
      const health=hero.hp;
      for(let j=1;j<=6&&monsters.hostileProjectiles.includes(shot);j++)monsters.update(game.playNow+j*32,.032);
      const damage=health-hero.hp;
      const consumed=!monsters.hostileProjectiles.includes(shot);
      monsters.removeMonster(m);
      return {damage,consumed};
     }
     throw Error('Could not find clear boundary in '+town.id+' safe='+shouldBeSafe);
    };
    return {safe:measure(true),outside:measure(false)};
   },town);
   assert.equal(result.safe.damage,0,town.id);
   assert.ok(result.outside.damage>0,town.id);
   assert.equal(result.outside.consumed,true,town.id);
   console.log('PASS',town.id,town.safeRadius.toFixed(1),result);
  }
  assert.deepEqual(errors,[]);
  console.log('PASS actual hostile projectiles across all eight town boundaries in mobile Chromium landscape');
 }finally{await browser?.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
