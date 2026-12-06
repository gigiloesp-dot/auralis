const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions,root}=require('./browserHarness.cjs');

(async()=>{
 const external=process.env.AURALIS_URL,host=external?null:await startServer();
 let browser;
 try{
  browser=await chromium.launch(launchOptions);
  const page=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390}}),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(external||host.url);
  await page.locator('[data-menu-action=new]').tap();
  await page.locator('input').fill('ArenaCaveQA');
  await page.locator('.menu-content>button.primary').tap();
  await page.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.hero?.name==='ArenaCaveQA');
  const audit=await page.evaluate(()=>{
   const s=Auralis.game.scene.getScene('world');
   return ['forest','north','ancient','desert'].flatMap(region=>{
    s.world.load({region,x:2280,y:1220});
    return s.world.content.portals.filter(p=>p.toRegion==='arena').map(p=>[p.id,region,p.x,p.y,p.toX,p.toY]);
   });
  });
  assert.deepEqual(audit,[['arena-entry','forest',2280,1140,250,600]],'existing arena entrance only');
  for(const [language,label,button] of [['ru','Круг испытаний','Перейти'],['en','Circle of trials','Travel'],['es','Círculo de pruebas','Viajar']]){
   const state=await page.evaluate(language=>{
    const s=Auralis.game.scene.getScene('world');
    s.setLanguage(language);
    s.world.load({region:'forest',x:2280,y:1220});
    s.world.update();
    const world=s.world.chunkWorld,objects=[...world.chunks.values()].flatMap(c=>c.objects);
    const matches=objects.filter(o=>o.getData?.('arenaEntrance')==='arena-entry');
    const cave=matches[0];
    if(!cave)return null;
    const [image,label]=cave.list,p=s.project(2280,1140),context=image.texture.context;
    return {
     count:matches.length,shape:image.type,texture:image.texture.key,blue:[...context.getImageData(216,260,1,1).data],
     outside:[...context.getImageData(0,0,1,1).data],correctAnchor:cave.x===p.x&&cave.y===p.y,
     label:label.text,interactive:!!cave.input||!!image.input,buildingCollision:world.obstacles.some(o=>o.id==='arena-entry'),
     availableNear:s.world.portal?.id,walkable:s.world.isWalkable(2280,1140),dungeonMarker:cave.getData('dungeonEntrance')??null,
    };
   },language);
   assert.ok(state,'existing arena entrance chunk rendered');
   const {blue:[r,g,b,a],outside:[,,,alpha],...contract}=state;
   assert.deepEqual(contract,{count:1,shape:'Image',texture:'auralis-dungeon-cave-forest',correctAnchor:true,label,interactive:false,buildingCollision:false,availableNear:'arena-entry',walkable:true,dungeonMarker:null});
   assert.ok(b>145&&g>r+22&&b>r+38&&a===255&&alpha===0,'painted rock outline with a blue cave entrance');
   assert.equal(await page.locator('.world-travel').textContent(),button+' · '+label);
   if(language==='ru'&&process.env.AURALIS_ARENA_SCREENSHOT){
    const out=path.join(root,'work/browser');fs.mkdirSync(out,{recursive:true});
    await page.screenshot({path:path.join(out,'arena-cave-forest.png')});
   }
   await page.evaluate(()=>{
    const s=Auralis.game.scene.getScene('world');s.world.load({region:'forest',x:2420,y:1140});s.world.update();
   });
   await page.locator('.world-travel').waitFor({state:'hidden'});
   await page.evaluate(()=>{
    const s=Auralis.game.scene.getScene('world');s.world.load({region:'forest',x:2419,y:1140});s.world.update();
   });
   await page.locator('.world-travel').tap();
   await page.waitForFunction(()=>Auralis.game.scene.getScene('world').hero.region==='arena');
   assert.deepEqual(await page.evaluate(()=>{
    const s=Auralis.game.scene.getScene('world'),objects=[...s.world.chunkWorld.chunks.values()].flatMap(c=>c.objects);
    return {entry:[s.hero.x,s.hero.y],arrival:s.hero.returnLocation,exit:s.world.content.portals[0].id,
     caves:objects.filter(o=>o.getData?.('arenaEntrance')||o.getData?.('dungeonEntrance')).length};
   }),{entry:[250,600],arrival:{region:'forest',x:2280,y:1220},exit:'arena-exit',caves:0});
   await page.locator('.world-travel').tap();
   await page.waitForFunction(()=>Auralis.game.scene.getScene('world').hero.region==='forest');
   assert.deepEqual(await page.evaluate(()=>{
    const h=Auralis.game.scene.getScene('world').hero;return [h.x,h.y,h.returnLocation];
   }),[2280,1220,null]);
   console.log('PASS arena cave world render, original entry radius, touch travel/return',language);
  }
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();await host?.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
