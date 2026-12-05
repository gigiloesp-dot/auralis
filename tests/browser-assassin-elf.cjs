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
 await p.addInitScript(()=>{if(!localStorage.getItem('auralis_save_v2_slot_1'))localStorage.setItem('auralis_save_v2_slot_1',JSON.stringify({name:'ElfLegacy',version:2,classId:'assassin',region:'forest',x:1030,y:1140,hp:79,mp:91,level:5,xp:17,gold:123,quests:{}}));});
 await p.goto(process.env.AURALIS_URL||host.url);
 await p.locator('[data-menu-action=continue]').tap();
 const slot=p.locator('.slot-row').filter({hasText:'ElfLegacy'});
 await slot.locator('.hero-portrait.has-portrait').waitFor();
 assert.match(await slot.locator('.hero-portrait').getAttribute('style'),/assassin-elf.webp/);
 await slot.locator('button.primary').tap();
 await p.waitForFunction(()=>Auralis.game.scene.getScene('world').rig?.paintedActive&&Auralis.game.textures.exists('actor-assassin-elf-gaits'));
 assert.deepEqual(await p.evaluate(()=>{const h=Auralis.game.scene.getScene('world').hero;return [h.name,h.classId,h.level,h.gold,h.xp];}),['ElfLegacy','assassin',5,123,44]);
 const cdp=await p.context().newCDPSession(p),joy=await p.locator('#joy').boundingBox();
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
    window.elfTrace=[];s.events.off('postupdate',window.elfSample);
    window.elfSample=()=>{const a=s.rig.painted;if(a.elfGaitPace)window.elfTrace.push([a.elfGaitPace,a.sprite.texture.key,Number(a.sprite.frame.name),a.sprite.y,s.playNow,s.hero.x,s.hero.y]);};
    s.events.on('postupdate',window.elfSample);
   },{x,y});
   const tx=joy.x+joy.width*.5+x/norm*m*joy.width*.25,ty=joy.y+joy.height*.5+y/norm*m*joy.width*.25;
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:tx,y:ty}]});
   try{
    await p.waitForFunction(()=>window.elfTrace.length>9&&window.elfTrace.at(-1)[4]-window.elfTrace[0][4]>360);
    const trace=await p.evaluate(()=>window.elfTrace.slice(2)),col=di+pi*8;
    assert.ok(trace.every(a=>a[0]===pace&&a[1]==='actor-assassin-elf-gaits'&&a[2]%16===col&&a[3]===0),JSON.stringify({di,pace,trace}));
    assert.ok(new Set(trace.map(a=>a[2])).size>=4);
    if(process.env.AURALIS_ELF_QA&&di===1&&pi===1)await p.screenshot({path:process.env.AURALIS_ELF_QA});
   }finally{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
   await p.waitForFunction(()=>Auralis.game.scene.getScene('world').rig.painted.sprite.texture.key==='actor-assassin-base');
  }
 }
 await p.locator('#attack').tap();
 await p.waitForFunction(()=>{const s=Auralis.game.scene.getScene('world');return s.rig.animationState==='attack'&&s.rig.painted.sprite.texture.key==='actor-assassin-elf-combo';});
 await p.waitForFunction(()=>Auralis.game.scene.getScene('world').rig.animationState==='idle');
 await openPausePanel(p,'character');
 await p.locator('#character-panel').waitFor({state:'visible'});
 await p.reload();await p.locator('[data-menu-action=continue]').tap();
 await p.locator('.slot-row').filter({hasText:'ElfLegacy'}).locator('button.primary').tap();
 await p.waitForFunction(()=>Auralis.game.scene.getScene('world').rig?.paintedActive);
 assert.equal(await p.evaluate(()=>Auralis.game.scene.getScene('world').hero.classId),'assassin');
 assert.ok(!requests.some(r=>/\/heroes\/assassin\.(png|json)/.test(r)));
 assert.deepEqual(errors,[]);
 console.log('PASS elf: 8 directions × 2 touch paces, old save, new portrait, combat, character panel, reload, no legacy requests');
 }finally{await browser.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
