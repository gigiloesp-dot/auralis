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
 await p.addInitScript(()=>{if(!localStorage.getItem('auralis_save_v2_slot_1'))localStorage.setItem('auralis_save_v2_slot_1',JSON.stringify({name:'SwordsmanLegacy',version:2,classId:'warrior',region:'forest',x:1030,y:1140,hp:79,mp:91,level:5,xp:17,gold:123,quests:{}}));});
 await p.goto(process.env.AURALIS_URL||host.url);
 await p.locator('[data-menu-action=continue]').tap();
 const slot=p.locator('.slot-row').filter({hasText:'SwordsmanLegacy'});
 await slot.locator('.hero-portrait.has-portrait').waitFor();
 assert.match(await slot.locator('.hero-portrait').getAttribute('style'),/warrior-registered.webp/);
 await slot.locator('button.primary').tap();
 await p.waitForFunction(()=>Auralis.game.scene.getScene('world').rig?.paintedActive&&Auralis.game.textures.exists('actor-swordsman-registered'));
 assert.deepEqual(await p.evaluate(()=>{const h=Auralis.game.scene.getScene('world').hero;return [h.name,h.classId,h.level,h.gold,h.xp];}),['SwordsmanLegacy','warrior',5,123,44]);
 await p.evaluate(()=>{
   const s=Auralis.game.scene.getScene('world'),h=s.hero;
   const ids={weapon:'weapon_warrior_1',chest:'chest_0',pants:'pants_0',gloves:'gloves_0',boots:'boots_0',shield:'shield_1'};
   h.equipment=Object.fromEntries(Object.entries(ids).map(([k,id])=>[k,{id,rarity:'common'}]));
 });
 await p.waitForFunction(()=>Auralis.game.scene.getScene('world').rig.painted.layers.reference.visibleParts>=12);
 const fits=await p.evaluate(async()=>{
  const {swordsmanPose}=await import('/js/characters/animations/swordsmanGait.js');
  const {swordsmanGreatswordPose}=await import('/js/characters/animations/swordsmanGreatsword.js');
  const dirs=['e','se','s','sw','w','nw','n','ne'];
  const s=Auralis.game.scene.getScene('world'),a=s.rig.painted,ref=a.layers.reference;
  const states=['idle','run','attack','special','hurt','death'];let count=0;
  for(let i=0;i<8;i++)for(const state of states){
   const angle=i*Math.PI/4;
   if(state==='run')a.swordsmanPhase=.19;
   a.update(state,angle,.016,{joystickMagnitude:.80,travelDistance:0,progress:.52});
   const base=state==='attack'||state==='special'?'attack':'idle',pace=state==='run'?'run':null;
   const pose=swordsmanGreatswordPose(dirs[i],state,pace,a.swordsmanPhase??0,{progress:.52},a.entry.scale);
   const sample=pose||swordsmanPose(dirs[i],base,pace,a.swordsmanPhase??0,a.entry.scale);
   if(a.sprite.texture.key!==sample.key||a.currentFrame!==sample.frame)throw Error('Unexpected atlas '+state+' '+dirs[i]);
   if(pose?(ref.weaponImage?.visible||a.layers.weapon.root.visible):(!ref.weaponImage?.visible||Math.abs(ref.weaponImage.x-sample.anchors.rightHand.x)>.01||
    Math.abs(ref.weaponImage.y-sample.anchors.rightHand.y)>.01))throw Error('Wrong sword layer '+state+' '+dirs[i]);
   if(!ref.replaces('chest')||!ref.replaces('pants')||!ref.replaces('boots')||!ref.replaces('gloves')||!ref.replaces('shield'))throw Error('Prior equipment missing');
   count++;
  }
  const eq=s.hero.equipment;
  delete eq.weapon;a.update('idle',0,0);
  if(ref.weaponImage?.visible||a.layers.hasWeapon||a.sprite.texture.key!=='actor-swordsman-registered')throw Error('Unequipped sword still visible');
  return count;
 });
 assert.equal(fits,48);
 const cdp=await p.context().newCDPSession(p),joy=await p.locator('#joy').boundingBox();
 await p.evaluate(()=>{Auralis.game.scene.getScene('world').hero.equipment.weapon={id:'weapon_warrior_0',rarity:'common'};});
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
    window.swordsmanTrace=[];s.events.off('postupdate',window.swordsmanSample);
    window.swordsmanSample=()=>{const a=s.rig.painted;if(a.swordsmanGaitPace)window.swordsmanTrace.push([a.swordsmanGaitPace,a.sprite.texture.key,Number(a.sprite.frame.name),a.sprite.y,s.playNow,s.hero.x,s.hero.y]);};
    s.events.on('postupdate',window.swordsmanSample);
   },{x,y});
   const tx=joy.x+joy.width*.5+x/norm*m*joy.width*.25,ty=joy.y+joy.height*.5+y/norm*m*joy.width*.25;
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:tx,y:ty}]});
   try{
    await p.waitForFunction(()=>window.swordsmanTrace.length>9&&window.swordsmanTrace.at(-1)[4]-window.swordsmanTrace[0][4]>360);
    const trace=await p.evaluate(()=>window.swordsmanTrace.slice(2)),col=di+pi*8;
    assert.ok(trace.every(a=>a[0]===pace&&a[1]==='actor-swordsman-greatsword'&&Math.floor(a[2]/145)===di&&Math.floor(((a[2]%145)-97)/24)===pi&&a[3]===0),JSON.stringify({di,pace,trace}));
    assert.ok(new Set(trace.map(a=>a[2])).size>=4);
    if(process.env.AURALIS_SWORDSMAN_QA&&di===1&&pi===1)await p.screenshot({path:process.env.AURALIS_SWORDSMAN_QA});
   }finally{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
   await p.waitForFunction(()=>!Auralis.game.scene.getScene('world').rig.painted.swordsmanGaitPace);
  }
 }
 for(const i of [0,1,2,0]){
  await p.locator('#attack').tap();
  await p.waitForFunction(i=>{const s=Auralis.game.scene.getScene('world');return s.rig.animationState==='attack'&&s.rig.painted.swordsmanGreatsword?.move===i;},i);
  await p.waitForFunction(()=>Auralis.game.scene.getScene('world').rig.animationState==='idle');
 }
 await openPausePanel(p,'character');
 await p.locator('#character-panel').waitFor({state:'visible'});
 await p.reload();await p.locator('[data-menu-action=continue]').tap();
 await p.locator('.slot-row').filter({hasText:'SwordsmanLegacy'}).locator('button.primary').tap();
 await p.waitForFunction(()=>Auralis.game.scene.getScene('world').rig?.paintedActive);
 assert.equal(await p.evaluate(()=>Auralis.game.scene.getScene('world').hero.classId),'warrior');
 assert.ok(!requests.some(r=>/\/heroes\/(?:base\/)?warrior\.(png|json)/.test(r)));
 assert.deepEqual(errors,[]);
 console.log('PASS swordsman: 8 directions × 2 touch paces, old save, new portrait, three rotating touch attacks, character panel, reload, no legacy requests');
 }finally{await browser.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
