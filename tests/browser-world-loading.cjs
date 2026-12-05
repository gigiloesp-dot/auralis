const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer,openNpc}=require('./browserHarness.cjs');
const {openPausePanel}=require('./panelNavigation.cjs');
const regions=[
 ['forest','ru','Лесная долина'],['north','en','Northern lands'],
 ['ancient','es','Tierras antiguas'],['desert','ru','Пустынные земли'],
];
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 const browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:740,height:360},screen:{width:740,height:360}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{
   window.loadingFrames=[];
   const record=()=>{
    const el=document.querySelector('#world-loading'),last=loadingFrames.at(-1),s=window.Auralis?.game.scene.getScene('world');
    if(el){
     const key=el.dataset.ticket,stage=el.dataset.stage,progress=Number(el.dataset.progress),visible=!el.hidden;
     if(!last||last.key!==key||last.visible!==visible||last.progress!==progress||last.region!==s?.hero?.region){
      const world=!!s?.world?.chunkWorld?.chunks?.size,hero=!!(s?.rig?.paintedActive||s?.rig?.root?.list?.length);
      loadingFrames.push({key,stage,progress,visible,world,hero,region:s?.hero?.region,
       name:el.querySelector('h1')?.textContent,wish:el.querySelector('.world-loading-wish')?.textContent,
       tip:el.querySelector('.world-loading-tip')?.textContent,style:getComputedStyle(el).getPropertyValue('--load-deep'),
       theme:el.dataset.region,position:s?.hero?{x:s.hero.x,y:s.hero.y}:null});
     }
    }
    requestAnimationFrame(record);
   };
   requestAnimationFrame(record);
  });
  await p.goto(process.env.AURALIS_URL||host.url);
  await p.locator('[data-menu-action=new]').tap();
  await p.locator('input').fill('RouteCoverQA');
  await p.locator('.menu-content>button.primary').tap();
  const cover=p.locator('#world-loading');
  async function finished(region,name,{wasDifferent=false,worldRegion=region}={}){
   await p.waitForFunction(({region,worldRegion})=>{
    const f=window.loadingFrames.at(-1);return f&&f.region===worldRegion&&f.theme===region&&f.progress===100&&!f.visible;
   },{region,worldRegion},{timeout:35000});
   const list=await p.evaluate(()=>{const last=loadingFrames.at(-1);return loadingFrames.filter(x=>x.key===last.key);});
   assert.ok(list.some(x=>x.visible&&x.progress<100&&x.name===name&&x.tip?.length>20&&x.wish?.length>10),'visible route card and copy');
   assert.ok(list.some(x=>x.visible&&x.progress===100&&x.hero&&x.world),'100% only with world and actor');
   assert.equal(list.at(-1).visible,false);
   if(wasDifferent)assert.ok(list.some(x=>x.visible&&x.region!==worldRegion)&&list.find(x=>x.region===worldRegion)?.visible,'covered before move');
   assert.ok(list.every((x,i)=>i===0||x.progress>=list[i-1].progress),'percent must never go backwards');
   assert.equal(await cover.isVisible(),false);
   return list[0].style;
  }
  await finished('forest','Лесная долина');
  const styles=new Set();
  for(const [region,language,name] of regions){
   const f=await p.evaluate(async({region,language})=>{
    const s=Auralis.game.scene.getScene('world'),{NPCS}=await import('/js/npc/npcData.js'),{NPC_TRAVEL_LINKS,NPC_TRAVEL_RECEIVERS}=await import('/js/world/npcTravelData.js');
    const incoming=Object.keys(NPC_TRAVEL_LINKS).find(id=>NPC_TRAVEL_LINKS[id].includes(region));
    const sender=NPCS.find(n=>n.region===incoming&&n.roles.includes('teleporter'));
    const target=NPC_TRAVEL_RECEIVERS.find(r=>r.region===region&&r.home);
    localStorage.setItem('auralis_language',language);s.setLanguage(language);
    s.hero.level=56;s.hero.gold=777;s.world.load({region:sender.region,x:sender.x,y:sender.y});
    return {sender,target};
   },{region,language});
   await openNpc(p,f.sender.id);
   await p.locator('[data-travel-receiver="'+f.target.id+'"]').tap();
   if(process.env.AURALIS_LOADING_QA){
    await cover.waitFor({state:'visible'});
    await p.screenshot({path:process.env.AURALIS_LOADING_QA+'/'+region+'.png'});
   }
   styles.add(await finished(region,name,{wasDifferent:true}));
   assert.equal(await p.evaluate(()=>Auralis.game.scene.getScene('world').hero.gold),777);
   if(region==='north'||region==='desert'){
    await p.reload();await p.locator('[data-menu-action=continue]').tap();
    await p.locator('.slot-row').filter({hasText:'RouteCoverQA'}).locator('button.primary').tap();
    await finished(region,name);
   }
  }
  assert.equal(styles.size,4);
  // From a paused inventory: consume exactly one return scroll and do not
  // reveal the pause menu or an old map after the destination is ready.
  await p.evaluate(()=>{
   const s=Auralis.game.scene.getScene('world');s.hero.inventory=[{id:'returnScroll-riverhaven',rarity:'common',quantity:2}];
  });
  await openPausePanel(p,'inventory');
  await p.locator('.inventory-cell.occupied').first().tap();
  await p.locator('.item-detail .item-actions button.primary').tap();
  await finished('forest','Лесная долина',{wasDifferent:true});
  assert.deepEqual(await p.evaluate(()=>{
   const s=Auralis.game.scene.getScene('world');return {scene:s.hero.region,count:s.hero.inventory[0].quantity,paused:s.scene.isPaused()};
  }),{scene:'forest',count:1,paused:false});
  const dungeon=await p.evaluate(async()=>{
   const s=Auralis.game.scene.getScene('world'),{DUNGEONS}=await import('/js/dungeons/dungeonData.js');
   const d=DUNGEONS.find(d=>d.region==='forest');
   s.world.load({region:d.region,x:d.x,y:d.y});s.hero.level=56;s.hero.hp=s.hero.maxHp;s.dungeonPanel.update();
   return d.id;
  });
  await p.locator('.dungeon-interact:visible').tap();
  await p.locator('.dungeon-difficulties button').first().tap();
  await finished('forest','Лесная долина',{wasDifferent:true,worldRegion:'dungeon:'+dungeon+':easy'});
  await p.evaluate(()=>{
   const s=Auralis.game.scene.getScene('world'),exit=s.regionContent.exit;
   Object.assign(s.hero,{x:exit.x,y:exit.y,hp:s.hero.maxHp});s.dungeonPanel.update();
  });
  await p.locator('.dungeon-interact:visible').tap();
  await finished('forest','Лесная долина',{wasDifferent:true});
  // Start loading a valid NPC route, then force a failure after the new
  // world has staged. The old town, save and travel dialog must return.
  const rollback=await p.evaluate(async()=>{
   const s=Auralis.game.scene.getScene('world'),{NPCS}=await import('/js/npc/npcData.js');
   const sender=NPCS.find(n=>n.region==='forest'&&n.roles.includes('teleporter'));
   s.world.load({region:sender.region,x:sender.x,y:sender.y});s.save();
   const original=s.world.load;
   let once=false;
   s.world.load=function(...args){
    const value=original.apply(this,args);
    if(!once){once=true;throw Error('Injected destination load failure');}
    this.load=original;return value;
   };
   return {id:sender.id,x:s.hero.x,y:s.hero.y};
  });
  await openNpc(p,rollback.id);
  const oldTicket=await cover.getAttribute('data-ticket');
  await p.locator('[data-travel-group=regions] [data-travel-receiver]').first().tap();
  await p.waitForFunction(old=>{
   const cover=document.querySelector('#world-loading'),s=Auralis.game.scene.getScene('world');
   return cover.dataset.ticket!==old&&cover.hidden&&s.npcPanel.opened;
  },oldTicket);
  const restored=await p.evaluate(()=>{const h=Auralis.game.scene.getScene('world').hero,s=Auralis.Save.load();return {region:h.region,x:h.x,y:h.y,saved:s.region};});
  assert.deepEqual(restored,{region:'forest',x:rollback.x,y:rollback.y,saved:'forest'});
  assert.deepEqual(errors,[]);
  console.log('PASS four distinct route screens, RU/EN/ES, new and resumed saves, 4 NPC trips paused-inventory return scroll, dungeon entry/exit and rollback; progress monotone and 100% after destination pose and chunks');
 }finally{await browser.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
