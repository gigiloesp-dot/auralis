const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions}=require('./browserHarness.cjs');
const {startRoadServer}=require('./aur205BrowserHarness.cjs');
// Historical AUR-207 browser evidence. v52 intentionally returns the HUD
// to the direct compass; browser-aur144.cjs verifies the live behavior.
const ROUTE_ARROW_BASELINE='e06fcf5129a16e129e7422f074259be51d99e382';
const {regionalNpcJourneys,travelByNpcDialog}=require('./npcTravelHarness.cjs');

(async()=>{
 const host=process.env.AURALIS_URL?null:await startRoadServer(ROUTE_ARROW_BASELINE);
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
  for(const [x,y] of [[8931,8794],[16208,4341],[16161,4445]]){
   await p.evaluate(([x,y])=>{
    const s=Auralis.game.scene.getScene('world');
    s.hero.level=32;s.hero.quests={forest_bounty_4:{state:'active',progress:0}};
    s.world.load({region:'forest',x,y});s.questTracker.select('forest_bounty_4');s.save();
    window.oakheartQA={started:performance.now()};
   },[x,y]);
   await p.waitForFunction(()=>{const t=Auralis.game.scene.getScene('world').questTracker;return t.arrow.dataset.questId==='forest_bounty_4'&&t.arrow.dataset.routeState==='direction';},null,{timeout:10000});
   const read=()=>p.evaluate(async()=>{
    const s=Auralis.game.scene.getScene('world'),t=s.questTracker,a=t.arrow,{questCollisionProbe}=await import('/js/quests/questPathfinding.js');
    const before={x:s.hero.x,y:s.hero.y},aim={x:+a.dataset.steerX,y:+a.dataset.steerY},goal=t.navigation.waypoint;
    return {angle:+a.dataset.steeringAngle,safe:Number.isFinite(aim.x)&&questCollisionProbe(s.regionContent).clear(before,aim),before,goal:[goal.kind,goal.id,goal.x,goal.y],remaining:Math.hypot(before.x-555,before.y-6667),preview:!!(t.routeGuide.job&&t.routeGuide.preview),elapsed:Math.round(performance.now()-window.oakheartQA.started)};
   });
   const first=await read();
   assert.equal(first.safe,true);
   assert.deepEqual(first.goal,['boss','forest-world-4',555,6667]);
   const joy=await p.locator('#joy').boundingBox(), cdp=await p.context().newCDPSession(p);
   const cx=joy.x+joy.width/2,cy=joy.y+joy.height/2;
   let duringSearch=0;
   for(let i=0;i<3;i++){
    const result=await read();assert.equal(result.safe,true);
    if(result.preview)duringSearch++;
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:cx,y:cy}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:cx+Math.cos(result.angle)*25,y:cy+Math.sin(result.angle)*25}]});
    await p.waitForFunction(before=>{const h=Auralis.game.scene.getScene('world').hero;return Math.hypot(h.x-before.x,h.y-before.y)>5;},result.before,{timeout:4000});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await p.waitForFunction(()=>Auralis.game.scene.getScene('world').questTracker.arrow.dataset.routeState==='direction');
   }
   await cdp.detach();
   const moved=await read();
   assert.ok(duringSearch>=1,'at least one steering input must follow the actual live preview');
   console.log('PASS Oakheart '+x+'/'+y+' safe steering and 3 real joystick moves; first in '+first.elapsed+'ms; '+duringSearch+'/3 moves during active preview; progression '+(first.remaining-moved.remaining).toFixed(1)+' world units');
  }
  // Force the transient no-safe-step handoff independently of renderer speed;
  // the real run below also watches every frame for angular snap-backs.
  const handoff=await p.evaluate(()=>{
   const t=Auralis.game.scene.getScene('world').questTracker,guide=t.routeGuide,aim=guide.aim;
   const before=t.glyph.style.transform;
   guide.aim=()=>null;
   t.update(true);
   const get=()=>({state:t.arrow.dataset.routeState,angle:t.glyph.style.transform,steer:t.arrow.dataset.steeringAngle,fill:getComputedStyle(t.glyph.querySelector('path')).fill});
   const short=get();
   t.routeLostAt=performance.now()-1000;t.update(true);
   const long=get();
   guide.aim=aim;t.update(true);
   return {before,short,long};
  });
  assert.equal(handoff.short.state,'rechecking');
  assert.equal(handoff.short.angle,handoff.before,'one lost sample must not spin toward the goal bearing');
  assert.equal(handoff.short.steer,undefined);
  assert.equal(handoff.short.fill,'none');
  assert.equal(handoff.long.state,'compass');
  assert.equal(handoff.long.steer,undefined);
  console.log('PASS brief route gap keeps the pale outline angle; a sustained gap changes to bearing-only');
  for(const [x,y] of [[16897,5963],[17173,5318],[16483,4918],[15956,5424]]){
   await p.evaluate(([x,y])=>{
    const s=Auralis.game.scene.getScene('world');s.hero.level=32;
    s.hero.quests={forest_bounty_4:{state:'active',progress:0}};
    s.world.load({region:'forest',x,y});s.questTracker.select('forest_bounty_4');
   },[x,y]);
   await p.waitForFunction(()=>Auralis.game.scene.getScene('world').questTracker.arrow.dataset.routeState==='direction',null,{timeout:15000});
   const joy=await p.locator('#joy').boundingBox(), cdp=await p.context().newCDPSession(p);
   const cx=joy.x+joy.width/2,cy=joy.y+joy.height/2;
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:cx,y:cy}]});
   await p.evaluate(()=>{
    const trace=[];window.arrowTurnTrace=trace;
    const t=Auralis.game.scene.getScene('world').questTracker;
    const update=()=>{
     if(window.arrowTurnTrace!==trace)return;
     const a=t.glyph.style.transform.match(/rotate\(([^)]+)rad/);
     if(a)trace.push([performance.now(),t.arrow.dataset.routeState,+a[1]]);
     requestAnimationFrame(update);
    };
    requestAnimationFrame(update);
   });
   const before=Date.now(), stats={direction:0,waiting:0,compass:0,rechecking:0,unsafe:0,hidden:0,badCompass:0};
   let heading=0, moved=0;
   while(Date.now()-before<11000){
    const sample=await p.evaluate(()=>{
     const s=Auralis.game.scene.getScene('world'),t=s.questTracker,a=t.arrow;
     const aim={x:+a.dataset.steerX,y:+a.dataset.steerY},angle=+a.dataset.steeringAngle;
     return {state:a.dataset.routeState,angle,hidden:a.hidden,badCompass:['compass','rechecking'].includes(a.dataset.routeState)&&(Number.isFinite(angle)||getComputedStyle(t.glyph).visibility!=='visible'||getComputedStyle(t.glyph.querySelector('path')).fill!=='none'||!a.title),unsafe:Number.isFinite(aim.x)&&!t.routeGuide.probe.clear(s.hero,aim),remaining:Math.hypot(s.hero.x-555,s.hero.y-6667)};
    });
    if(sample.hidden)stats.hidden++;
    if(sample.unsafe)stats.unsafe++;
    if(sample.badCompass)stats.badCompass++;
    stats[sample.state]=(stats[sample.state]||0)+1;
    if(Number.isFinite(sample.angle))heading=sample.angle;
    if(!moved)moved=sample.remaining;
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:cx+Math.cos(heading)*25,y:cy+Math.sin(heading)*25}]});
    await p.waitForTimeout(95);
   }
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   await cdp.detach();
   const trace=await p.evaluate(()=>{const t=window.arrowTurnTrace;delete window.arrowTurnTrace;return t;});
   const turn=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
   for(let i=1;i<trace.length;i++){
    const [time,state,angle]=trace[i],prev=trace[i-1];
    if(state==='rechecking'&&['direction','rechecking'].includes(prev[1]))assert.equal(angle,prev[2],'brief recalculation keeps its prior angle');
    if(state!=='compass'||!['direction','rechecking'].includes(prev[1])||turn(angle,prev[2])<1.3)continue;
    const resumed=trace.slice(i+1).find(f=>f[1]==='direction');
    assert.ok(!resumed||resumed[0]-time>=180||turn(resumed[2],prev[2])>=.55,'no direction/compass/direction about-face within a short recalculation');
   }
   const remaining=await p.evaluate(()=>{const h=Auralis.game.scene.getScene('world').hero;return Math.hypot(h.x-555,h.y-6667);});
   console.log('Oakheart sustained '+x+'/'+y+' '+JSON.stringify(stats)+' progression '+(moved-remaining).toFixed(1));
   assert.equal(stats.waiting+stats.unsafe+stats.hidden+stats.badCompass,0,'no neutral flicker, unsafe steering or compass masquerading as a route after first verified heading');
   assert.ok(stats.direction>=12&&stats.direction>stats.compass+stats.rechecking,'verified route, not a compass-only mask');
   assert.ok(moved-remaining>250,'sustained joystick input makes progress toward the actual objective');
  }
  await p.evaluate(()=>Auralis.game.scene.getScene('world').save());await p.reload();await resume();
  await p.waitForFunction(()=>{const a=Auralis.game.scene.getScene('world').questTracker.arrow;return a.dataset.questId==='forest_bounty_4'&&a.dataset.routeState==='direction';},null,{timeout:10000});
  console.log('PASS Oakheart objective restored and routes after save/reload');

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
