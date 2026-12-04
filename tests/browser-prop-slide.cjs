const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');

const targets=[['forest',16161,4445,'ruinHouse'],['forest',16208,4341,'ruinTower'],['north',2456,2452,'snowRock'],['ancient',750,10780,'ruin'],['desert',14280,1030,'wall'],
 ['forest',3757,1192,'rock'],['north',15661,1271,'lavaRock'],
 ['ancient',7212,1120,'rock'],['desert',3280,1413,'rock'],
 ['north',6638,6023,'cliff'],['north',5064,7039,'ice']];
const rockReports=[[2456,2452,false],[2609,2511,true],[3000,4629,false],[5403,5876,false]];

(async()=>{
 const host=await startServer();let b;
 try{
  b=await chromium.launch(launchOptions);
  const p=await b.newPage({...devices['Pixel 7'],viewport:{width:844,height:390}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(host.url);
  await p.locator('[data-menu-action=new]').tap();
  await p.locator('input').fill('PropSlideQA');
  await p.locator('.menu-content>button.primary').tap();
  await p.waitForFunction(()=>Auralis.game.scene.getScene('world')?.world);
  const cdp=await p.context().newCDPSession(p);
  for(const [x,y,blocked] of rockReports){
   const result=await p.evaluate(({x,y})=>{
    const s=Auralis.game.scene.getScene('world');s.world.load({region:'north',x,y});
    const nearest=[...s.world.chunkWorld.chunks.values()].flatMap(c=>c.occluders).filter(o=>o.decoration.kind==='snowRock').sort((a,b)=>Math.hypot(a.decoration.x-x,a.decoration.y-y)-Math.hypot(b.decoration.x-x,b.decoration.y-y))[0];
    return {requested:s.world.isWalkable(x,y),safe:s.world.isWalkable(s.hero.x,s.hero.y),shift:Math.hypot(s.hero.x-x,s.hero.y-y),inFront:s.depthAt(x,y)+2>nearest.depth};
   },{x,y});
   assert.equal(result.requested,!blocked);
   assert.ok(result.safe && (blocked?result.shift>0&&result.shift<=72:result.shift===0&&result.inFront),JSON.stringify(result));
   console.log('PASS snow rock contact and draw depth',x,y,result);
  }
  for(const entry of targets){
   const path=await p.evaluate(async ([region,x,y,kind])=>{
    const s=Auralis.game.scene.getScene('world');s.world.load({region,x,y});
    const {moveHeroWithObstacleSlide}=await import('/js/world/heroTreeSlide.js');
    const {lineClear}=await import('/js/combat/geometry.js');
    const obstacles=s.world.chunkWorld.obstacles,walk=(x,y,r)=>s.world.isWalkable(x,y,r);
    for(const o of obstacles.filter(o=>o.kind===kind&&o.polygons).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y)).slice(0,12)){
     for(const poly of o.polygons)for(const direction of [1,-1]){
      const mid=poly.reduce((v,p)=>v+p.y,0)/poly.length;
      const start={x:direction>0?o.minX-38:o.maxX+38,y:mid},finish=direction>0?o.maxX+35:o.minX-35,h={...start};
      if(!walk(start.x,start.y,12)||lineClear(start,{x:finish,y:mid},[o],12))continue;
      for(let i=0;i<110&&direction*(h.x-finish)<=0;i++)moveHeroWithObstacleSlide(h,4*direction,0,walk,obstacles);
      if(direction*(h.x-finish)<=0||Math.abs(h.y-mid)<12)continue;
      s.world.load({region,...start});s.hero.hp=s.hero.maxHp=100000;
      for(const m of s.monsters.monsters)m.stunUntil=s.playNow+60000;
      return {start,finish,direction};
     }
    }
    throw Error('No bounded head-on approach in '+region);
   },entry);
   const joy=await p.locator('#joy').boundingBox();
   const finger={id:1,x:joy.x+joy.width/2+joy.width*.28*path.direction,y:joy.y+joy.height/2+joy.width*.14*path.direction};
   const observe=p.evaluate(path=>new Promise((resolve,reject)=>{
    const start=performance.now(),s=Auralis.game.scene.getScene('world');let lateral=0,frames=0;
    const frame=()=>{
     const {x,y}=s.hero;
     if(!s.world.isWalkable(x,y))return reject(Error('Held joystick entered blocked ground'));
     if(s.controls.pointerId!==null){frames++;lateral=Math.max(lateral,Math.abs(y-path.start.y));}
     if(path.direction*(x-path.finish)>0)return resolve({lateral,frames});
     if(performance.now()-start>12000)return reject(Error('Held joystick stalled '+JSON.stringify({x,y,path,lateral,frames})));
     requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
   }),path);
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[finger]});
   let actual;
   try{actual=await observe;}finally{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
   assert.ok(actual.lateral>=12&&actual.frames>5,JSON.stringify(actual));
   console.log('PASS held real joystick slides around '+entry[3]+' in '+entry[0],actual);
  }
  assert.deepEqual(errors,[]);
 }finally{await b?.close();await host.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
