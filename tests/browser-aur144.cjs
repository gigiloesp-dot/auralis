const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
// Real UI with synthetic saves/positions; never touches a player's real data.
const regions=['forest','north','ancient','desert'];
const cases=[];
// The v33 slot held 17 of 510 XP at level 5. Preserve that fraction.
const migratedXP=Math.floor(17*1320/510);
(async()=>{
const host=process.env.AURALIS_URL?null:await require('./browserHarness.cjs').startServer();
const url=process.env.AURALIS_URL||host.url;
let browser;
try {
browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:740,height:320},screen:{width:740,height:320}});
const errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.goto(url);
await p.evaluate(()=>{localStorage.setItem('auralis_save_v2_slot_1',JSON.stringify({name:'AUR144-QA',version:2,region:'forest',x:1030,y:1140,hp:100,mp:100,level:5,xp:17,gold:123,quests:{forestWolves:{state:'active',progress:2}}}));});
await p.reload();
async function resume(){
 await p.locator('[data-menu-action=continue]').tap();
 await p.locator('.slot-row').filter({hasText:'AUR144-QA'}).locator('button.primary').tap();
 await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.questTracker?.navigation);
}
await resume();
assert.deepEqual(await p.evaluate(()=>{const h=Auralis.game.scene.getScene('world').hero;return [h.name,h.level,h.xp,h.gold,h.quests.forestWolves.progress,Object.hasOwn(h.quests,'__trackingV1')];}),['AUR144-QA',5,migratedXP,123,2,false]);
const obstruction=await p.evaluate(async()=>{
 const s=Auralis.game.scene.getScene('world'),t=s.questTracker;
 const {questCollisionProbe}=await import('/js/quests/questPathfinding.js');
 const {projectSurface}=await import('/js/world/surface.js');
 s.hero.quests={forest_contract_3:{state:'active',progress:0}};
 s.world.load({region:'forest',x:7019,y:6900});t.update(true);
 const c=s.regionContent,wp=t.navigation.waypoint,a=projectSurface(s.hero.x,s.hero.y,c),b=projectSurface(wp.x,wp.y,c);
 const wanted=Math.atan2(b.y-a.y,b.x-a.x),matrix=new DOMMatrix(getComputedStyle(t.glyph).transform);
 return {directClear:questCollisionProbe(c).clear(s.hero,wp),hidden:t.arrow.hidden,
  angle:Number(t.arrow.dataset.angle),wanted,paintedAngle:Math.atan2(matrix.b,matrix.a),
  state:t.arrow.dataset.routeState,visual:getComputedStyle(t.glyph).visibility,
  wait:!!t.arrow.querySelector('.quest-route-wait'),steer:t.arrow.dataset.steerX};
});
assert.equal(obstruction.directClear,false,'fixture has a real obstruction between hero and target');
assert.deepEqual([obstruction.hidden,obstruction.state,obstruction.visual,obstruction.wait,obstruction.steer],[false,'direction','visible',false,undefined]);
assert.ok(Math.abs(obstruction.angle-obstruction.wanted)<1e-10);
assert.ok(Math.abs(obstruction.paintedAngle-obstruction.wanted)<1e-5);
for(const region of regions){
 const r=await p.evaluate(async region=>{
  const s=Auralis.game.scene.getScene('world');
  const {QUESTS}=await import('/js/quests/quests.js');
  const {NPCS}=await import('/js/npc/npcData.js');
  const {getRegionContent}=await import('/js/world/regionContent.js');
  const {resolveQuestObjective}=await import('/js/quests/questNavigation.js');
  const c=getRegionContent(region);
  s.world.load({region,...c.spawn});
  const q=QUESTS.find(q=>q.type==='explore'&&q.location?.region===region);
  if(!q)throw Error('Missing explore quest: '+region);
  s.hero.quests={[q.id]:{state:'active',progress:0}};
  const destination=resolveQuestObjective(s.hero,q,{content:c});
  const original={x:s.hero.x,y:s.hero.y};
  const move=x=>{s.hero.x=x;s.hero.y=destination.y;s.questTracker.update(true);};
  const get=()=>{const {arrow,glyph,arrival}=s.questTracker;const css=getComputedStyle(glyph),b=arrival.getBoundingClientRect();return {arrived:arrow.dataset.arrived,glyph:css.display,d: glyph.querySelector('path').getAttribute('d'),color:getComputedStyle(glyph.querySelector('path')).fill,mark:getComputedStyle(arrival).display,markSize:b.width,title:arrival.title,pointer:getComputedStyle(arrow).pointerEvents,hidden:arrow.hidden};};
  s.setLanguage('ru');
  move(destination.x+destination.radius+1);const outside=get();
  move(destination.x+destination.radius);const inside=get();
  move(destination.x+destination.radius+1);const exited=get();
  Object.assign(s.hero,original);s.questTracker.update(true);
  const senders=NPCS.filter(n=>n.region===region&&n.roles.includes('teleporter'));
  const remote=QUESTS.find(o=>o.type==='explore'&&o.location?.region&&o.location.region!==region);
  s.hero.quests={[remote.id]:{state:'active',progress:0}};
  Object.assign(s.hero,{x:senders[0].x,y:senders[0].y});s.questTracker.update(true);
  const waypoint={kind:s.questTracker.navigation.waypoint.kind,...get()};
  return {outside,inside,exited,names:senders.map(n=>n.names),region,waypoint};
 },region);
 assert.equal(r.outside.hidden,false,region);
 for(const a of [r.outside,r.exited])assert.deepEqual([a.arrived,a.glyph,a.mark,a.d,a.color,a.pointer],['false','block','none','M24 14L5 5L10 14L5 23Z','rgb(242, 207, 112)','none']);
 assert.deepEqual([r.inside.arrived,r.inside.glyph,r.inside.mark,r.inside.markSize,r.inside.title],['true','none','block',18,'Вы на месте']);
 assert.equal(r.names.length,region==='forest'?3:region==='desert'?1:2);
 for(const names of r.names)assert.deepEqual(names,{ru:'Телепорт',en:'Teleport',es:'Teletransporte'});
 assert.deepEqual([r.waypoint.kind,r.waypoint.arrived,r.waypoint.glyph],['teleporter','false','block']);
 cases.push(region);
}
const before=await p.evaluate(async()=>{
 const s=Auralis.game.scene.getScene('world');const {getRegionContent}=await import('/js/world/regionContent.js');
 s.world.load({region:'forest',...getRegionContent('forest').spawn});
 s.hero.quests={forestWolves:{state:'active',progress:2}};s.questTracker.update(true);
 const b={...s.questTracker.navigation.objective};
 Object.assign(s.hero,{x:b.x,y:b.y});
 s.questTracker.update(true);
 if(s.questTracker.arrow.dataset.arrived!=='true')throw Error('No arrival before stage change');
 s.hero.quests.forestWolves={state:'completed',progress:5}; // no forced update: verify the normal frame loop
 return b;
});
await p.waitForFunction(old=>{const s=Auralis.game.scene.getScene('world'),a=s.questTracker.arrow;return s.questTracker.navigation?.ready===true&&+a.dataset.targetX!==old.x&&a.dataset.arrived==='false';},before);
await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world');s.questTracker.select('forestWolves');s.save();});
await p.reload();await resume();
assert.deepEqual(await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world');return [s.hero.quests.forestWolves.state,s.hero.quests.__trackingV1.id,s.questTracker.navigation.objective.kind];}),['completed','forestWolves','npc']);
assert.deepEqual(errors,[]);
console.log('PASS '+cases.join(', ')+' | Android touch landscape 740x320 | direct bearing through obstacle | arrival/exit | automatic stage retarget | legacy v2 and tracked reload | NPC names RU/EN/ES');
} finally {await browser?.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
