const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
const fixtures=[
 ['forest',679,381,'oak'],['forest',962,148,'pine'],['north',489,94,'snowPine'],
 ['north',16608,387,'charredTree'],['ancient',374,315,'cypress'],['desert',1116,1498,'palm']
];
(async()=>{
 const host=await startServer();let browser;
 try{
  browser=await chromium.launch(launchOptions);
  const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(host.url);
  await p.locator('[data-menu-action=new]').tap();
  await p.locator('input').fill('CanopyQA');
  await p.locator('.menu-content>button.primary').tap();
  await p.waitForFunction(()=>Auralis.game.scene.getScene('world')?.world);
  function opacityAt({tree,expected}){
   const s=Auralis.game.scene.getScene('world');
   const prop=[...s.world.chunkWorld.chunks.values()].flatMap(c=>c.occluders).find(o=>o.decoration.x===tree.x&&o.decoration.y===tree.y);
   if(!prop)return false;
   return prop.image.alpha===expected;
  }
  let touchTrial;
  for(const [region,x,y,kind] of fixtures){
   const result=await p.evaluate(async ({region,x,y,kind})=>{
    const s=Auralis.game.scene.getScene('world');
    const {propCoversHero}=await import('/js/world/propVisibility.js');
    s.world.load({region,x,y});
    const cw=s.world.chunkWorld,depth=p=>s.depthAt(p.x,p.y)+2;
    const props=[...cw.chunks.values()].flatMap(c=>c.occluders).filter(o=>o.decoration.kind===kind&&!o.bridgeCanopy);
    for(const prop of props.sort((a,b)=>Math.hypot(a.decoration.x-x,a.decoration.y-y)-Math.hypot(b.decoration.x-x,b.decoration.y-y)).slice(0,20)){
     const tree={x:prop.decoration.x,y:prop.decoration.y};
     const mask=(p,ignoreDepth=false)=>propCoversHero(ignoreDepth?{...prop,depth:Infinity}:prop,s.project(p.x,p.y),depth(p));
     const treeSolid=!s.world.isWalkable(tree.x,tree.y);
     if(!treeSolid)continue;
     const anchor=s.project(tree.x,tree.y),find=(min,max,condition)=>{
      for(let dv=min;dv<=max;dv+=3)for(let du=-45;du<=45;du+=3){
       const point=s.unproject(anchor.x+du,anchor.y+dv);
       if(s.world.isWalkable(point.x,point.y)&&condition(point))return point;
      }
     };
     const behind=find(-78,-8,p=>mask(p)),front=find(-18,50,p=>depth(p)>=prop.depth&&mask(p,true));
     const outside=find(-82,100,p=>!mask(p,true));
     if(!behind||!front||!outside)continue;
     let touch;
     if(kind==='oak'){
      // Cross horizontally in SCREEN space with the real joystick. Choose
      // an entirely legal segment that enters and leaves projected canopy.
      for(let dv=-58;dv<=-8&&!touch;dv+=3){
       const points=Array.from({length:51},(_,i)=>s.unproject(anchor.x-125+i*5,anchor.y+dv));
       if(points.every(p=>s.world.isWalkable(p.x,p.y))&&!mask(points[0])&&points.some(p=>mask(p))&&!mask(points.at(-1)))
        touch={from:points[0],endX:anchor.x+115};
      }
      if(!touch)continue;
     }
     return {tree,behind,front,outside,treeSolid,touch};
    }
    throw Error('Could not locate valid front/behind poses for '+kind);
   },{region,x,y,kind});
   assert.equal(result.treeSolid,true);
   const {tree,front,behind,outside}=result;
   for(const [point,expected] of [[front,1],[behind,.24],[outside,1]]){
    await p.evaluate(async point=>{
     Object.assign(Auralis.game.scene.getScene('world').hero,point);
     await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    },point);
    await p.waitForFunction(opacityAt,{tree,expected});
    if(expected===.24&&process.env.AURALIS_CANOPY_SCREENSHOTS)
     await p.screenshot({path:`work/browser/canopy-${region}-${kind}.png`});
   }
   if(result.touch)touchTrial={...result.touch,tree};
   console.log('PASS',region,kind,'solid trunk; opaque in front; fades behind; restores beyond silhouette');
  }
  const session=await p.context().newCDPSession(p);
  await p.evaluate(({from})=>{
   const s=Auralis.game.scene.getScene('world');
   s.world.load({region:'forest',...from});
   s.hero.hp=s.hero.maxHp=100000;
   for(const m of s.monsters.monsters)m.stunUntil=s.playNow+60000;
  },touchTrial);
  const joy=await p.locator('#joy').boundingBox(),finger={id:1,x:joy.x+joy.width*.81,y:joy.y+joy.height*.5};
  const trace=p.evaluate(({tree,endX})=>new Promise((resolve,reject)=>{
   const s=Auralis.game.scene.getScene('world'),start=performance.now();let faded=false,saved=false;
   const tick=()=>{
    const point={x:s.hero.x,y:s.hero.y};
    if(!s.world.isWalkable(point.x,point.y))return reject(Error('Walked through a solid tree'));
    const prop=[...s.world.chunkWorld.activeCanopies].find(o=>o.decoration.x===tree.x&&o.decoration.y===tree.y);
    faded ||= prop?.image.alpha===.24;
    if(faded&&!saved)saved=point;
    if(s.project(point.x,point.y).x>endX)return resolve({faded,saved});
    if(performance.now()-start>7000)return reject(Error('Touch movement stalled: '+JSON.stringify(point)));
    requestAnimationFrame(tick);
   };
   tick();
  }),touchTrial);
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[finger]});
  let walked;
  try{walked=await trace;}finally{await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
  assert.equal(walked.faded,true);
  await p.waitForFunction(opacityAt,{tree:touchTrial.tree,expected:1});
  await p.addInitScript(saved=>{
   // Reopen a version-2 slot behind the canopy to check older saves,
   // without persisting or depending on any transient renderer state.
   const key='auralis_save_v2_slot_1',data=JSON.parse(localStorage.getItem(key));
   localStorage.setItem(key,JSON.stringify({...data,...saved,version:2,gold:391}));
  },walked.saved);
  await p.reload();
  await p.locator('[data-menu-action=continue]').tap();
  await p.locator('.slot-row').filter({hasText:'CanopyQA'}).locator('button.primary').tap();
  await p.waitForFunction(()=>Auralis.game.scene.getScene('world')?.world);
  const restored=await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world'),{x,y,gold}=s.hero;return {x,y,gold,walkable:s.world.isWalkable(x,y)};});
  assert.deepEqual(restored,{...walked.saved,gold:391,walkable:true});
  await p.waitForFunction(opacityAt,{tree:touchTrial.tree,expected:.24});
  assert.deepEqual(errors,[]);
  console.log('PASS actual Android held touch traverses canopy without collision changes; v2 save restores with exact position');
 }finally{await browser?.close();await host.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
