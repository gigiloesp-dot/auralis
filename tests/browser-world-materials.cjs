const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');

(async()=>{
 const external=process.env.AURALIS_URL,host=external?null:await startServer();
 let browser;
 try{
  browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const context=await browser.newContext({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.goto(external||host.url);
  await page.locator('[data-menu-action=new]').tap();
  await page.locator('input').fill('MaterialArtQA');
  await page.locator('.menu-content>button.primary').tap();
  await page.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.npcPanel&&document.querySelector('#world-loading')?.hidden,undefined,{timeout:55000});
  const drawn=await page.evaluate(()=>{
   const s=Auralis.game.scene.getScene('world'),texture=s.textures.get('world-material-props-v1'),source=texture.getSourceImage(),ctx=source.getContext('2d');
   const rects=['cliff','ice','ruin1','ruin2'].map(kind=>{
    const f=texture.get(kind),imageData=ctx.getImageData(f.cutX,f.cutY,f.cutWidth,f.cutHeight).data,colors=new Set();let opaque=0;
    for(let i=0;i<imageData.length;i+=4)if(imageData[i+3]>230){opaque++;colors.add((imageData[i]<<16)+(imageData[i+1]<<8)+imageData[i+2]);}
    return {kind,width:f.cutWidth,height:f.cutHeight,opaque,colors:colors.size};
   });
   const board=document.createElement('section');board.id='world-material-board';
   board.style.cssText='position:fixed;inset:0;display:grid;place-items:center;z-index:10000;background:#3c4748';
   const preview=document.createElement('canvas'),p=preview.getContext('2d');
   preview.width=768;preview.height=276;preview.style.cssText='width:min(95vw,768px);height:auto';board.append(preview);
   p.fillStyle='#80959a';p.fillRect(0,0,768,276);p.imageSmoothingQuality='high';
   rects.forEach(({kind},i)=>{const f=texture.get(kind);p.drawImage(source,f.cutX,f.cutY,f.cutWidth,f.cutHeight,i*192,0,192,211);p.font='600 17px sans-serif';p.fillStyle='#16232a';p.textAlign='center';p.fillText(kind,i*192+96,243);});
   document.body.append(board);
   return rects;
  });
  assert.equal(drawn.length,4);
  assert.ok(drawn.every(p=>p.width===320&&p.height===352&&p.opaque>16000&&p.colors>160),JSON.stringify(drawn));
  const output=process.env.AURALIS_WORLD_MATERIAL_BOARD;
  if(output)await page.locator('#world-material-board').screenshot({path:output});
  await page.evaluate(()=>document.getElementById('world-material-board').remove());
  // Native atlas remains resident when reconstructing the scenery mid-game.
  const alive=await page.evaluate(()=>{
   const s=Auralis.game.scene.getScene('world'),texture=s.textures.get('world-material-props-v1');s.world.load({region:'north',x:13102,y:16955});return s.textures.get('world-material-props-v1')===texture;
  });
  assert.equal(alive,true);
  // Every generated opponent theme should reach a real eight-direction atlas.
  // Leave their health, level rule and combat paths unchanged.
  for(const [level,type] of [[5,'forestRaider'],[15,'bear'],[28,'frostGolem'],[40,'ancientSentinel']]){
   const before=await page.evaluate(level=>{
    const s=Auralis.game.scene.getScene('world'),clock=s.playNow;
    s.hero.level=level;s.hero.hp=s.hero.maxHp=100000;
    s.world.load({region:'arena',x:750,y:600});
    return {clock};
   },level);
   await page.waitForFunction(({level,type,clock})=>{
    const s=Auralis.game.scene.getScene('world'),m=s.monsters.monsters.find(a=>a.id==='trial-'+level),camera=s.cameras.main;
    return s.playNow>clock&&m?.type===type&&m.paintedActive&&m.painted.currentFrame&&camera.worldView.width>0;
   },{level,type,clock:before.clock},{timeout:20000});
   const arena=await page.evaluate(({level,type})=>{
    const s=Auralis.game.scene.getScene('world'),m=s.monsters.monsters.find(a=>a.id==='trial-'+level);
    const poseNames=s.textures.get(m.painted.entry.key).getFrameNames();
    return {region:s.hero.region,scaling:m.kind.visualScale,allDirections:['e','se','s','sw','w','nw','n','ne'].every(d=>poseNames.includes('idle/'+d)),oldPlaceholder:m.body.motionParts!==null};
   },{level,type});
   assert.deepEqual(arena,{region:'arena',scaling:1.45,allDirections:true,oldPlaceholder:false},type);
  }
  console.log('PASS arena has loaded directional painted sprites for all four opponent types, active camera and simulation clock');
  assert.deepEqual(errors,[]);
  console.log('PASS actual 2× Phaser prop atlas: four distinct material frames, native pixels and safe streamed reuse',drawn);
 }finally{await browser?.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
