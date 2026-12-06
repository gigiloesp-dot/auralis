const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {startServer,launchOptions,openNpc}=require('./browserHarness.cjs');
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 let browser;
 try{
  browser=await chromium.launch(launchOptions);
  const c=await browser.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
  const p=await c.newPage(),errors=[];
  p.on('pageerror',err=>errors.push(err.message));
  await p.goto(process.env.AURALIS_URL||host.url);
  await p.locator('[data-menu-action=new]').tap();
  await p.locator('input').fill('PatrolQA');
  await p.locator('.menu-content>button.primary').tap();
  await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.world,undefined,{timeout:90000});
  for(const [region,language] of [['forest','ru'],['north','en'],['ancient','es'],['desert','ru']]){
   const checked=await p.evaluate(async([region,language])=>{
    const s=Auralis.game.scene.getScene('world'),{getRegionContent}=await import('/js/world/regionContent.js');
    const {npcDisplayName}=await import('/js/npc/npcNames.js'),{projectSurface:project}=await import('/js/world/surface.js');
    const {npcs}=getRegionContent(region);
    const player=npcs.find(n=>n.id===({forest:'elia',north:'ysra',ancient:'nyx',desert:'desert-apothecary'})[region]);
    s.world.load({region,x:player.x,y:player.y});
    s.setLanguage(language);
    const w=s.world.chunkWorld,records=()=>[...w.chunks.values()].flatMap(ch=>ch.npcRecords||[]);
    w.update(s.hero,s.cameras.main);
    const marker=records().find(r=>r.npc.id===player.id);
    if(!marker)throw new Error('NPC chunk not mounted: '+player.id);
    const label=marker.body.list.find(x=>x.npcLabelId===player.id);
    const observed=[],walk=(r)=>w.npcPlans.get(r.npc.id)?.kind;
    const mover=records().find(r=>r.npc.id===player.id&&walk(r)!=='stand')||records().find(r=>walk(r)!=='stand');
    if(!mover)throw new Error('No walking resident near '+player.id);
    const fixed=records().find(r=>r.npc.roles?.includes('travel'))||records().find(r=>walk(r)==='stand'&&r.x===r.npc.x&&r.y===r.npc.y);
    if(!fixed)throw new Error('No stationary NPC near '+player.id);
    const savedTime=s.playNow;
    try{
     for(let i=0;i<34;i++){
      s.playNow=savedTime+i*900;
      w.update(s.hero,s.cameras.main);
      const live=s.world.npcResidents().find(n=>n.id===mover.npc.id),at=project(live.x,live.y,w.content);
      if(Math.hypot(mover.body.x-at.x,mover.body.y-at.y)>0.00001)throw new Error('Rendered NPC differs from interaction position');
      if(fixed.x!==fixed.npc.x||fixed.y!==fixed.npc.y)throw new Error('Stationary NPC moved');
      if(records().filter(r=>r.npc.id===mover.npc.id).length!==1)throw new Error('Duplicated patrol NPC');
      observed.push([live.x,live.y].join(','));
     }
    }finally{
     s.playNow=savedTime;w.update(s.hero,s.cameras.main);
    }
    const here=s.world.npcResidents().find(n=>n.id===mover.npc.id);
    const sign=label.text,expected=npcDisplayName(player,language);
    s.hero.x=here.x;s.hero.y=here.y;
    return {player:player.id,mover:mover.npc.id,kind:walk(mover),samples:new Set(observed).size,sign,expected};
   },[region,language]);
   assert.equal(checked.sign,checked.expected);
   assert.ok(checked.samples>5,JSON.stringify(checked));
   await openNpc(p,checked.mover);
   await p.locator('.npc-panel .npc-heading button').tap();
   console.log('PASS rendered patrol, fixed resident, localized label and live interaction',region,language,checked);
  }
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
