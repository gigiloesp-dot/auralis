const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const {startServer,launchOptions,root,pulseJoystick}=require('./browserHarness.cjs');
(async()=>{const server=await startServer(),out=path.join(root,'work/approved-roads');fs.mkdirSync(out,{recursive:true});
let browser;
try{
 browser=await chromium.launch(launchOptions);
 const ctx=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true}),page=await ctx.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await require('./aur205BrowserHarness.cjs').startRoadHero(page,server.url);
 const cdp=await ctx.newCDPSession(page),records=[];
 for(const region of ['forest','north','ancient','desert']){
  const cases=await page.evaluate(async region=>{
   const s=Auralis.game.scene.getScene('world');
   const {getRegionContent}=await import('/js/world/regionContent.js');
   const {regionRoads,worldWalkable,distanceToSegment}=await import('/js/world/chunkGeometry.js');
   const {bridgeLayout,bridgePoint}=await import('/js/world/regionalBridges.js');
   const {ROAD_ART_KEY,paintApprovedRoads,isTrail}=await import('/js/world/render/RoadAppearance.js');
   const c=getRegionContent(region),roads=regionRoads(c),main=roads.filter(r=>!isTrail(r)),spur=roads.filter(r=>isTrail(r));
   const candidates=spur.filter(r=>r.goalKind==='camp').flatMap(r=>[r.from,r.to].filter(a=>
    worldWalkable(c,a.x,a.y)&&main.some(m=>{
     const dx=r.to.x-r.from.x,dy=r.to.y-r.from.y,mx=m.to.x-m.from.x,my=m.to.y-m.from.y;
     return distanceToSegment(a,m.from,m.to)<10&&Math.abs(dx*my-dy*mx)>.36*Math.hypot(dx,dy)*Math.hypot(mx,my);
    })));
   candidates.sort((a,b)=>Math.hypot(a.x-c.spawn.x,a.y-c.spawn.y)-Math.hypot(b.x-c.spawn.x,b.y-c.spawn.y));
   const pick=candidates[0];
   if(!pick)throw Error('Missing junction '+region);
   const bridge=bridgeLayout(c).find(b=>worldWalkable(c,b.x,b.y));
   if(!bridge)throw Error('Missing bridge '+region);
   if(!s.textures.exists(ROAD_ART_KEY))throw Error('Missing approved swatches');
   // Rasterize the same road-and-branch union from two chunk origins. Interior
   // shared pixels must have identical RGB and alpha after independent bakes.
   const custom=[{width:80,from:{x:0,y:180},to:{x:800,y:180}},{width:36,secondary:true,from:{x:300,y:180},to:{x:355,y:330}}];
   const draw=(x,shoulder=false)=>{
    const z=document.createElement('canvas');z.width=z.height=512;const cc=z.getContext('2d');
    if(!paintApprovedRoads(cc,s,c,{x,y:0,width:512,height:512},custom))throw Error('Terrain paint fallback used');
    return shoulder?cc.getImageData(327-x,228,1,1).data[3]:cc.getImageData(280-x,159,80,40).data;
   },a=draw(0),b=draw(256);
   let different=0,painted=0;for(let i=0;i<a.length;i+=4){if(a[i+3]===255)painted++;if([0,1,2,3].some(j=>a[i+j]!==b[i+j]))different++;}
   return {shoulder:draw(0,true),pick,bridge:bridgePoint(bridge,0),deckStart:bridgePoint(bridge,-8),deckEnd:bridgePoint(bridge,8),different,painted};
  },region);
  assert.ok(cases.shoulder>90,region+' convex wash softens the branch mouth beyond the old crossing strips');
  assert.equal(cases.different,0,region+' world-aligned painting at cross-chunk overlap');
  assert.equal(cases.painted,3200,region+' solid connection without cracks');
  for(const [label,p] of [['junction',cases.pick],['bridge',cases.bridge]]){
   await page.evaluate(({region,p})=>{const s=Auralis.game.scene.getScene('world');s.world.load({region,...p});s.hero.hp=s.hero.maxHp=1000000;},{region,p});
   await page.waitForFunction(({p,region})=>{const s=Auralis.game.scene.getScene('world');return s.hero.region===region&&Math.hypot(s.hero.x-p.x,s.hero.y-p.y)<2&&s.world.diagnostics.loadedChunks>0;},{p,region});
   await page.waitForTimeout(500);
   await page.screenshot({path:path.join(out,region+'-'+label+'.png')});
  }
  const mapProof=await page.evaluate(async()=>{
   const s=Auralis.game.scene.getScene('world'),panel=s.mapPanel;
   const {regionRoads}=await import('/js/world/chunkGeometry.js');
   const {roadDisplayWidth}=await import('/js/world/render/RoadCurves.js');
   panel.show();
   try{
    const drawn=[...panel.svg.querySelectorAll('[data-map-kind=road]')],roads=regionRoads(s.regionContent),min=.65/panel.scales.sx;
    return {roads:roads.length,drawn:drawn.length,main:roads.filter(r=>!r.secondary&&!r.accessTrail).length,
     wrong:roads.filter((r,i)=>!drawn[i]||Math.abs(+drawn[i].getAttribute('stroke-width')-Math.max(min,roadDisplayWidth(r)))>1e-8).length};
   }finally{panel.close();}
  });
  assert.equal(mapProof.drawn,mapProof.roads,region+' map preserves the connected network');
  assert.equal(mapProof.wrong,0,region+' map uses the widened road and trail widths');
  const joy=await page.locator('#joy').boundingBox();
  await pulseJoystick(page,cdp,{x:joy.x+joy.width/2,y:joy.y+joy.height/2},{x:0,y:0},joy.width,cases.deckEnd.x-cases.deckStart.x,cases.deckEnd.y-cases.deckStart.y);
  assert.ok(await page.evaluate(()=>{const s=Auralis.game.scene.getScene('world');return s.world.isWalkable(s.hero.x,s.hero.y);}));
  records.push({region,...cases});console.log('PASS '+region);
 }
 assert.deepEqual(errors,[]);
 fs.writeFileSync(path.join(out,'verification.json'),JSON.stringify(records,null,2));
}finally{await browser?.close();await server.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
