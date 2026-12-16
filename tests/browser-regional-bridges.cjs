const {chromium,devices}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {startServer,launchOptions,root}=require('./browserHarness.cjs');
(async()=>{const host=await startServer(),out=path.join(root,'work/regional-bridges');fs.mkdirSync(out,{recursive:true});let browser;try{
 browser=await chromium.launch(launchOptions);const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));await p.goto(host.url);await p.locator('[data-menu-action=new]').tap();await p.locator('input').fill('BridgeQA');await p.locator('.menu-content>button.primary').tap();
 await p.waitForFunction(()=>Auralis.game.scene.getScene('world')?.world);
 const cdp=await p.context().newCDPSession(p),rows=[];
 for(const region of ['forest','north','ancient','desert']){
  const b=await p.evaluate(async region=>{const s=Auralis.game.scene.getScene('world'),{getRegionContent}=await import('/js/world/regionContent.js'),{bridgeLayout,bridgePoint}=await import('/js/world/regionalBridges.js'),b=bridgeLayout(getRegionContent(region)).filter(v=>v.halfDeck>=36).reduce((best,v)=>Math.abs(v.ux-v.uy)>Math.abs(best.ux-best.uy)?v:best);s.world.load({region,...bridgePoint(b,-b.halfLength+4)});s.hero.hp=s.hero.maxHp=100000;for(const m of s.monsters.monsters)m.stunUntil=s.playNow+100000;return b;},region);
  await p.waitForFunction(b=>{const s=Auralis.game.scene.getScene('world');return s.children.list.some(o=>o.name===b.id+'-deck');},b);
  const poll=({b,end})=>{const s=Auralis.game.scene.getScene('world'),h=s.hero,u=(h.x-b.x)*b.ux+(h.y-b.y)*b.uy;return u>=end;};
  const get=()=>p.evaluate(async b=>{const s=Auralis.game.scene.getScene('world'),h=s.hero,{bridgeHeight}=await import('/js/world/regionalBridges.js'),pos=s.project(h.x,h.y),back=s.unproject(pos.x,pos.y);return {u:(h.x-b.x)*b.ux+(h.y-b.y)*b.uy,v:(h.y-b.y)*b.ux-(h.x-b.x)*b.uy,z:bridgeHeight(s.regionContent,h.x,h.y),footError:Math.hypot(s.body.x-pos.x,s.body.y-pos.y),inverseError:Math.hypot(h.x-back.x,h.y-back.y),chunks:s.world.diagnostics.loadedChunks};},b);
  const joy=await p.locator('#joy').boundingBox(),sx=(b.ux-b.uy)*Math.SQRT1_2,sy=(b.ux+b.uy)*Math.SQRT1_2/2,n=Math.hypot(sx,sy),finger={id:1,x:joy.x+joy.width/2+sx/n*joy.width*.32,y:joy.y+joy.height/2+sy/n*joy.height*.32};
  const start=()=>cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[finger]});
  const stop=()=>cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  const base=await get();await start();await p.waitForFunction(poll,{b,end:-8},{timeout:20000});await stop();const crest=await get();
  assert.ok(base.z<2&&crest.z>b.peak-2&&Math.abs(crest.v)<b.halfDeck-10,region+' crest '+JSON.stringify(crest));assert.ok(crest.footError<.01&&crest.inverseError<.01,region+' projected foot '+JSON.stringify(crest));assert.ok(crest.chunks<55);
  await p.screenshot({path:path.join(out,region+'.png')});
  await start();await p.waitForFunction(poll,{b,end:b.halfLength-5},{timeout:20000});await stop();const bank=await get();assert.ok(bank.z<2,region+' bank '+JSON.stringify(bank));
  rows.push({region,base,crest,bank});
 }
 const saved=await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world');s.save();const h=s.hero;return {region:h.region,x:h.x,y:h.y};});
 await p.reload();await p.locator('[data-menu-action=continue]').tap();await p.locator('.slot-row button.primary').first().tap();await p.waitForFunction(()=>Auralis.game.scene.getScene('world')?.hero?.region==='desert');
 assert.deepEqual(await p.evaluate(()=>{const h=Auralis.game.scene.getScene('world').hero;return {region:h.region,x:h.x,y:h.y};}),saved);
 assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'result.json'),JSON.stringify({rows,saved,errors},null,2));console.log('PASS Android Chrome touch landscape: walked uphill/downhill on four regions; live projection, save reload and no JS errors');
 }finally{await browser?.close();await host.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
