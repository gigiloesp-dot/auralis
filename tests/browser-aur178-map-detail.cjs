const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');

(async()=>{
 const host=await startServer();
 let browser;
 try{
  browser=await chromium.launch(launchOptions);
  const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto(host.url);
  await page.locator('[data-menu-action=new]').tap();
  await page.locator('input').fill('RouteMapQA');
  await page.locator('.menu-content>button.primary').tap();
  await page.waitForFunction(()=>Auralis.game.scene.getScene('world')?.world);
  for(const [language,region] of [['ru','north'],['en','ancient'],['es','desert'],['en','forest']]){
   const expected=await page.evaluate(async({language,region})=>{
    const scene=Auralis.game.scene.getScene('world');
    const {getRegionContent}=await import('/js/world/regionContent.js');
    const {currentMapArea,mapAreaLabels,mapName}=await import('/js/world/mapPresentation.js');
    scene.closePanels();
    scene.setLanguage(language);
    const content=getRegionContent(region),home=content.receivers.find(r=>r.home);
    scene.world.load({region,x:home.x,y:home.y});
    const ctx=scene.minimap.context,strokes=[],oldStroke=ctx.stroke;
    ctx.stroke=function(...args){strokes.push(this.strokeStyle);return oldStroke.apply(this,args);};
    try{scene.minimap.update();}finally{ctx.stroke=oldStroke;}
    const {x,y}=scene.hero;
    return {x,y,strokes,area:currentMapArea(content,scene.hero,language),areaNames:mapAreaLabels(content).map(a=>mapName(a,language)),receiverIds:content.receivers.map(r=>r.id)};
   },{language,region});
   assert.ok(expected.strokes.includes('#ffe1a0'),region+' visible primary road stroke');
   if(region!=='forest')assert.ok(expected.strokes.includes('#d5bb86'),region+' visible trail stroke');
   assert.ok(expected.strokes.includes('#8ad5c2'),region+' actual local receiver icon stroke');
   assert.ok(expected.strokes.includes('#072e3c'),region+' centered player arrow outline');
   assert.equal(await page.locator('#minimap').getAttribute('data-area'),expected.area);
   await page.locator('#minimap').tap();
   const map=page.locator('.world-map'),player=map.locator('[data-map-kind=player]');
   assert.equal(Number(await player.getAttribute('data-world-x')),expected.x);
   assert.equal(Number(await player.getAttribute('data-world-y')),expected.y);
   const main=map.locator('[data-map-kind=road][data-road-access=false]').first();
   const trail=map.locator('[data-map-kind=road][data-road-access=true]').first();
   assert.notEqual(await main.getAttribute('stroke'),await trail.getAttribute('stroke'));
   const labels=await map.locator('[data-map-kind=area]').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('aria-label')));
   assert.deepEqual(labels,expected.areaNames);
   const receiverIds=await map.locator('[data-map-kind=receiver]').evaluateAll(nodes=>nodes.map(n=>n.dataset.mapId));
   assert.deepEqual(receiverIds,expected.receiverIds);
   console.log('PASS AUR-178',language,region,'rendered exact player point, localized areas, roads/trails and existing arrivals');
  }
  for(const [language,region,id,x,y,legend] of [
   ['ru','forest','forest-bridge-2',6917,9750,'Мост'],
   ['en','ancient','ancient-bridge-2',8720,2300,'Bridge'],
   ['es','ancient','ancient-bridge-2',8720,2300,'Puente']
  ]){
   const drawn=await page.evaluate(({language,region,x,y})=>{
    const scene=Auralis.game.scene.getScene('world');
    scene.closePanels();
    scene.setLanguage(language);
    scene.world.load({region,x,y});
    const ctx=scene.minimap.context,stroke=ctx.stroke;
    let marked=false;
    ctx.stroke=function(...args){if(this.strokeStyle==='#ffdf9f')marked=true;return stroke.apply(this,args);};
    try{scene.minimap.update();}finally{ctx.stroke=stroke;}
    return marked;
   },{language,region,x,y});
   assert.equal(drawn,true,id+' drawn onto minimap');
   await page.locator('#minimap').tap();
   assert.equal(await page.locator('.world-map [data-map-crossing="'+id+'"]').count(),1);
   await page.locator('.map-legend summary').tap();
   assert.ok((await page.locator('[data-legend-kind=bridge]').innerText()).includes(legend));
   await page.locator('.map-legend summary').tap();
  }
  const moved=await page.evaluate(()=>{
   const scene=Auralis.game.scene.getScene('world');
   scene.hero.x+=27;scene.hero.y+=19;scene.facing=.6;
   scene.save();
   return{x:scene.hero.x,y:scene.hero.y};
  });
  const marker=page.locator('.world-map [data-map-kind=player]');
  await page.waitForFunction(({x,y})=>{
   const player=document.querySelector('.world-map [data-map-kind=player]');
   return Number(player?.dataset.worldX)===x&&Number(player?.dataset.worldY)===y;
  },moved);
  await page.reload();
  await page.locator('[data-menu-action=continue]').tap();
  await page.locator('.slot-row').filter({hasText:'RouteMapQA'}).locator('button.primary').tap();
  await page.waitForFunction(()=>Auralis.game.scene.getScene('world')?.world);
  await page.locator('#minimap').tap();
  assert.equal(Number(await marker.getAttribute('data-world-x')),moved.x);
  assert.equal(Number(await marker.getAttribute('data-world-y')),moved.y);
  assert.deepEqual(errors,[]);
  console.log('PASS AUR-178 live marker movement and save/reload');
 }finally{await browser?.close();await host.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
