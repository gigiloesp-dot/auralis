const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
const dense=process.argv.includes('--dense'),cycles=dense?1:3;

// Measure the engine's full render/update lifecycle with deterministic load
// fixtures. This is Chromium landscape/touch, not physical-device FPS.
(async()=>{
 const host=await startServer();
 let browser;
 try{
  browser=await chromium.launch(launchOptions);
  const context=await browser.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
  const p=await context.newPage(),errors=[];
  p.on('pageerror',err=>errors.push(err.message));
  await p.addInitScript(()=>{const t=Date.now();Date.now=()=>t;});
  await p.goto(host.url);
  await p.locator('[data-menu-action=new]').tap();
  await p.locator('input').fill('WorldStress');
  await p.locator('.menu-content>button.primary').tap();
  await p.waitForFunction(()=>Auralis.game.scene.getScene('world')?.world);
  const cdp=await context.newCDPSession(p);
  const routes=await p.evaluate(async()=>{
   const {getRegionContent}=await import('/js/world/regionContent.js');
   const {worldWalkable}=await import('/js/world/chunkGeometry.js');
   const s=Auralis.game.scene.getScene('world');
   s.hero.level=56;s.hero.maxHp=s.hero.hp=1000000;s.hero.classId='archer';
   return ['forest','north','ancient','desert'].flatMap(region=>{
    const c=getRegionContent(region);
    const nearby=(point,npcs,r)=>npcs.filter(q=>Math.hypot(point.x-q.x,point.y-q.y)<r).length;
    const town=[...c.towns].sort((a,b)=>nearby(b,c.npcs,320)-nearby(a,c.npcs,320))[0];
    const cluster=c.camps.map(camp=>[camp,c.camps.filter(other=>other!==camp).map(other=>Math.hypot(other.x-camp.x,other.y-camp.y)).sort((a,b)=>a-b)[0]]).sort((a,b)=>a[1]-b[1]);
    const [camp]=cluster.find(([q])=>worldWalkable(c,q.x+75,q.y+15));
    return [{region,kind:'town',x:town.x,y:town.y},{region,kind:'camp',x:camp.x+75,y:camp.y+15}];
   });
  });
  const settle=()=>p.waitForFunction(()=>{
   const s=Auralis.game.scene.getScene('world');
   return !s.load.isLoading()&&s.actorTextures.diagnostics.actorPending===0;
  },null,{timeout:35000});
  const rows=[];
  const snapshots=[];
  for(let cycle=0;cycle<cycles;cycle++){
   for(const route of routes){
    const row=await p.evaluate(async ({route,dense})=>{
     const s=Auralis.game.scene.getScene('world');
     const {createGroundDrops}=await import('/js/loot/groundLoot.js');
     s.world.load(route);const h=s.hero,ms=s.monsters;
     const renderFrames=async n=>{for(let i=0;i<n;i++)await new Promise(requestAnimationFrame);};
     await renderFrames(2);
     if(dense&&route.kind==='camp'){
      // Add only to the fixture's live stream, so teardown still belongs to
      // the engine. Neither authored camp data nor a real save is modified.
      const source=ms.stream.descriptors.find(d=>Math.hypot(d.x-h.x,d.y-h.y)<220&&!d.bossType);
      if(!source)throw Error('No local descriptor for density fixture');
      const points=[];
      for(let y=-180;y<=180;y+=42)for(let x=-180;x<=180;x+=42){
       const p={x:h.x+x,y:h.y+y};
       if(Math.hypot(x,y)>55&&Math.hypot(x,y)<225&&s.world.isWalkable(p.x,p.y,18))points.push(p);
      }
      if(points.length<24)throw Error('Could not fit dense local fixture');
      for(const [i,p]of points.slice(0,24).entries()){
       const d={...source,...p,id:'stress-dense-'+route.region+'-'+i,campX:h.x,campY:h.y,campRadius:230};
       const key=Math.floor(p.x/512)+','+Math.floor(p.y/512);
       if(!ms.stream.cells.has(key))ms.stream.cells.set(key,[]);
       ms.stream.cells.get(key).push(d);
      }
      ms.stream.update();await renderFrames(2);
     }
     if(!Object.values(h.worldState.groundLoot.drops).some(d=>d.region===route.region&&Math.hypot(d.x-h.x,d.y-h.y)<120)){
      const drops=Array.from({length:18},(_,i)=>({id:['rustySword','helmet_0','wolfFang'][i%3],rarity:'rare',quantity:1}));
      const created=createGroundDrops(h,{id:route.region+route.kind,key:route.region+route.kind,x:h.x,y:h.y},drops,Date.now(),{walkable:(x,y,r)=>s.world.isWalkable(x,y,r),project:s.project});
      if(!created.ok)throw Error('ground stress fixtures: '+created.reason);
     }
     s.groundLoot.update(true);
     const living=ms.monsters.filter(m=>m.alive&&m.active);
     let shot=0;
     if(route.kind==='camp'){
      const target=living.find(m=>Math.hypot(m.x-h.x,m.y-h.y)>30&&ms.sight(h,m));
      if(!target)throw Error('No visible camp projectile target');
      for(let i=0;i<30;i++){
       shot+=Number(ms.launch(target,()=>{}));
       ms.shootHostile(target,{x:target.x,y:target.y,targetX:h.x,targetY:h.y,speed:240,range:420,angleOffset:i*.1-.7,damage:1,magic:i%2===0});
      }
     }
     const initial={shot,hostile:ms.hostileProjectiles.length,living:living.length,npc:[...s.world.chunkWorld.chunks.values()].reduce((n,c)=>n+c.data.npcs.length,0),markers:s.groundLoot.markers.size};
     const dts=[];let last=performance.now();
     for(let i=0;i<12;i++){await new Promise(requestAnimationFrame);const n=performance.now();dts.push(n-last);last=n;}
     const pending=[...ms.projectiles,...ms.hostileProjectiles];
     const unique=new Set(ms.monsters.map(m=>m.id)),entities=ms.monsters.length;
     const chunks=s.world.diagnostics.loadedChunks,chunkTextures=s.textures.getTextureKeys().filter(k=>k.startsWith('chunk-')).length;
     const uniqueLoot=new Set(s.groundLoot.markers.keys()).size,input=new Set(s.input._list);
     const oldLoot=[...s.groundLoot.markers.values()].map(m=>m.root);
     const oldNpc=[...s.world.chunkWorld.chunks.values()].flatMap(c=>c.npcIndicators.map(i=>i.label));
     const dt=dts.sort((a,b)=>a-b)[Math.floor(dts.length*.95)];
     const c=s.world.content;
     s.world.load({region:route.region,x:c.width-125,y:c.height-125});
     await renderFrames(3);s.groundLoot.update(true);
     const cleanup={projectiles:pending.every(q=>!q.body.scene),loot:oldLoot.every(o=>!o.scene),npc:oldNpc.every(o=>!o.scene),visibleLoot:s.groundLoot.markers.size};
     return {...route,...initial,dt,chunks,chunkTextures,entities,unique:unique.size,uniqueLoot,inputDuplicates:s.input._list.length-new Set(s.input._list).size,lootInput:oldLoot.every(o=>input.has(o)),cleanup};
    },{route,dense});
    assert.ok(row.markers>=16&&row.uniqueLoot===row.markers&&row.lootInput,JSON.stringify(row));
    assert.ok(row.cleanup.projectiles&&row.cleanup.loot&&row.cleanup.npc&&!row.cleanup.visibleLoot&&row.inputDuplicates===0,JSON.stringify(row));
    assert.ok(row.chunks<=55&&row.chunks===row.chunkTextures&&row.unique===row.entities&&row.unique<100,JSON.stringify(row));
    if(route.kind==='town')assert.ok(row.npc>=3,JSON.stringify(row));
    else assert.ok(row.living>=(dense?30:6)&&row.shot===30&&row.hostile>=30,JSON.stringify(row));
    rows.push(row);
    await settle();
   }
   await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world');s.world.load({region:'forest',x:1030,y:1140});});
   await settle();
   await cdp.send('HeapProfiler.collectGarbage');
   const mem=await cdp.send('Runtime.getHeapUsage');
   snapshots.push(mem.usedSize);
   console.log('PASS',cycle+1,'8 settlement/combat visits with a far unload after each','heap',mem.usedSize);
  }
  assert.ok(snapshots.at(-1)-snapshots[0]<16*1024*1024,'retained heap growth '+JSON.stringify(snapshots));
  assert.deepEqual(errors,[]);
  console.log('PASS AUR-115',JSON.stringify({visits:rows.length,regions:new Set(rows.map(r=>r.region)).size,peakChunks:Math.max(...rows.map(r=>r.chunks)),peakVisibleMonsters:Math.max(...rows.map(r=>r.living)),peakLocalNpcs:Math.max(...rows.map(r=>r.npc)),peakProjectiles:Math.max(...rows.map(r=>r.shot+r.hostile)),peakLoot:Math.max(...rows.map(r=>r.markers)),heapDelta:dense?null:snapshots.at(-1)-snapshots[0],dense,mode:'Chromium Linux landscape 844×390 touch'}));
 }finally{await browser?.close();await host.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
