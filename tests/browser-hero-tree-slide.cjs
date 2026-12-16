const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');

const cases=[['forest','oak',3100,3800],['north','snowPine',3400,4000],
 ['ancient','cypress',3600,4000],['desert','palm',11700,7600]];
(async()=>{
 const host=await startServer();let browser;
 try{
  browser=await chromium.launch(launchOptions);
  const page=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(host.url);
  await page.locator('[data-menu-action=new]').tap();
  await page.locator('input').fill('TreeSlideQA');
  await page.locator('.menu-content>button.primary').tap();
  await page.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.world);
  const cdp=await page.context().newCDPSession(page);
  for(const entry of cases){
   // The test chooses only starting coordinates. The actual held touch
   // directly targets the tree; no helper steers around it.
   const trunk=await page.evaluate(async ([region,kind,x,y])=>{
    const {getRegionContent}=await import('/js/world/regionContent.js');
    const {describeChunk,worldWalkable}=await import('/js/world/chunkGeometry.js');
    const c=getRegionContent(region),tx=Math.floor(x/512),ty=Math.floor(y/512),obstacles=[];
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)obstacles.push(...describeChunk(c,tx+i,ty+j).obstacles);
    const tree=obstacles.find(o=>o.kind===kind&&worldWalkable(c,o.x-90,o.y)
     &&[o.x-115,o.x+115].every(px=>[o.y-65,o.y,o.y+65].every(py=>worldWalkable(c,px,py))));
    if(!tree)throw Error('Missing isolated trunk in '+region);
    const s=Auralis.game.scene.getScene('world');
    s.world.load({region,x:tree.x-90,y:tree.y});s.hero.hp=s.hero.maxHp=100000;
    for(const m of s.monsters.monsters)m.stunUntil=s.playNow+60000;
    return tree;
   },entry);
   const joy=await page.locator('#joy').boundingBox();
   const finger={id:1,x:joy.x+joy.width/2+joy.width*.28,y:joy.y+joy.height/2+joy.width*.14};
   const observe=page.evaluate(trunk=>new Promise((resolve,reject)=>{
    const start=performance.now(),s=Auralis.game.scene.getScene('world');
    let lateral=0,frames=0;
    const frame=()=>{
     const {x,y}=s.hero;
     if(!s.world.isWalkable(x,y)||Math.hypot(x-trunk.x,y-trunk.y)<trunk.r+12-.001)
      return reject(Error('Held joystick entered blocked ground'));
     if(s.controls.pointerId!==null){frames++;lateral=Math.max(lateral,Math.abs(y-trunk.y));}
     if(x>trunk.x+55)return resolve({lateral,frames,distance:x-trunk.x});
     if(performance.now()-start>9500)return reject(Error('Held joystick stalled '+JSON.stringify({x,y,trunk,lateral,frames})));
     requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
   }),trunk);
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[finger]});
   let result;
   try{result=await observe;}finally{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
   assert.ok(result.frames>5&&result.lateral>trunk.r*.8,JSON.stringify({trunk,result}));
   console.log('PASS held real joystick slides around '+entry[1]+' in '+entry[0],result);
  }
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();await host.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
