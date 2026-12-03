const assert=require('node:assert/strict'),{chromium}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
(async()=>{
 const host=await startServer();
 let browser;
 try{
  browser=await chromium.launch(launchOptions);
  const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(host.url);
  await p.locator('[data-menu-action=new]').tap();
  await p.locator('input').fill('FoundationQA');
  await p.locator('.menu-content>button.primary').tap();
  await p.waitForFunction(()=>Auralis.game.scene.getScene('world')?.world);
  for(const [region,x,y,kind] of [['forest',15000,10000,'ruinHouse'],['north',1500,1800,'house'],['ancient',750,10780,'ruin'],['desert',14280,1030,'wall']]){
   const result=await p.evaluate(({region,x,y,kind})=>{
    const s=Auralis.game.scene.getScene('world');s.world.load({region,x,y});
    const chunks=[...s.world.chunkWorld.chunks.values()];
    const chunk=chunks.find(c=>c.data.obstacles.some(o=>o.kind===kind&&o.polygons)&&c.occluders.some(o=>o.decoration.kind===kind));
    if(!chunk)throw Error('Missing built prop: '+region);
    const obstacle=chunk.data.obstacles.find(o=>o.kind===kind&&o.polygons),vertices=obstacle.polygons[0];
    const center={x:vertices.reduce((v,p)=>v+p.x,0)/vertices.length,y:vertices.reduce((v,p)=>v+p.y,0)/vertices.length};
    return {blocked:!s.world.isWalkable(center.x,center.y),camera:s.cameras.main.width>s.cameras.main.height,rendered:!!chunk.occluders.find(o=>o.decoration.kind===kind).bounds.width};
   },{region,x,y,kind});
   assert.deepEqual(result,{blocked:true,camera:true,rendered:true},region);
  }
  const old=await p.evaluate(async()=>{
   const s=Auralis.game.scene.getScene('world'),{blocksPoint}=await import('/js/combat/geometry.js');
   s.world.load({region:'forest',x:15000,y:10000});
   const roofs=s.world.chunkWorld.obstacles.filter(o=>o.kind==='ruinHouse'&&o.polygons);
   for(const o of roofs)for(let y=o.minY+8;y<o.maxY-8;y+=8)for(let x=o.minX+8;x<o.maxX-8;x+=8){
    if(Math.hypot(x-o.x,y-o.y)<80||!blocksPoint(o,x,y)||s.world.isWalkable(x,y)||s.world.chunkWorld.obstacles.some(other=>other!==o&&blocksPoint(other,x,y,16)))continue;
    s.hero.x=x;s.hero.y=y;s.hero.gold=391;s.save();
    return {x,y,gold:s.hero.gold,level:s.hero.level,inventory:structuredClone(s.hero.inventory),quests:structuredClone(s.hero.quests)};
   }
   throw Error('Could not construct a historical save near a scaled foundation');
  });
  await p.reload();
  await p.locator('[data-menu-action=continue]').tap();
  await p.locator('.slot-row').filter({hasText:'FoundationQA'}).locator('button.primary').tap();
  await p.waitForFunction(()=>Auralis.game.scene.getScene('world')?.world);
  const now=await p.evaluate(()=>{
   const s=Auralis.game.scene.getScene('world'),{x,y,gold,level,inventory,quests}=s.hero;
   return {x,y,gold,level,inventory,quests,walkable:s.world.isWalkable(x,y)};
  });
  assert.equal(now.walkable,true);assert.ok(Math.hypot(now.x-old.x,now.y-old.y)>0&&Math.hypot(now.x-old.x,now.y-old.y)<220);
  for(const key of ['gold','level','inventory','quests'])assert.deepEqual(now[key],old[key]);
  assert.deepEqual(errors,[]);
  console.log('PASS scene collisions across four maps, Android-like landscape viewport, and persisted old-save XY recovery');
 }finally{await browser?.close();await host.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
