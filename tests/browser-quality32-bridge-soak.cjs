const {publicBrowserTransport}=require('./publicBrowserTransport.cjs');
// Actual renderer/streaming lifecycles in software Chromium; no Android certification.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {execFileSync}=require('node:child_process'),{createHash}=require('node:crypto');
const {startServer,launchOptions,root}=require('./browserHarness.cjs');
const {startRoadHero}=require('./aur205BrowserHarness.cjs');
const publicUrl=process.env.AURALIS_QUALITY32_PUBLIC_URL,expectedSource=process.env.AURALIS_EXPECT_SOURCE;
if(publicUrl){
 assert.ok(publicUrl.startsWith('https://'),'Public bridge soak requires HTTPS');
 assert.match(expectedSource||'',/^[0-9a-f]{40}$/,'Public bridge soak requires exact AURALIS_EXPECT_SOURCE');
}
const out=path.resolve(process.env.AURALIS_QUALITY32_BRIDGE_SOAK_OUT||path.join(root,'work/quality32/bridge-soak'+(publicUrl?'-public':'')));
fs.mkdirSync(out,{recursive:true});

(async()=>{
 const host=publicUrl?{url:publicUrl,close:async()=>{}}:await startServer();let browser;
 const report={environment:'Fresh headless Chromium Linux844x390/touch; prepared positions, actual world.load/Graphics/tweens; no physical Android',url:publicUrl||null,warmCycles:2,steadyCycles:6,visits:[],cycles:[],errors:[]};
 const save=()=>fs.writeFileSync(path.join(out,'verification.json'),JSON.stringify(report,null,2)+'\n');
 try{
  if(!publicUrl){
   report.sourceCommit=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
   report.sourceSha256=Object.fromEntries(['js/world/regionalBridges.js','js/world/chunkGeometry.js','js/world/ChunkWorld.js','js/world/WorldRuntime.js','js/world/surface.js','js/world/aur205TrailData.js'].map(file=>[file,createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex')]));
  }
  browser=await chromium.launch({...launchOptions,...publicBrowserTransport(publicUrl)});
  const context=await browser.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true,...publicBrowserTransport(publicUrl)});
  const page=await context.newPage();page.setDefaultTimeout(45000);page.on('pageerror',error=>report.errors.push(error.message));
  async function publicBuild(){
   const response=await context.request.get(new URL('/build.json',host.url).href,{headers:{'Cache-Control':'no-cache'}});
   assert.ok(response.ok(),'Public build.json must load');const build=await response.json();assert.equal(build.sourceCommit,expectedSource);return build;
  }
  if(publicUrl){report.buildBefore=await publicBuild();report.sourceCommit=expectedSource;}
  await startRoadHero(page,host.url);
  const cdp=await context.newCDPSession(page);
  const routes=await page.evaluate(async()=>{
   const {getRegionContent}=await import('/js/world/regionContent.js'),{bridgeLayout}=await import('/js/world/regionalBridges.js'),routes=[];
   for(const region of ['forest','north','ancient','desert'])for(const b of bridgeLayout(getRegionContent(region)))routes.push({region,x:b.x,y:b.y,label:b.id,bridgeId:b.id});
   routes.push({region:'forest',...getRegionContent('forest').spawn,label:'forest-spawn'});return routes;
  });
  report.routes=routes;report.routeCount=routes.length;
  assert.ok(routes.length*8>=72,'Two warm and six steady cycles must exercise at least72 actual visits');
  assert.deepEqual([...new Set(routes.filter(r=>r.bridgeId).map(r=>r.region))].sort(),['ancient','desert','forest','north']);
  async function settle(){
   await page.waitForFunction(()=>{const s=Auralis.game.scene.getScene('world');return s.world.diagnostics.loadedChunks>0&&!s.load.isLoading()&&s.actorTextures.diagnostics.actorPending===0;});
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  }
  async function snapshot(){return page.evaluate(()=>{
   const s=Auralis.game.scene.getScene('world'),chunks=[...s.world.chunkWorld.chunks.values()],children=s.children.list,keys=s.textures.getTextureKeys(),bridge=o=>/-bridge-\d+-(deck|current|near-\d+|far-\d+)$/.test(o.name||'');
   const ownedBridge=chunks.flatMap(c=>c.objects).filter(bridge),sceneBridge=children.filter(bridge),ownedSet=new Set(ownedBridge),tweens=s.tweens.getTweens();
   const bridgeTweens=tweens.filter(t=>(t.targets||[]).some(bridge));
   return {region:s.hero.region,x:s.hero.x,y:s.hero.y,chunks:chunks.length,monsters:s.monsters.monsters.length,uniqueMonsterIds:new Set(s.monsters.monsters.map(m=>m.id)).size,
    chunkTextures:keys.filter(k=>k.startsWith('chunk-')).length,namedAtlases:keys.filter(k=>!k.startsWith('chunk-')&&!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(k)).sort(),uuidTextures:keys.filter(k=>/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(k)).length,
    sceneObjects:children.length,tweens:tweens.length,bridgeGraphics:sceneBridge.length,ownedBridgeNames:ownedBridge.map(o=>o.name).sort(),sceneBridgeNames:sceneBridge.map(o=>o.name).sort(),bridgeCurrents:sceneBridge.filter(o=>o.name.endsWith('-current')).length,bridgeTweens:bridgeTweens.length,
    orphanBridgeTweens:bridgeTweens.filter(t=>(t.targets||[]).some(o=>bridge(o)&&(!ownedSet.has(o)||o.scene!==s))).length,textureScratchReferences:Phaser.GameObjects.Graphics.TargetCamera.renderList.length};
  });}
  async function visit(point,cycle,record=true){
   const started=Date.now();await page.evaluate(point=>{const s=Auralis.game.scene.getScene('world');s.hero.hp=s.hero.maxHp=1000000;s.world.load({region:point.region,x:point.x,y:point.y});s.controls.reset();},point);
   await settle();const row=await snapshot();
   assert.ok(row.chunks>0&&row.chunks<60,'Loaded chunk bound '+JSON.stringify(row));assert.ok(row.monsters<100,'Monster bound');assert.equal(row.uniqueMonsterIds,row.monsters,'No duplicate monster identities');assert.equal(row.chunkTextures,row.chunks,'Exactly one live texture per streamed chunk');
   assert.deepEqual(row.sceneBridgeNames,row.ownedBridgeNames,'Only live chunk-owned bridge Graphics may remain in scene');assert.equal(new Set(row.sceneBridgeNames).size,row.sceneBridgeNames.length,'No duplicate bridge Graphics');
   assert.equal(row.orphanBridgeTweens,0,'Destroyed/unloaded bridges must not retain active tweens');assert.equal(row.bridgeTweens,row.bridgeCurrents,'Exactly one glint tween per live bridge current');assert.equal(row.textureScratchReferences,0,'Texture baking must release temporary Graphics');
   if(point.bridgeId)assert.ok(row.sceneBridgeNames.includes(point.bridgeId+'-deck'),'Visit must load actual named bridge deck');
   const result={cycle,label:point.label,...row,ms:Date.now()-started};if(record)report.visits.push(result);return result;
  }
  let baseline;
  for(let cycle=0;cycle<8;cycle++){
   for(const point of routes)await visit(point,cycle);
   await cdp.send('HeapProfiler.collectGarbage');const heap=await cdp.send('Runtime.getHeapUsage'),sample={cycle,phase:cycle<2?'warm':'steady',...await snapshot(),heapUsed:heap.usedSize};report.cycles.push(sample);
   assert.equal(sample.region,'forest');assert.equal(sample.bridgeGraphics,0,'Returning to forest spawn must release all bridge Graphics');assert.equal(sample.bridgeTweens,0,'Returning to forest spawn must release bridge tweens');
   if(cycle===1)baseline=sample;
   if(cycle>=2){
    assert.deepEqual(sample.namedAtlases,baseline.namedAtlases,'Named non-chunk atlases must plateau after warm-up');assert.ok(sample.uuidTextures<=baseline.uuidTextures+2,'Only bounded existing UUID textures may remain');
    assert.ok(sample.sceneObjects<=baseline.sceneObjects+10,'Scene objects must plateau at the same forest spawn');assert.ok(sample.tweens<=baseline.tweens+10,'Tweens must plateau at the same forest spawn');assert.ok(sample.heapUsed-baseline.heapUsed<16*1024*1024,'Post-GC retained JS growth must stay below16MiB');
   }
   save();console.log('PASS quality32 bridge cycle',JSON.stringify({cycle,phase:sample.phase,visits:report.visits.length,heapUsed:sample.heapUsed,sceneObjects:sample.sceneObjects,tweens:sample.tweens}));
  }
  report.totalVisits=report.visits.length;report.heapBefore=baseline.heapUsed;report.heapAfter=report.cycles.at(-1).heapUsed;report.heapGrowth=report.heapAfter-report.heapBefore;
  report.peakCounts=Object.fromEntries(['chunks','monsters','sceneObjects','bridgeGraphics','bridgeTweens','tweens'].map(key=>[key,Math.max(...report.visits.map(v=>v[key]))]));
  assert.ok(report.totalVisits>=72);assert.deepEqual(report.errors,[]);
  // Timing observations follow the retained-memory comparison. They are
  // software-renderer samples, not physical-device acceptance thresholds.
  report.frameSamples=[];
  for(const region of ['forest','north','ancient','desert']){
   const point=routes.find(p=>p.bridgeId&&p.region===region),visitState=await visit(point,'frame-sample',false);
   const timing=await page.evaluate(async()=>{
    const game=Auralis.game,delta=[];let renders=0;const onRender=()=>renders++;game.events.on('postrender',onRender);
    const started=performance.now();let last=started;
    try{for(let i=0;i<96;i++){await new Promise(requestAnimationFrame);const now=performance.now();delta.push(now-last);last=now;}}
    finally{game.events.off('postrender',onRender);}
    const elapsed=performance.now()-started,sorted=[...delta].sort((a,b)=>a-b);
    return {frames:delta.length,renderFps:renders*1000/elapsed,rafFps:1000/(delta.reduce((a,b)=>a+b,0)/delta.length),p95RafFrameMs:sorted[Math.floor(sorted.length*.95)]};
   });
   report.frameSamples.push({region,label:point.label,visit:visitState,...timing});
  }
  report.timingVisits=report.frameSamples.length;report.totalStreamingVisits=report.totalVisits+report.timingVisits;
  assert.deepEqual(report.errors,[]);
  if(publicUrl)report.buildAfter=await publicBuild();
  await page.screenshot({path:path.join(out,'last-bridge.jpg'),type:'jpeg',quality:80});report.ok=true;save();
  console.log('PASS quality32 bridge lifecycle soak',JSON.stringify({sourceCommit:report.sourceCommit,routeCount:report.routeCount,totalVisits:report.totalVisits,heapGrowth:report.heapGrowth,peakCounts:report.peakCounts}));
 }catch(error){report.failure=error.stack||error.message;save();throw error;}
 finally{await browser?.close();await host.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
