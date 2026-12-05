const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
const {openPausePanel}=require('./panelNavigation.cjs');
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 const browser=await chromium.launch(launchOptions);
 try{
 const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}}),errors=[],requests=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>requests.push(r.url()));
 await p.addInitScript(()=>{if(!localStorage.getItem('auralis_save_v2_slot_1'))localStorage.setItem('auralis_save_v2_slot_1',JSON.stringify({name:'CannoneerLegacy',version:2,classId:'cannoneer',region:'forest',x:1030,y:1140,hp:79,mp:91,level:5,xp:17,gold:123,quests:{}}));});
 await p.goto(process.env.AURALIS_URL||host.url);
 await p.locator('[data-menu-action=continue]').tap();
 const slot=p.locator('.slot-row').filter({hasText:'CannoneerLegacy'});
 await slot.locator('.hero-portrait.has-portrait').waitFor();
 assert.match(await slot.locator('.hero-portrait').getAttribute('style'),/cannoneer-registered.webp/);
 await slot.locator('button.primary').tap();
 await p.waitForFunction(()=>Auralis.game.scene.getScene('world').rig?.paintedActive&&Auralis.game.textures.exists('actor-cannoneer-gait'));
 assert.deepEqual(await p.evaluate(()=>{const h=Auralis.game.scene.getScene('world').hero;return [h.name,h.classId,h.level,h.gold,h.xp];}),['CannoneerLegacy','cannoneer',5,123,44]);
 const cases=await p.evaluate(async()=>{
  const {cannoneerGaitPose,cannoneerShotPose,CANNONEER_DIRECTIONS}=await import('/js/characters/animations/cannoneerGait.js');
  const s=Auralis.game.scene.getScene('world'),a=s.rig.painted;
  s.hero.equipment.weapon={id:'weapon_cannoneer_0',rarity:'common'};
  let count=0;
  for(const [i,d] of CANNONEER_DIRECTIONS.entries()) {
   for(const [state,m] of [['idle',0],['run',.36],['run',1],['attack',0],['special',0],['hurt',0],['death',0]]){
    a.cannoneerPhase=.19;
    a.update(state,i*Math.PI/4,.016,{joystickMagnitude:m,travelDistance:0,progress:.52});
    const g=state==='run'?(m>.5?'run':'walk'):null;
    const frame=state==='attack'?cannoneerShotPose(d,.52,.64,a.entry.scale):cannoneerGaitPose(d,g,a.cannoneerPhase??0,a.entry.scale,true);
    if(a.sprite.texture.key!==frame.key||a.currentFrame!==frame.frame)throw Error('Wrong gait or shot '+d+'/'+state);
    if(!a.layers.hasWeapon||a.layers.weapon.root.visible)throw Error('Cannon not equipped or duplicated');
    const tip=a.weaponMuzzleScreen();
    if(!Number.isFinite(tip.x)||!Number.isFinite(tip.y))throw Error('Muzzle socket missing');
    delete s.hero.equipment.weapon;
    a.update('idle',i*Math.PI/4,.016,{});
    if(a.currentFrame===cannoneerGaitPose(d,null,0,a.entry.scale,true).frame||a.layers.hasWeapon)throw Error('Weapon remains after unequip');
    s.hero.equipment.weapon={id:'weapon_cannoneer_0',rarity:'common'};
    count++;
   }
  }
  return count;
 });
 assert.equal(cases,56);
 const cdp=await p.context().newCDPSession(p),joy=await p.locator('#joy').boundingBox();
 await p.evaluate(()=>{Auralis.game.scene.getScene('world').hero.equipment.weapon={id:'weapon_cannoneer_0',rarity:'common'};});
 const vecs=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]];
 for(const [di,[x,y]] of vecs.entries()){
  const norm=Math.hypot(x,y);
  for(const [pi,[m,pace]] of [[.36,'walk'],[1,'run']].entries()){
   await p.evaluate(async ({x,y})=>{
    const s=Auralis.game.scene.getScene('world'),{screenDirection}=await import('/js/world/projection.js');
    const d=screenDirection(x,y);
    let at;
    for(let cy=990;cy<=1270&&!at;cy+=18)for(let cx=920;cx<=1200&&!at;cx+=18)
     if(Array.from({length:14},(_,j)=>j*15).every(k=>s.world.isWalkable(cx+d.x*k,cy+d.y*k)))at=[cx,cy];
    if(!at)throw Error('No safe lane');
    Object.assign(s.hero,{x:at[0],y:at[1]});s.monsters.buffs.guard=Infinity;
    window.cannoneerTrace=[];s.events.off('postupdate',window.cannoneerSample);
    window.cannoneerSample=()=>{const a=s.rig.painted;if(a.cannoneerGaitPace)window.cannoneerTrace.push([a.cannoneerGaitPace,a.sprite.texture.key,Number(a.sprite.frame.name),a.sprite.y,s.playNow,s.hero.x,s.hero.y]);};
    s.events.on('postupdate',window.cannoneerSample);
   },{x,y});
   const tx=joy.x+joy.width*.5+x/norm*m*joy.width*.25,ty=joy.y+joy.height*.5+y/norm*m*joy.width*.25;
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:tx,y:ty}]});
   try{
    await p.waitForFunction(()=>window.cannoneerTrace.length>9&&window.cannoneerTrace.at(-1)[4]-window.cannoneerTrace[0][4]>360);
    const trace=await p.evaluate(()=>window.cannoneerTrace.slice(2)),col=di+pi*8;
    assert.ok(trace.every(a=>a[0]===pace&&a[1]==='actor-cannoneer-gait'&&Math.floor((a[2]-208)/40)===di&&Math.floor(((a[2]-208)%40)/20)===pi&&a[3]===0),JSON.stringify({di,pace,trace}));
    assert.ok(new Set(trace.map(a=>a[2])).size>=4);
    if(process.env.AURALIS_CANNONEER_QA&&di===1&&pi===1)await p.screenshot({path:process.env.AURALIS_CANNONEER_QA});
   }finally{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
   await p.waitForFunction(()=>!Auralis.game.scene.getScene('world').rig.painted.cannoneerGaitPace);
  }
 }
 await p.locator('#attack').tap();
 await p.waitForFunction(()=>Auralis.game.scene.getScene('world').rig.animationState==='attack');
 await p.waitForFunction(()=>Auralis.game.scene.getScene('world').rig.animationState==='idle');
 await openPausePanel(p,'character');
 await p.locator('#character-panel').waitFor({state:'visible'});
 await p.reload();await p.locator('[data-menu-action=continue]').tap();
 await p.locator('.slot-row').filter({hasText:'CannoneerLegacy'}).locator('button.primary').tap();
 await p.waitForFunction(()=>Auralis.game.scene.getScene('world').rig?.paintedActive);
 assert.equal(await p.evaluate(()=>Auralis.game.scene.getScene('world').hero.classId),'cannoneer');
 assert.ok(!requests.some(r=>/\/heroes\/(?:base\/)?cannoneer\.(png|json)/.test(r)));
 assert.deepEqual(errors,[]);
 console.log('PASS Cannoneer: 8 directions × 2 touch paces, legacy save, portrait, single new shot and unequip, equipment panel, reload');
 }finally{await browser.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
