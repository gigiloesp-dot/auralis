const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const {launchOptions,startServer,root}=require('./browserHarness.cjs');
(async()=>{
 const external=process.env.AURALIS_URL,host=external?null:await startServer();
 let browser;
 try{
  browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true}),errors=[];
  p.on('pageerror',err=>errors.push(err.message));
  await p.goto(external||host.url);
  await p.locator('[data-menu-action=new]').tap();
  await p.locator('input').fill('AtlasQA');
  await p.locator('.menu-content>button.primary').tap();
  await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.world,{},{timeout:55000});
  const out=process.env.ATLAS_OUT||path.join(root,'work','world-atlas');fs.mkdirSync(out,{recursive:true});
  for(const id of ['forest','north','ancient','desert']){
   const expected=await p.evaluate(async id=>{
    const s=Auralis.game.scene.getScene('world'),{getRegionContent}=await import('/js/world/regionContent.js'),{mapPlaces}=await import('/js/world/mapPresentation.js');
    const c=getRegionContent(id);s.world.load({region:id,...c.spawn});
    return mapPlaces(s.regionContent,s.hero).map(q=>[q.id,q.mapKind,q.x,q.y]);
   },id);
   await p.locator('#minimap').tap();
   await p.waitForSelector('.region-map-art[data-ready=true]');
   assert.equal(await p.locator('.world-map').getAttribute('data-atlas-region'),id);
   assert.equal(await p.locator('svg .atlas-compass').count(),1);
   const actual=await p.locator('.world-map circle[data-map-id]').evaluateAll(nodes=>nodes.map(q=>[q.dataset.mapId,q.dataset.mapKind,Number(q.dataset.worldX),Number(q.dataset.worldY)]));
   assert.deepEqual(actual,expected);
   await p.screenshot({path:path.join(out,id+'.png')});
   const dungeon=p.locator('.world-map [data-dungeon-pin]').first();
   if(await dungeon.count()){
    await dungeon.tap();
    assert.equal(await dungeon.getAttribute('aria-pressed'),'true');
    assert.match(await p.locator('.map-dungeon-info').innerText(),/Уровень входа/);
   }
   await p.locator('.world-map header button').tap();
   assert.equal(await p.locator('.world-map').isVisible(),false);
   console.log('PASS mobile world atlas: '+id);
  }
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
