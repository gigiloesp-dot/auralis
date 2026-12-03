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
  for(const [x,y] of [[16897,5963],[17173,5318],[16483,4918],[15956,5424]]){
   const report=await p.evaluate(async ([x,y])=>{
    const s=Auralis.game.scene.getScene('world'),{ruinCoversHero}=await import('/js/world/cityRuinVisibility.js');
    s.world.load({region:'forest',x,y});
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const cw=s.world.chunkWorld,feet=s.project(s.hero.x,s.hero.y),actorDepth=s.depthAt(s.hero.x,s.hero.y)+2;
    const overlapped=[...cw.cityRuins].filter(o=>ruinCoversHero({...o,depth:Infinity},feet,actorDepth));
    const arches=overlapped.filter(o=>o.decoration.kind==='ivyWall');
    return {position:[s.hero.x,s.hero.y],arches:arches.map(o=>({alpha:o.image.alpha,front:o.depth<=actorDepth})),masked:overlapped.filter(o=>o.depth>actorDepth&&o.image.alpha>.25).length};
   },[x,y]);
   assert.deepEqual(report.position,[x,y]);
   assert.ok(report.arches.length>0,JSON.stringify({x,y,...report}));
   assert.equal(report.masked,0,JSON.stringify({x,y,...report}));
   console.log('PASS city screenshot with visible hero and no new collision',x,y,report.arches);
   if(process.env.AURALIS_CITY_SCREENSHOTS)await p.screenshot({path:`work/browser/city-hero-${x}-${y}.png`});
  }
  const crossing=await p.evaluate(async()=>{
   const s=Auralis.game.scene.getScene('world'),{blocksPoint}=await import('/js/combat/geometry.js');
   s.world.load({region:'forest',x:15956,y:5424});
   const cw=s.world.chunkWorld,arches=cw.obstacles.filter(o=>o.kind==='ivyWall'&&o.polygons.length===2);
   for(const arch of arches.sort((a,b)=>Math.hypot(a.x-15956,a.y-5424)-Math.hypot(b.x-15956,b.y-5424)).slice(0,12)){
    const [a,b]=arch.polygons.map(poly=>({x:poly.reduce((n,p)=>n+p.x,0)/poly.length,y:poly.reduce((n,p)=>n+p.y,0)/poly.length}));
    if(![a,b].every(p=>blocksPoint(arch,p.x,p.y)&&!s.world.isWalkable(p.x,p.y)))throw Error('Missing solid arch pier');
    const gap=Math.hypot(a.x-b.x,a.y-b.y),sign=Math.sign((b.y-a.y)+(a.x-b.x))||1,dx=sign*(b.y-a.y)/gap,dy=sign*(a.x-b.x)/gap;
    for(const f of [.5,.4,.6,.35,.65]){
     const mid={x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f};
     if(!Array.from({length:39},(_,i)=>i*4-60).every(i=>s.world.isWalkable(mid.x+i*dx,mid.y+i*dy)))continue;
     const start={x:mid.x-60*dx,y:mid.y-60*dy};
     const p=s.project(start.x,start.y),q=s.project(start.x+dx,start.y+dy),d=Math.hypot(q.x-p.x,q.y-p.y);
     s.world.load({region:'forest',...start});
     s.hero.hp=s.hero.maxHp=100000;
     for(const m of s.monsters.monsters)m.stunUntil=s.playNow+60000;
     return {mid,start,dx,dy,axis:{x:(q.x-p.x)/d,y:(q.y-p.y)/d},arch:{x:arch.x,y:arch.y}};
    }
   }
   throw Error('Could not find clear legal arch passage near reported location');
  });
  const session=await p.context().newCDPSession(p),joy=await p.locator('#joy').boundingBox();
  const finger={id:1,x:joy.x+joy.width/2+joy.width*.31*crossing.axis.x,y:joy.y+joy.height/2+joy.width*.31*crossing.axis.y};
  const pass=p.evaluate(crossing=>new Promise((resolve,reject)=>{
   const s=Auralis.game.scene.getScene('world'),now=performance.now();
   let shaded=false,closest=Infinity;
   const tick=()=>{
    const {x,y}=s.hero,along=(x-crossing.mid.x)*crossing.dx+(y-crossing.mid.y)*crossing.dy;
    closest=Math.min(closest,Math.hypot(x-crossing.mid.x,y-crossing.mid.y));
    shaded ||= [...s.world.chunkWorld.transparentCityRuins].some(o=>o.decoration.x===crossing.arch.x&&o.decoration.y===crossing.arch.y);
    if(!s.world.isWalkable(x,y))return reject(Error('Hero entered a solid arch pier'));
    if(along>=75)return resolve({closest,shaded});
    if(performance.now()-now>7000)return reject(Error('Touch could not pass arch: '+JSON.stringify({x,y,along,closest,crossing})));
    requestAnimationFrame(tick);
   };
   tick();
  }),crossing);
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[finger]});
  let walked;
  try{walked=await pass;}finally{await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
  assert.ok(walked.closest<12&&walked.shaded,JSON.stringify(walked));
  await p.waitForFunction(arch=>[...Auralis.game.scene.getScene('world').world.chunkWorld.cityRuins].some(o=>o.decoration.x===arch.x&&o.decoration.y===arch.y&&o.image.alpha===1),crossing.arch,{timeout:5000});
  console.log('PASS actual touch through open arch with solid piers and opacity restored',walked);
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
