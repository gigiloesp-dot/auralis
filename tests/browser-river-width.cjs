const {chromium,devices}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {startServer,launchOptions,root}=require('./browserHarness.cjs');

(async()=>{
 const host=await startServer(),out=path.join(root,'work/river-width');fs.mkdirSync(out,{recursive:true});
 let browser;
 try{
  browser=await chromium.launch(launchOptions);
  const page=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390}}),errors=[],rows=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(process.env.AURALIS_QA_URL||host.url);
  await page.locator('[data-menu-action=new]').tap();
  await page.locator('input').fill('RiverQA');
  await page.locator('.menu-content>button.primary').tap();
  await page.waitForFunction(()=>Auralis.game.scene.getScene('world')?.world);
  const spots={forest:[3744,12000],north:[4832,14000],ancient:[3220,9240]};
  for(const [region,ys] of Object.entries(spots))for(const y of ys){
   const row=await page.evaluate(async({region,y})=>{
    const s=Auralis.game.scene.getScene('world'),{getRegionContent}=await import('/js/world/regionContent.js');
    const {channelHalfWidth,channelX}=await import('/js/world/regionalBridges.js');
    const c=getRegionContent(region),center=channelX(c,y),half=channelHalfWidth(c,y);
    s.world.load({region,x:center+half+104,y});s.hero.hp=s.hero.maxHp;
    for(const m of s.monsters.monsters)m.stunUntil=s.playNow+100000;
    const original={x:s.hero.x,y:s.hero.y};
    s.minimap.update();
    const zoomX=60+(center-original.x)/15;
    const data=s.minimap.context.getImageData(0,60,120,1).data;
    let bluePixels=0;
    for(let i=0;i<120;i++)if(data[i*4]===0x4b&&data[i*4+1]===0x8c&&data[i*4+2]===0xad&&Math.abs(i-zoomX)<15)bluePixels++;
    const blocked=s.world.isWalkable(center,y)===false;
    const bank=s.world.isWalkable(center+half+32,y);
    return {region,y,half,bluePixels,blocked,bank,original};
   },{region,y});
   assert.ok(row.blocked&&row.original.x>0,JSON.stringify(row));
   // Exact-color pixels omit the two antialiased banks. Require at least
   // five interior pixels (the old 48-unit river was only 3.2 pixels wide).
   assert.ok(row.bluePixels>=5&&Math.abs(row.bluePixels-2*row.half/15)<=3.2,'miniature bank width '+JSON.stringify(row));
   await page.screenshot({path:path.join(out,`${region}-${y}-world.png`)});
   await page.locator('#minimap').tap();
   const map=await page.evaluate(async({region,y})=>{
    const s=Auralis.game.scene.getScene('world'),{channelHalfWidth,channelX}=await import('/js/world/regionalBridges.js');
    const node=s.mapPanel.root.querySelector('[data-map-kind=river]'),sample=Math.round(y/40)*40;
    const points=node.getAttribute('points').split(' ').map(item=>item.split(',').map(Number)).filter(p=>p[1]===sample);
    return {sample,points,half:channelHalfWidth(s.regionContent,sample),center:channelX(s.regionContent,sample),region};
   },{region,y});
   assert.equal(map.points.length,2);
   assert.ok(Math.abs(map.points[0][0]-(map.center-map.half))<1e-6&&Math.abs(map.points[1][0]-(map.center+map.half))<1e-6);
   if(y===ys[0])await page.screenshot({path:path.join(out,`${region}-map.png`)});
   await page.keyboard.press('Escape');
   rows.push({...row,map});
  }
  // A v33 save just outside the original narrow bank is now in water.
  // Trigger the regular saved-game entry point and verify its safety recovery.
  const old=await page.evaluate(async()=>{
   const s=Auralis.game.scene.getScene('world'),{getRegionContent}=await import('/js/world/regionContent.js'),{channelX}=await import('/js/world/regionalBridges.js');
   const region='forest',y=3730,x=channelX(getRegionContent(region),y)+40;
   s.world.load({region,x:x+145,y});s.hero.x=x;s.hero.y=y;s.save();
   return {x,y,region};
  });
  await page.reload();await page.locator('[data-menu-action=continue]').tap();await page.locator('.slot-row').filter({hasText:'RiverQA'}).locator('button.primary').tap();
  await page.waitForFunction(()=>Auralis.game.scene.getScene('world')?.hero?.region==='forest');
  const recovered=await page.evaluate(()=>{const s=Auralis.game.scene.getScene('world'),{x,y,region}=s.hero;return {x,y,region,walkable:s.world.isWalkable(x,y)};});
  assert.ok(recovered.walkable&&recovered.region===old.region&&Math.hypot(recovered.x-old.x,recovered.y-old.y)>5&&Math.hypot(recovered.x-old.x,recovered.y-old.y)<180,JSON.stringify({old,recovered}));
  assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(out,'result.json'),JSON.stringify({rows,old,recovered},null,2));
  console.log('PASS six river reaches on three maps: landscape world, minimap pixels, full map banks and v33 save-position recovery');
 }finally{await browser?.close();await host.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
