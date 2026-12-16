const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');
(async()=>{
 const external=process.env.AURALIS_URL,host=external?null:await startServer();
 let browser;
 try{
  browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const context=await browser.newContext({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390},ignoreHTTPSErrors:true});
  const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(external||host.url);
  await p.locator('[data-menu-action=new]').tap();
  await p.locator('input').fill('MapFacingQA');
  await p.locator('.menu-content>button.primary').tap();
  await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.minimap&&document.querySelector('#world-loading')?.hidden,{},{timeout:55000});
  const touch=await context.newCDPSession(p),vectors=[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]];
  const send=(type,touchPoints=[])=>touch.send('Input.dispatchTouchEvent',{type,touchPoints});
  const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<.025,actual+' != '+expected);
  for(const [width,height] of [[844,390],[740,320],[915,412]]){
   await p.setViewportSize({width,height});
   for(const [x,y] of vectors){
    const jr=await p.locator('#joy').boundingBox();
    assert.ok(jr);
    const finger={id:1,x:jr.x+jr.width/2+x*jr.width*.17,y:jr.y+jr.height/2+y*jr.height*.17};
    await send('touchStart',[finger]);
    await p.waitForFunction(async ([x,y])=>{
     const {projectAngle}=await import('/js/world/projection.js');
     const s=Auralis.game.scene.getScene('world'),a=projectAngle(s.facing),len=Math.hypot(x,y);
     return Math.abs(Math.cos(a)-x/len)<.025&&Math.abs(Math.sin(a)-y/len)<.025;
    },[x,y],{timeout:5000});
    await send('touchEnd');
    await p.locator('#minimap').tap();
    const [mini,full,miniStep,fullStep]=await p.evaluate(async()=>{
     const s=Auralis.game.scene.getScene('world'),{canvas,context}=s.minimap,rotate=context.rotate;
     let draw;
     context.rotate=function(...args){
      Reflect.apply(rotate,this,args);
      const {a,b}=this.getTransform();draw=[a*canvas.clientWidth/canvas.width,b*canvas.clientHeight/canvas.height];
     };
     try{s.minimap.update();}finally{context.rotate=rotate;}

     const {a,b}=s.mapPanel.player.getScreenCTM(),{minimapPoint}=await import('/js/ui/Minimap.js'),{point}=s.mapPanel.projection;
     const h=s.hero,d={x:h.x+Math.cos(s.facing)*100,y:h.y+Math.sin(s.facing)*100};
     const m=minimapPoint(d,h,canvas.clientWidth/canvas.clientHeight),from=point(h),to=point(d);
     return [draw,[a,b],[(m.x-60)*canvas.clientWidth,(m.y-60)*canvas.clientHeight],[to.x-from.x,to.y-from.y]];

    });
    const target=Math.hypot(x,y);
    for(const [dx,dy] of [mini,full,miniStep,fullStep]){const n=Math.hypot(dx,dy);close(dx/n,x/target);close(dy/n,y/target);}
    await p.locator('.world-map header button').tap();
   }
   console.log('PASS matching map/canvas bearings for all eight actual joystick directions:',width,height);
  }
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
