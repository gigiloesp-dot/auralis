const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
const {regionalNpcJourneys,travelByNpcDialog}=require('./npcTravelHarness.cjs');

(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 let browser;
 try{
  browser=await chromium.launch(launchOptions);
  const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(process.env.AURALIS_URL||host.url);
  await p.evaluate(()=>localStorage.setItem('auralis_save_v2_slot_1',JSON.stringify({name:'AUR207QA',version:2,region:'forest',x:1030,y:1140,hp:100,mp:100,level:5,quests:{forestWolves:{state:'active',progress:2}}})));
  await p.reload();
  const resume=async()=>{await p.locator('[data-menu-action=continue]').tap();await p.locator('.slot-row').filter({hasText:'AUR207QA'}).locator('button.primary').tap();await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.questTracker?.navigation);};
  await resume();
  const waiting=await p.evaluate(async()=>{
   const s=Auralis.game.scene.getScene('world'),{questCollisionProbe}=await import('/js/quests/questPathfinding.js');
   s.hero.quests={forest_contract_3:{state:'active',progress:0}};
   s.world.load({region:'forest',x:7019,y:6900});const f=s.questTracker;
   f.routeGuide.reset(null);f.update(true);
   return {id:f.arrow.dataset.questId,title:f.navigation.title,hidden:f.arrow.hidden,state:f.arrow.dataset.routeState,
    neutral:getComputedStyle(f.wait).display,arrow:getComputedStyle(f.glyph).visibility,
    direct:questCollisionProbe(s.regionContent).clear(s.hero,f.navigation.waypoint),
    recovered:Math.hypot(s.hero.x-7019,s.hero.y-6900),savedPointBlocked:!s.world.isWalkable(7019,6900)};
  });
  const {recovered,savedPointBlocked,...navigation}=waiting;
  assert.ok(recovered>0&&recovered<=36&&savedPointBlocked,'old save beside rails recovers nearby');
  assert.deepEqual(navigation,{id:'forest_contract_3',title:'Охрана тропы: 3',hidden:false,state:'waiting',neutral:'block',arrow:'hidden',direct:false});
  await p.waitForFunction(()=>{const a=Auralis.game.scene.getScene('world').questTracker;return a.arrow.dataset.routeState==='direction'&&!!a.arrow.dataset.steerX&&getComputedStyle(a.wait).display==='none';},null,{timeout:15000});
  assert.equal(await p.evaluate(async()=>{const f=Auralis.game.scene.getScene('world').questTracker,{questCollisionProbe}=await import('/js/quests/questPathfinding.js');return questCollisionProbe(f.scene.regionContent).clear(f.scene.hero,{x:+f.arrow.dataset.steerX,y:+f.arrow.dataset.steerY});}),true);
  console.log('PASS AUR-217 forest bridge 7019/6900: visible neutral marker until a real clear route supplies direction');
  for(const region of ['forest','north','ancient','desert']){
   const fixture=await p.evaluate(async region=>{
    const s=Auralis.game.scene.getScene('world'),{QUESTS}=await import('/js/quests/quests.js'),{getRegionContent}=await import('/js/world/regionContent.js'),{questCollisionProbe}=await import('/js/quests/questPathfinding.js');
    const c=getRegionContent(region),probe=questCollisionProbe(c),quests=QUESTS.filter(q=>q.type==='explore'&&q.location?.region===region);
    for(const q of quests){
     const goal=q.location;
     for(const d of [190,240,290,360])for(let i=0;i<16;i++){
      const angle=Math.PI*i/8,start={x:goal.x+Math.cos(angle)*d,y:goal.y+Math.sin(angle)*d};
      if(d<=(goal.radius||130)||!probe.clearPoint(start)||probe.clear(start,goal))continue;
      s.hero.quests={[q.id]:{state:'active',progress:0}};
      s.world.load({region,...start});
      s.questTracker.update(true);
      return {id:q.id,goal};
     }
    }
    throw Error('No obstructed landscape quest fixture '+region);
   },region);
   await p.waitForFunction(id=>{const f=Auralis.game.scene.getScene('world').questTracker;return f.arrow.dataset.questId===id&&f.arrow.dataset.steerX&&!f.arrow.hidden;},fixture.id,{timeout:10000});
   const actual=await p.evaluate(async()=>{
    const s=Auralis.game.scene.getScene('world'),a=s.questTracker.arrow,c=s.regionContent,{questCollisionProbe}=await import('/js/quests/questPathfinding.js'),{projectSurface}=await import('/js/world/surface.js');
    const probe=questCollisionProbe(c),aim={x:+a.dataset.steerX,y:+a.dataset.steerY},goal={x:+a.dataset.targetX,y:+a.dataset.targetY},h=projectSurface(s.hero.x,s.hero.y,c),v=projectSurface(aim.x,aim.y,c),expected=Math.atan2(v.y-h.y,v.x-h.x);
    return {aim,goal,clear:probe.clear(s.hero,aim),direct:probe.clear(s.hero,goal),angle:+a.dataset.steeringAngle,expected,actual:s.questTracker.glyph.style.transform,glyph:getComputedStyle(s.questTracker.glyph).visibility};
   });
   assert.equal(actual.clear,true,region);
   assert.equal(actual.direct,false,region);
   assert.notDeepEqual(actual.aim,actual.goal,region);
   assert.equal(actual.glyph,'visible',region);
   assert.ok(Math.abs(actual.angle-actual.expected)<1e-8,region);
   assert.match(actual.actual,/^rotate\(/,region);
   await p.evaluate(async goal=>{const s=Auralis.game.scene.getScene('world');Object.assign(s.hero,{x:goal.x,y:goal.y});s.questTracker.update(true);},fixture.goal);
   await p.waitForFunction(()=>{const a=Auralis.game.scene.getScene('world').questTracker;return a.arrow.dataset.arrived==='true'&&getComputedStyle(a.glyph).display==='none'&&a.arrival.title==='Вы на месте';});
   console.log('PASS '+region+' real obstacle, visible routed angle, arrival glyph');
  }
  const north=(await regionalNpcJourneys(p,'forest')).find(j=>j.receiver.region==='north');
  await p.evaluate(async sender=>{
   const s=Auralis.game.scene.getScene('world'),{QUESTS}=await import('/js/quests/quests.js');
   const q=QUESTS.find(o=>o.type==='explore'&&o.location?.region==='north');
   s.hero.quests={[q.id]:{state:'active',progress:0}};
   s.world.load({region:sender.region,x:sender.x,y:sender.y});
  },north.sender);
  await p.waitForFunction(id=>{const s=Auralis.game.scene.getScene('world'),n=s.questTracker.navigation;return n?.waypoint.kind==='teleporter'&&n.waypoint.id===id&&n.waypoint.nextRegion==='north';},north.sender.id);
  await travelByNpcDialog(p,north);
  await p.waitForFunction(()=>{const s=Auralis.game.scene.getScene('world'),a=s.questTracker.arrow,n=s.questTracker.navigation;return s.questTracker.routeGuide.content===s.regionContent&&n?.waypoint.region==='north'&&n.waypoint.kind!=='teleporter'&&!!a.dataset.steerX;},null,{timeout:10000});
  console.log('PASS quest arrow routes to NPC, then recalculates after actual touch travel');
  await p.evaluate(async()=>{
   const s=Auralis.game.scene.getScene('world');s.hero.quests={forestWolves:{state:'active',progress:2}};s.world.load({region:'forest',x:1030,y:1140});s.questTracker.select('forestWolves');s.save();
  });
  const old=await p.evaluate(()=>Auralis.game.scene.getScene('world').questTracker.navigation.waypoint.kind);
  await p.evaluate(()=>{Auralis.game.scene.getScene('world').hero.quests.forestWolves={state:'completed',progress:5};});
  await p.waitForFunction(old=>{const s=Auralis.game.scene.getScene('world');return s.questTracker.navigation?.ready===true&&s.questTracker.navigation.waypoint.kind!==old;},old);
  await p.evaluate(()=>Auralis.game.scene.getScene('world').save());await p.reload();await resume();
  const restored=await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world');return [s.hero.quests.__trackingV1?.id,s.questTracker.navigation?.ready,s.questTracker.navigation?.waypoint.kind];});
  assert.deepEqual(restored,['forestWolves',true,'npc']);assert.deepEqual(errors,[]);
  console.log('PASS stage changes automatically and persists through save/reload; Pixel landscape 844×390');
 }finally{await browser?.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
