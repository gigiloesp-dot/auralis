const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions,openNpc}=require('./browserHarness.cjs');
(async()=>{
 const server=await startServer();
 const browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390}}),errors=[];
  p.on('pageerror',err=>errors.push(err.message));
  await p.goto(server.url);
  await p.locator('[data-menu-action=new]').tap();
  await p.locator('input').fill('GalaQA');
  await p.locator('.menu-content>button.primary').tap();
  await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.npcPanel&&document.querySelector('#world-loading')?.hidden,undefined,{timeout:55000});
  const tiers=await p.evaluate(async()=>(await import('/js/equipment/galaKeys.js')).GALA_KEY_TIERS);
  for(const [index,tier] of tiers.entries()){
   const quantity=index===1?1:2;
   const drop=await p.evaluate(async({tier,quantity})=>{
    const {createCatacombContent}=await import('/js/dungeons/catacombData.js'),{consumableEventRoll}=await import('/js/loot/groundConsumables.js');
    const s=Auralis.game.scene.getScene('world'),h=s.hero,c=createCatacombContent(tier.catacomb,5),d=c.bosses[0];
    h.level=56;h.hp=h.maxHp=10000;
    h.dungeonSession={dungeonId:c.dungeonId,farmCatacomb:true,floor:5,difficulty:'easy'};
    s.world.load({region:c.id,x:d.x-66,y:d.y},c);
    const m=s.monsters.monsters.find(m=>m.id===d.id);
    if(!m?.alive)throw Error('Missing keeper');
    // Set only the exact death event timestamp to hit the intended deterministic loot bucket.
    const real=Date.now;let timestamp=real()-1000;
    for(;;timestamp++){const v=consumableEventRoll(m.key,timestamp,'gala-key-fragment-v1');if(quantity===2?v<.05:v>=.05&&v<.2)break;}
    try{Date.now=()=>timestamp;s.monsters.hit(m,20000000,s.playNow);}finally{Date.now=real;}
    const fragment=Object.values(h.worldState.groundLoot.drops).find(d=>d.region===c.id&&d.item.id===tier.part);
    if(!fragment)throw Error('Missing boss fragment drop');
    return {...fragment,delay:m.respawnAt-timestamp};
   },{tier,quantity});
   assert.equal(drop.item.quantity,quantity);assert.equal(drop.delay,600000);
   await p.waitForFunction(id=>Auralis.game.scene.getScene('world').groundLoot.markers.has(id),drop.id);
   // The synthetic boss setup skips walking the floor; open the nearby
   // drop using the live loot controller, then use the real pickup button.
   assert.ok(await p.evaluate(id=>Auralis.game.scene.getScene('world').groundLoot.open(id).ok,drop.id));
   await p.locator(`[data-loot-id="${drop.id}"] [data-loot-action=pickup]`).tap();
   const close=p.locator('.loot-panel [data-loot-action=close]');if(await close.isVisible())await close.tap();
   const count=await p.evaluate(id=>Auralis.game.scene.getScene('world').hero.inventory.find(x=>x.id===id)?.quantity,tier.part);
   assert.equal(count,quantity);
  }
  const shop=await p.evaluate(async tiers=>{
   const s=Auralis.game.scene.getScene('world'),h=s.hero,{npcShopCategory}=await import('/js/npc/shopCategories.js');
   h.dungeonSession=null;h.returnLocation=null;
   s.world.load({region:'forest',x:8367,y:12800});
   const npc=s.world.npcResidents().find(n=>npcShopCategory(n)==='consumables');
   if(!npc)throw Error('Missing consumables vendor');
   s.world.load({region:'forest',x:npc.x,y:npc.y});
   for(const t of tiers)h.inventory.find(x=>x.id===t.part).quantity=4;
   return npc.id;
  },tiers);
  await openNpc(p,shop);
  const panel=p.locator('.npc-panel');
  await panel.locator('[data-npc-service=craft]').tap();
  await panel.locator('[data-craft-key=galaKey]').tap();
  for(const t of tiers){
   await panel.locator(`[data-craft-key="${t.level}"]`).tap();
   await panel.locator(`[data-craft-recipe="${t.key}:common"]`).tap();
   await panel.locator(`[data-craft-material="${t.part}"]`).tap();
   assert.match(await panel.locator('.npc-craft-source').innerText(),/15\s*%/);
   assert.match(await panel.locator('.npc-craft-source').innerText(),/5\s*%/);
   await panel.locator('[data-craft-create]').tap();
   await p.locator('[data-npc-trade-confirm]').tap();
   assert.match(await panel.locator('.npc-craft-feedback').innerText(),/Создано/);
  }
  const durable=await p.evaluate(tiers=>{
   const inventory=Auralis.Save.load().inventory;
   return tiers.every(t=>inventory.some(x=>x.id===t.key&&x.quantity===1)&&!inventory.some(x=>x.id===t.part));
  },tiers);
  assert.equal(durable,true);assert.deepEqual(errors,[]);
  console.log('PASS mobile touch: fragments from all three bosses, pickup, exact crafting and persisted keys');
 }finally{await browser.close();await server.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
