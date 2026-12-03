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
  for(const [x,y] of [[16161,4445],[16208,4341]]){
   const report=await p.evaluate(async ([x,y])=>{
    const s=Auralis.game.scene.getScene('world'),c=s.world.content;
    const {blocksPoint}=await import('/js/combat/geometry.js');
    s.world.load({region:'forest',x,y});
    const chunks=[...s.world.chunkWorld.chunks.values()];
    const city=chunks.flatMap(ch=>ch.occluders).filter(o=>o.decoration.cityGroundContact);
    const props=chunks.flatMap(ch=>ch.data.obstacles).filter(o=>o.kind==='ruinHouse'&&o.polygons);
    const nearest=props.sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];
    const poly=nearest.polygons[0],cx=poly.reduce((n,p)=>n+p.x,0)/poly.length,cy=poly.reduce((n,p)=>n+p.y,0)/poly.length;
    return {reportWalkable:s.world.isWalkable(x,y),position:[s.hero.x,s.hero.y],nearbyWallSolid:!s.world.isWalkable(cx,cy)&&blocksPoint(nearest,cx,cy),drawn:city.length,exact:city.every(o=>o.decoration.scale<1.2)};
   },[x,y]);
   assert.equal(report.reportWalkable,true);
   assert.deepEqual(report.position,[x,y]);
   assert.equal(report.nearbyWallSolid,true);
   assert.ok(report.drawn>0&&report.exact);
   console.log('PASS city screenshot coordinates preserved beside solid ruined walls',x,y);
  }
  const old=await p.evaluate(async()=>{
   const s=Auralis.game.scene.getScene('world'),{blocksPoint}=await import('/js/combat/geometry.js');
   s.world.load({region:'forest',x:15000,y:10000});
   const roofs=s.world.chunkWorld.obstacles.filter(o=>o.kind==='ruinHouse'&&o.polygons);
   for(const o of roofs)for(let y=o.minY+8;y<o.maxY-8;y+=8)for(let x=o.minX+8;x<o.maxX-8;x+=8){
    if(!blocksPoint(o,x,y)||s.world.isWalkable(x,y)||s.world.chunkWorld.obstacles.some(other=>other!==o&&blocksPoint(other,x,y,16)))continue;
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
