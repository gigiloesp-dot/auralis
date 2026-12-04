// Real touchscreen NPC teleport and scroll actions. Prepare positions and
// resources only; verify the former road, the wall gate and a persisted save.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {startServer,launchOptions,openNpc}=require('./browserHarness.cjs');
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 let browser;
 try{
  browser=await chromium.launch(launchOptions);
  const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(process.env.AURALIS_URL||host.url);
  await p.locator('[data-menu-action=new]').tap();
  await p.locator('input').fill('RelocatedCapitalQA');
  await p.locator('.menu-content>button.primary').tap();
  await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.world,undefined,{timeout:90000});
  const cdp=await p.context().newCDPSession(p);
  for(const [region,language] of [['forest','ru'],['north','en'],['ancient','es'],['desert','ru']]){
   const fixture=await p.evaluate(async({region,language})=>{
    const s=Auralis.game.scene.getScene('world'),{CAPITAL_LOCATIONS}=await import('/js/world/capitalLocations.js');
    const {NPCS}=await import('/js/npc/npcData.js'),{NPC_TRAVEL_LINKS,NPC_TRAVEL_RECEIVERS}=await import('/js/world/npcTravelData.js');
    const capital=CAPITAL_LOCATIONS[region],incoming=Object.keys(NPC_TRAVEL_LINKS).find(id=>NPC_TRAVEL_LINKS[id].includes(region));
    const sender=NPCS.find(n=>n.region===incoming&&n.roles.includes('teleporter'));
    const r=NPC_TRAVEL_RECEIVERS.find(r=>r.region===region&&r.home);
    s.setLanguage(language);s.hero.level=56;s.hero.hp=s.hero.maxHp;s.hero.gold=777;
    s.hero.quests={forestWolves:{state:'active',progress:2}};
    s.hero.inventory=[{id:'returnScroll-'+capital.townId,rarity:'common',quantity:2}];
    s.world.load({region:sender.region,x:sender.x,y:sender.y});
    return {capital,sender,r};
   },{region,language});
   await openNpc(p,fixture.sender.id);
   await p.locator('[data-travel-receiver="'+fixture.r.id+'"]').tap();
   await p.waitForFunction(r=>{const h=Auralis.game.scene.getScene('world').hero;return h.region===r.region&&h.x===r.x&&h.y===r.y;},fixture.r);
   const still=await p.evaluate(({r,capital})=>{
    const s=Auralis.game.scene.getScene('world'),c=s.regionContent;
    const chunks=[...s.world.chunkWorld.chunks.values()];
    return {castle:chunks.flatMap(a=>a.data.decorations).filter(d=>d.id===capital.townId+'-capital-castle').length,
     arrival:chunks.flatMap(a=>a.objects).some(o=>o.getData?.('arrivalReceiver')===r.id),
     residents:c.npcs.filter(n=>n.townId===capital.townId).every(n=>Math.hypot(n.x-r.x,n.y-r.y)<c.towns.find(t=>t.id===capital.townId).safeRadius)};
   },fixture);
   assert.deepEqual(still,{castle:1,arrival:true,residents:true});
   const approach=await p.evaluate(({region,capital})=>{
    const s=Auralis.game.scene.getScene('world'),road=s.regionContent.roads.find(r=>r.id===region+'-capital-approach'),from=road.points.at(-2),to=road.points.at(-1),d=Math.hypot(to.x-from.x,to.y-from.y),ux=(to.x-from.x)/d,uy=(to.y-from.y)/d;
    const start={x:to.x-ux*570,y:to.y-uy*570};
    s.world.load({region,...start});
    return {start,ux,uy};
   },{region,capital:fixture.capital});
   const joy=await p.locator('#joy').boundingBox(),sx=approach.ux-approach.uy,sy=(approach.ux+approach.uy)/2,l=Math.hypot(sx,sy);
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:joy.x+joy.width*.5+sx/l*joy.width*.24,y:joy.y+joy.height*.5+sy/l*joy.width*.24}]});
   try{
    await p.waitForFunction(({start,ux,uy})=>{
     const h=Auralis.game.scene.getScene('world').hero;return (h.x-start.x)*ux+(h.y-start.y)*uy>190;
    },approach,{timeout:9000});
   }finally{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
   await p.evaluate(({region,capital})=>{
    const s=Auralis.game.scene.getScene('world');s.world.load({region,...capital.old});
    // The test changes no live slot. Use the actual inventory button below.
    s.inventoryPanel.show();
   },{region,capital:fixture.capital});
   const old=await p.evaluate(({old,townId})=>{
    const s=Auralis.game.scene.getScene('world'),h=s.hero,data=[...s.world.chunkWorld.chunks.values()].map(q=>q.data);
    return {position:[h.x,h.y],npcs:data.flatMap(c=>c.npcs).filter(n=>n.townId===townId).length,buildings:data.flatMap(c=>c.decorations).filter(d=>d.id?.startsWith(townId+'-capital-')).length};
   },fixture.capital);
   assert.deepEqual(old,{position:[fixture.capital.old.x,fixture.capital.old.y],npcs:0,buildings:0});
   await p.locator('.inventory-cell.occupied').first().tap();
   await p.locator('.item-actions button.primary').tap();
   await p.waitForFunction(r=>{const s=Auralis.game.scene.getScene('world'),h=s.hero;return h.region===r.region&&h.x===r.x&&h.y===r.y&&h.inventory[0]?.quantity===1&&!s.inventoryPanel.opened;},fixture.r);
   const current=await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world'),h=s.hero;return {gold:h.gold,progress:h.quests.forestWolves.progress};});
   assert.deepEqual(current,{gold:777,progress:2});
   if(process.env.AURALIS_CAPITAL_SHOTS)await p.screenshot({path:path.join(process.env.AURALIS_CAPITAL_SHOTS,region+'.png')});
   console.log('PASS',region,language,'actual NPC teleport, touch through gate, former road, one scroll consumed');
  }
  await p.reload();await p.locator('[data-menu-action=continue]').tap();
  await p.locator('.slot-row').filter({hasText:'RelocatedCapitalQA'}).locator('button.primary').tap();
  await p.waitForFunction(()=>Auralis.game.scene.getScene('world')?.hero?.region==='desert');
  const saved=await p.evaluate(()=>{const h=Auralis.game.scene.getScene('world').hero;return [h.x,h.y,h.inventory[0].quantity,h.quests.forestWolves.progress];});
  assert.deepEqual(saved,[1780,9700,1,2]);assert.deepEqual(errors,[]);
  console.log('PASS persisted location, item quantity and quest progress');
 }finally{await browser?.close();await host?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
