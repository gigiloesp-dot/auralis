const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions,root}=require('./browserHarness.cjs');
(async()=>{
 const external=process.env.AURALIS_URL;
 const host=external?null:await startServer();
 const out=path.join(root,'work/terrain-browser');fs.mkdirSync(out,{recursive:true});
 let browser;
 try{
  browser=await chromium.launch(launchOptions);
  const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(external||host.url);
  await p.locator('[data-menu-action=new]').tap();
  await p.locator('input').fill('TerrainQA');
  await p.locator('.menu-content>button.primary').tap();
  await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.world);
  for(const id of ['forest','north','ancient','desert']){
   const nodes=await p.evaluate(async region=>{
    const {getRegionContent}=await import('/js/world/regionContent.js');
    const {terrainMaterialSample,terrainAtlasAvailable}=await import('/js/world/render/TerrainSurfaceArt.js');
    const {worldWalkable,regionRoads,distanceToSegment}=await import('/js/world/chunkGeometry.js');
    const scene=Auralis.game.scene.getScene('world'),c=getRegionContent(region),nodes=[],roads=regionRoads(c);
    if(!terrainAtlasAvailable(scene,c))throw Error('Missing ground atlas for '+region);
    for(const k of [0,1]){
     let best=null,score=0;
     for(let y=450;y<c.height-430;y+=310)for(let x=450;x<c.width-430;x+=310){
      const m=terrainMaterialSample(c,x,y),s=m.weights[k];
      if(s<=score||s<.44||nodes.some(n=>Math.hypot(n.x-x,n.y-y)<650))continue;
      if(roads.some(r=>distanceToSegment({x,y},r.from,r.to)<r.width/2+85)||!worldWalkable(c,x,y,18))continue;
      best={x,y,region,weight:s};score=s;
     }
     if(!best)throw Error('No safe off-road sample for '+region+'/'+k);
     nodes.push(best);
    }
    return nodes;
   },id);
   for(const [index,n] of nodes.entries()){
    await p.evaluate(n=>{const s=Auralis.game.scene.getScene('world');s.world.load(n);s.hero.hp=s.hero.maxHp;},n);
    await p.waitForFunction(n=>{const s=Auralis.game.scene.getScene('world');return s.hero.region===n.region&&Math.hypot(s.hero.x-n.x,s.hero.y-n.y)<.01&&s.world.diagnostics.loadedChunks>=4;},n);
    await p.waitForTimeout(600);
    await p.screenshot({path:path.join(out,id+'-'+index+'.png')});
   }
   console.log(id,nodes);
  }
  assert.deepEqual(errors,[]);
  console.log('PASS 8 off-road terrain previews across four maps; all atlases loaded in Android landscape');
 }finally{await browser?.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
