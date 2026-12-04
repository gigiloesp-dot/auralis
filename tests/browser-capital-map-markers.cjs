const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
const cities=[
 ['forest','riverhaven',8260,12800,['Речная гавань','Riverhaven','Puerto del río']],
 ['north','frostford',14580,17000,['Морозный брод','Frostford','Vado helado']],
 ['ancient','dawncamp',7870,13300,['Лагерь рассвета','Dawn camp','Campamento del alba']],
 ['desert','caravanOasis',1780,9700,['Караванный оазис','Caravan oasis','Oasis de caravanas']]
];
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 let browser;
 try{
  browser=await chromium.launch(launchOptions);
  for(const [index,[lang,w,h,prefix]] of [['ru',740,320,'Главный город'],['en',844,390,'Main city'],['es',640,276,'Ciudad principal']].entries()){
   const c=await browser.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true}),p=await c.newPage(),errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   await p.goto(process.env.AURALIS_URL||host.url);
   await p.locator('[data-menu-action=new]').tap();await p.locator('input').fill('CapitalMarkerQA');await p.locator('.menu-content>button.primary').tap();
   await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.world,undefined,{timeout:90000});
   for(const [region,id,x,y,names] of cities){
    await p.evaluate(async ([region,lang])=>{
     const s=Auralis.game.scene.getScene('world'),{getRegionContent}=await import('/js/world/regionContent.js'); s.setLanguage(lang);s.world.load({region,...getRegionContent(region).spawn});
    },[region,lang]);
    await p.locator('#minimap').tap();
    const map=p.locator('.world-map'),fort=map.locator('[data-capital-marker='+id+']'),name=map.locator('[data-capital-label='+id+']'),anchor=map.locator('[data-map-kind=town][data-map-id='+id+']');
    assert.equal(await map.locator('[data-capital-marker]').count(),1);
    assert.equal(await map.locator('[data-capital-label]').count(),1);
    assert.equal(await fort.getAttribute('aria-label'),prefix+': '+names[index]);
    assert.equal(await name.textContent(),names[index]);
    assert.equal(await anchor.getAttribute('data-world-x'),String(x));
    assert.equal(await anchor.getAttribute('data-world-y'),String(y));
    const b=await name.boundingBox();assert.ok(b&&b.x>=0&&b.y>=0&&b.x+b.width<=w&&b.y+b.height<=h,JSON.stringify(b));
    await map.locator('.map-legend summary').tap();
    assert.match(await map.locator('[data-legend-kind=capital]').innerText(),new RegExp(prefix));
    await map.locator('header button').tap();
   }
   assert.deepEqual(errors,[]);
   console.log('PASS all four actual rendered capital markers and localized labels',lang,w,h);
   await c.close();
  }
 }finally{await browser?.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
