const assert=require('node:assert/strict');
const {mkdirSync}=require('node:fs');
const path=require('node:path');
const output=path.resolve('work/browser/riverhaven');mkdirSync(output,{recursive:true});
const {chromium,devices}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');
(async()=>{let b;const s=await startServer();try{
 b=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const p=await b.newPage({...devices['Pixel 7'],viewport:{width:844,height:390}}),errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
 await p.goto(s.url);await p.locator('[data-menu-action=new]').tap();await p.locator('input').fill('RiverhavenQA');await p.locator('.menu-content>button.primary').tap();
 await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.world?.chunkWorld&&document.querySelector('#world-loading')?.hidden,undefined,{timeout:55000});
 await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world');s.world.load({region:'forest',x:8962,y:12800});});
 await p.waitForFunction(()=>{const s=Auralis.game.scene.getScene('world');return s.world.content.riverhavenCitadel&&s.world.chunkWorld.chunks.size>=10;},undefined,{timeout:55000});
 await p.waitForFunction(()=>{const w=Auralis.game.scene.getScene('world').world;return [...w.chunkWorld.chunks.values()].flatMap(c=>c.npcRecords).filter(r=>r.npc.citadelResident&&r.actor?.sprite).length>=9;},undefined,{timeout:35000});
 const art=await p.evaluate(()=>{const w=Auralis.game.scene.getScene('world').world;
  const images=[...w.chunkWorld.chunks.values()].flatMap(c=>c.objects).filter(o=>o.getData?.('velaronAsset'));
  const gate=images.find(o=>o.getData('velaronAsset')==='gatehouse'),bitmap=gate?.frame.source.image;
  const canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;
  const c=canvas.getContext('2d');c.drawImage(bitmap,0,0);
  // Open arch, not an earlier procedural gate or a painted-on background.
  const a=c?.getImageData(bitmap.width*.52,bitmap.height*.62,1,1).data[3];
  const pixel=(x,y)=>c.getImageData(bitmap.width*x/685,bitmap.height*y/483,1,1).data[3];
  return {kinds:[...new Set(images.map(o=>o.getData('velaronAsset')))].sort(),centerAlpha:a,vault:gate?.getData('velaronGateDepth'),plazaAlpha:pixel(83,255),towerAlpha:pixel(190,378),archAlpha:pixel(535,310)};

 });
 assert.deepEqual(art.kinds,['cottage-clay','cottage-teal','gatehouse','hall','market','tower','ward']);assert.equal(art.centerAlpha,0);assert.ok(art.vault>=40);assert.equal(art.plazaAlpha,0);assert.ok(art.towerAlpha>200&&art.archAlpha>200);
 await p.screenshot({path:path.join(output,'gate.png')});
 const touch=await p.context().newCDPSession(p);
 const walk=async (sign,x,timeout=4200)=>{
  const joy=await p.locator('#joy').boundingBox(),ox=joy.x+joy.width/2,oy=joy.y+joy.height/2,r=joy.width*.44;
  const send=(type,touchPoints=[])=>touch.send('Input.dispatchTouchEvent',{type,touchPoints});
  await send('touchStart',[{x:ox,y:oy,id:1}]);await send('touchMove',[{x:ox+sign*r,y:oy+sign*r*.5,id:1}]);
  try{await p.waitForFunction(([x,a])=>{const s=Auralis.game.scene.getScene('world');return a<0?s.hero.x<=x:s.hero.x>=x;},[x,sign],{timeout});}finally{await send('touchEnd');}
 };
 await walk(-1,8632,9000);await p.screenshot({path:path.join(output,'market.png')});
 await walk(-1,8060,18000);await p.screenshot({path:path.join(output,'terrace.png')});
 const metrics=await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world'),c=s.world.content,h=s.hero,w=s.world;
 return {hero:[h.x,h.y],elevation:s.project(h.x,h.y).y-(h.x+h.y)*Math.SQRT1_2/2,npcs:c.npcs.filter(n=>n.townId==='riverhaven').map(n=>[n.id,w.isWalkable(n.x,n.y)]),blocked:[w.isWalkable(8260,13315),w.isWalkable(8850,12930)],stairs:w.isWalkable(8140,12800),calendars:s.world.chunkWorld.chunks.size};});
 console.log(JSON.stringify({metrics,errors}));assert.deepEqual(errors,[]);assert.ok(metrics.elevation<-35);assert.ok(metrics.npcs.every(([,w])=>w));assert.deepEqual(metrics.blocked,[false,false]);assert.equal(metrics.stairs,true);
 await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world');s.world.load({region:'forest',x:7986,y:12416});});
 await p.waitForFunction(()=>{const s=Auralis.game.scene.getScene('world');
  return s.hero.x===7986&&s.hero.y===12416&&[...s.world.chunkWorld.chunks.values()].some(c=>c.objects.some(o=>o.name?.startsWith('velaron-solid-ward-base-x--410')));
 });
 await p.waitForTimeout(500);
 const repaired=await p.evaluate(()=>{
  const s=Auralis.game.scene.getScene('world'),c=s.world.chunkWorld;
  const walls=[...c.cityRuins].filter(r=>r.decoration.style==='citadel-wall');
  const objs=[...c.chunks.values()].flatMap(r=>r.objects);
  const plinths=objs.filter(o=>o.name?.startsWith('velaron-plinth-'));
  return {walls:walls.length,opaque:walls.every(r=>r.image.alpha===1),plinths:plinths.length};
 });
 assert.ok(repaired.walls>12&&repaired.opaque&&repaired.plinths>=12,JSON.stringify(repaired));
 await p.screenshot({path:path.join(output,'north-wall.png')});
 for(const [x,y,name] of [[7773,12439,'armor-and-corner'],[7905,13017,'west-corner'],[8651,12538,'weapon-and-gate']]){
  await p.evaluate(([x,y])=>Auralis.game.scene.getScene('world').world.load({region:'forest',x,y}),[x,y]);
  await p.waitForFunction(([x,y])=>{const s=Auralis.game.scene.getScene('world');return Math.hypot(s.hero.x-x,s.hero.y-y)<45&&s.world.chunkWorld.chunks.size>=10;},[x,y]);
  await p.waitForTimeout(600);
  await p.screenshot({path:path.join(output,name+'.png')});
 }

 for(const [x,y,name] of [[8161,12459,'step-joint'],[8596,12850,'inside-gate'],[8509,12722,'fountain-without-wall']]){
  await p.evaluate(([x,y])=>Auralis.game.scene.getScene('world').world.load({region:'forest',x,y}),[x,y]);
  await p.waitForFunction(([x,y])=>{const s=Auralis.game.scene.getScene('world'),c=s.world.chunkWorld;
   const o=[...c.chunks.values()].flatMap(r=>r.objects);
   return s.hero.x===x&&s.hero.y===y&&o.some(a=>a.name==='velaron-step-joint--410')&&o.some(a=>a.getData?.('velaronGateDepth')>=40);
  },[x,y]);
  await p.waitForTimeout(600);
  await p.screenshot({path:path.join(output,name+'.png')});
 }

 await p.locator('#minimap').tap();
 await p.locator('[data-map-kind="citadel-bridge"]').waitFor({state:'attached'});
 assert.equal(await p.locator('[data-map-kind="citadel-bridge"]').count(),1);
}finally{await b?.close();await s.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
