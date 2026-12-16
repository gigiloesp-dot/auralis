const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');
const {resumeGame}=require('./panelNavigation.cjs');

const selectors=['#attack','#skills .skill:nth-child(1)','#skills .skill:nth-child(2)',
 '#skills .skill:nth-child(3)','#skills .skill:nth-child(4)','#potions button:nth-child(1)','#potions button:nth-child(2)'];
const noOverlap=(a,b)=>a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top;
// CSS clips the five circular hit regions to their radii, even when the
// bounding boxes share a corner. Potions are checked as full rectangles.
const roundButtonsSeparate=(a,b)=>Math.hypot((a.left+a.right-b.left-b.right)/2,
 (a.top+a.bottom-b.top-b.bottom)/2)>=(a.width+b.width)/2;
(async()=>{
 const host=process.env.AURALIS_TEST_URL?null:await startServer();
 let browser;
 try{
  browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}});
  await p.goto(process.env.AURALIS_TEST_URL||host.url);
  await p.locator('[data-menu-action=new]').tap();
  await p.locator('.class-card').first().tap();
  await p.locator('#menu input').fill('HudLowQA');
  await p.getByRole('button',{name:'Начать приключение',exact:true}).tap();
  await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.hero?.name==='HudLowQA');
  await p.locator('#world-loading').waitFor({state:'hidden',timeout:60000});
  async function measure(legacy){
   return await p.evaluate(({selectors,legacy})=>{
    const action=document.querySelector('#actions');
    const rect=n=>JSON.parse(JSON.stringify(n.getBoundingClientRect()));
    const from={
     controls:selectors.map(s=>rect(document.querySelector(s))),
     joy:rect(document.querySelector('#joy')),
     bottom:parseFloat(getComputedStyle(action).bottom),
     height:document.documentElement.clientHeight,width:document.documentElement.clientWidth
    };
    action.style.bottom=legacy;
    const before=selectors.map(s=>rect(document.querySelector(s)));
    action.style.bottom='';
    return {from,before};
   },{selectors,legacy});
  }
  async function test(legacy,minDrop,label){
   const {from,before}=await measure(legacy);
   for(const [i,a] of from.controls.entries()){
    assert.equal(a.width,before[i].width,selectors[i]);
    assert.equal(a.height,before[i].height,selectors[i]);
    assert.ok(a.width>=44&&a.height>=44,selectors[i]+' tap target');
    assert.ok(a.top-before[i].top>=minDrop,selectors[i]+' did not move significantly down');
    assert.ok(a.left>=0&&a.right<=from.width&&a.top>=0&&a.bottom<=from.height-8,selectors[i]+' not inside safe bounds');
    assert.ok(noOverlap(a,from.joy),selectors[i]+' overlaps joystick');
    for(let j=0;j<i;j++)assert.ok(i<5?roundButtonsSeparate(a,from.controls[j]):noOverlap(a,from.controls[j]),selectors[i]+' overlaps '+selectors[j]);
   }
   console.log(label+': attack bottom '+legacy+' → '+from.bottom+'px, same seven hit targets');
  }
  await test('32px',18,'844×390');
  await p.setViewportSize({width:568,height:320});
  await test('25px',13,'568×320');
  await p.setViewportSize({width:1024,height:520});
  await test('46px',24,'1024×520');
  await p.setViewportSize({width:844,height:390});
  await p.locator('#pause-btn').tap();
  await p.locator('[data-pause-action=fullscreen]').tap();
  await p.waitForFunction(()=>document.fullscreenElement===document.documentElement);
  await resumeGame(p);
  assert.equal(await p.evaluate(()=>document.fullscreenElement===document.documentElement),true);
  await test('32px',18,'Fullscreen');
 }finally{await browser?.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
