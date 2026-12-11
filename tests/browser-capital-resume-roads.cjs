const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer(),base=process.env.AURALIS_URL||host.url;
 const browser=await chromium.launch(launchOptions);
 try{
  const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const parts=[['forest',5250,5200,'ru'],['north',1500,1800,'en'],['ancient',1600,1800,'es'],['desert',1600,1800,'ru']];
  for(const [region,x,y,language] of parts){
   await page.goto(base);
   const name='Arrival_'+region; // game menu Continue accepts existing saved names
   const fixture=await page.evaluate(async({region,x,y,name,language})=>{
    const {CAPITAL_LOCATIONS}=await import('/js/world/capitalLocations.js');
    const spec=CAPITAL_LOCATIONS[region],Save=Auralis.Save;
    localStorage.setItem('auralis_language',language);
    localStorage.setItem(Save.key(1),JSON.stringify({version:3,name,region,x:x+313,y:y+26,level:33,xp:13579,gold:777,hp:423,mp:201,
     quests:{forestWolves:{state:'active',progress:2}},inventory:[{id:'returnScroll-'+spec.townId,rarity:'common',quantity:2}]}));
    return spec;
   },{region,x,y,name,language});
   await page.reload();
   await page.locator('[data-menu-action=continue]').tap();
   await page.locator('.slot-row').filter({hasText:name}).locator('button.primary').tap();
   await page.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.world,undefined,{timeout:90000});
   const save=await page.evaluate(()=>{
    const s=Auralis.game.scene.getScene('world'),h=s.hero,d=JSON.parse(localStorage.getItem(Auralis.Save.key(1)));
    return {x:h.x,y:h.y,version:d.capitalArrivalVersion,gold:d.gold,quest:d.quests.forestWolves.progress,qty:d.inventory[0]?.quantity,walkable:s.world.isWalkable(h.x,h.y)};
   });
   assert.deepEqual(save,{...fixture.center,version:1,gold:777,quest:2,qty:2,walkable:true});
   const locs=[fixture.approach.at(-1),region==='desert'?{x:1913,y:1826}:fixture.old];
   const draw=await page.evaluate(async()=>{
    const s=Auralis.game.scene.getScene('world'),c=s.regionContent;
    const {paintApprovedRoads}=await import('/js/world/render/RoadAppearance.js');
    // Simulate overlapping chunks crossing the reported kind of paved fork.
    const roads=[{width:86,from:{x:200,y:210},to:{x:900,y:385}},{width:72,from:{x:200,y:210},to:{x:480,y:900}},{width:36,secondary:true,from:{x:200,y:210},to:{x:370,y:0}}];
    function paint(x){
     const cv=document.createElement('canvas');cv.width=cv.height=512;const cx=cv.getContext('2d');
     if(!paintApprovedRoads(cx,s,c,{x,y:0,width:512,height:512},roads))throw Error('Missing road texture');
     return cx;
    }
    const a=paint(0),b=paint(170),A=a.getImageData(170,170,170,150).data,B=b.getImageData(0,170,170,150).data;
    let seam=0;for(let i=0;i<A.length;i+=4)if(Math.abs(A[i+3]-B[i+3])>1)seam++;
    return {seam,shoulder:a.getImageData(297,291,1,1).data[3],junction:a.getImageData(200,210,1,1).data[3]};
   });
   assert.ok(draw.seam<12,JSON.stringify(draw));assert.equal(draw.junction,255);assert.ok(draw.shoulder>45,JSON.stringify(draw));
   for(const [i,p] of locs.entries()){
    await page.evaluate(({region,p})=>Auralis.game.scene.getScene('world').world.load({region,...p}),{region,p});
    await page.waitForTimeout(420);
    if(process.env.AURALIS_ROAD_SHOTS)await page.screenshot({path:path.join(process.env.AURALIS_ROAD_SHOTS,region+'-'+i+'.png')});
   }
   console.log('PASS',region,language,'old save -> new capital, walks, preserve inventory / quest, raster fork and seam',draw);
  }
  await page.reload();await page.locator('[data-menu-action=continue]').tap();
  await page.locator('.slot-row').filter({hasText:'Arrival_desert'}).locator('button.primary').tap();
  await page.waitForFunction(()=>Auralis.game.scene.getScene('world')?.world,undefined,{timeout:90000});
  assert.deepEqual(await page.evaluate(()=>{const h=Auralis.game.scene.getScene('world').hero;return [h.x,h.y];}),[1913,1826]);
  assert.deepEqual(errors,[]);
  console.log('PASS regular second reload retains actual saved position');
 }finally{await browser.close();await host?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
