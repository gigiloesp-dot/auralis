const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
(async()=>{
 const external=process.env.AURALIS_URL,host=external?null:await startServer();
 let browser;
 try{
  browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],...(process.env.AURALIS_PROXY?{proxy:{server:process.env.AURALIS_PROXY}}:{})});
  const context=await browser.newContext({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390},ignoreHTTPSErrors:true});
  if(process.env.AURALIS_LOCAL_CAMERA==='1')for(const path of ['js/input/CameraPinch.js','js/world/WorldScene.js'])await context.route('**/'+path,route=>route.fulfill({status:200,contentType:'text/javascript',body:readFileSync(join(__dirname,'..',path),'utf8')}));
  const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(external||host.url);
  await p.locator('[data-menu-action=new]').tap();
  await p.locator('input').fill('PinchQA');
  await p.locator('.menu-content>button.primary').tap();
  await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.cameraPinch&&document.querySelector('#world-loading')?.hidden,{},{timeout:55000});
  const touch=await context.newCDPSession(p);
  const send=(type,touchPoints=[])=>touch.send('Input.dispatchTouchEvent',{type,touchPoints});
  const state=()=>p.evaluate(()=>{const s=Auralis.game.scene.getScene('world');return {z:s.cameras.main.zoom,k:s.cameraPinch.scale,active:s.cameraPinch.active};});
  const finger=(id,x,y=182)=>({x,y,id}),a=finger(1,326),b=finger(2,506);
  assert.ok(await p.evaluate(([a,b])=>[a,b].every(t=>document.elementFromPoint(t.x,t.y)===Auralis.game.canvas),[a,b]));
  const initial=await state();
  await send('touchStart',[a,b]);
  await send('touchMove',[finger(1,263),finger(2,571)]);
  assert.ok((await state()).z>initial.z*1.5);
  await send('touchMove',[finger(1,382),finger(2,447)]);
  const close=await state();
  assert.ok(close.z<initial.z&&close.k===.85);
  await send('touchCancel');
  assert.equal((await state()).active,false);
  // A new gesture starts relative to the already chosen framing.
  await send('touchStart',[a,b]);
  await send('touchMove',[finger(1,270),finger(2,560)]);
  const renewed=await state();
  assert.ok(renewed.z>close.z);
  await send('touchEnd');
  assert.equal((await state()).active,false);
  // A HUD-origin finger remains under the joystick even when dragged out.
  const jr=await p.locator('#joy').boundingBox();
  const joystick=finger(1,jr.x+jr.width*.62,jr.y+jr.height*.5);
  await send('touchStart',[joystick]);
  await send('touchStart',[joystick,b]);
  await send('touchMove',[joystick,finger(2,620)]);
  assert.equal((await state()).z,renewed.z);
  assert.ok(await p.evaluate(()=>Math.hypot(...Object.values(Auralis.game.scene.getScene('world').axis))>.1));
  await send('touchEnd');
  await p.locator('#minimap').tap();
  await p.waitForFunction(()=>Auralis.game.scene.getScene('world').mapPanel.opened);
  await send('touchStart',[a,b]);
  await send('touchMove',[finger(1,263),finger(2,571)]);
  await send('touchEnd');
  assert.equal((await state()).z,renewed.z);
  assert.deepEqual(errors,[]);
  console.log('PASS real CDP pinch in/out, cancellation, joystick coexistence and map gating (Chromium mobile emulation)');
 }finally{await browser?.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
