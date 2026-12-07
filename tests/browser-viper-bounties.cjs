const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions,openNpc}=require('./browserHarness.cjs');
(async()=>{
 const server=await startServer();
 const browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390}}),errors=[];
  p.on('pageerror',err=>errors.push(err.message));
  await p.goto(server.url);await p.locator('[data-menu-action=new]').tap();
  await p.locator('input').fill('VardenQA');await p.locator('.menu-content>button.primary').tap();
  const ready=()=>p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.npcPanel&&document.querySelector('#world-loading')?.hidden,undefined,{timeout:55000});
  await ready();
  const atNpc=async level=>{
   await p.evaluate(level=>{const s=Auralis.game.scene.getScene('world');s.hero.level=level;s.hero.hp=s.hero.maxHp;s.world.load({region:'forest',x:8107,y:12468});},level);
   await openNpc(p,'riverhaven-varden');
  };
  const all=p.locator('.npc-panel [data-quest-id^="viper-bounty-"]');
  const card=mode=>p.locator(`[data-quest-id="viper-bounty-${mode}"]`);
  for(const [level,count] of [[34,0],[35,1],[45,2],[55,3]]){
   await atNpc(level);assert.equal(await all.count(),count);
   if(level===55)for(const mode of ['easy','medium','hard'])await card(mode).locator('[data-quest-accept]').tap();
   await p.locator('[data-npc-close]').tap();
  }
  for(const [index,[mode,gold,amount]] of [['hard',110000,20],['medium',75000,15],['easy',40000,10]].entries()){
   const before=await p.evaluate(async()=>{
    const s=Auralis.game.scene.getScene('world'),{VIPER_KEEP}=await import('/js/dungeons/viperKeep.js');
    s.world.load(VIPER_KEEP.returnLocation);
    return {potions:structuredClone(s.hero.potions)};
   });
   await p.locator('.dungeon-interact.active-interaction').tap();await p.locator(`[data-viper-difficulty="${mode}"]`).tap();await ready();
   const goldBefore=await p.evaluate(mode=>{
    const s=Auralis.game.scene.getScene('world'),h=s.hero,c=s.regionContent,b=c.bosses?.[0];
    if(c.difficulty!==mode||!c.viperKeep)throw Error('wrong variant');
    Object.assign(h,{x:b.x-75,y:b.y,hp:h.maxHp});
    s.world.chunkWorld.update(h,undefined,true);s.monsters.update(s.playNow,0);
    const m=s.monsters.monsters.find(m=>m.id===b.id);s.monsters.hit(m,20000000,s.playNow);
    Object.assign(h,{x:c.exit.x,y:c.exit.y,hp:h.maxHp});s.world.chunkWorld.update(h,undefined,true);
    return h.gold;
   },mode);
   await p.getByRole('button',{name:'Покинуть подземелье',exact:true}).tap();await ready();
   await p.waitForFunction(()=>Auralis.game.scene.getScene('world').hero.region==='forest');
   await atNpc(55);
   assert.equal(await all.count(),3);
   assert.equal(await p.locator('[data-quest-claim]').count(),1);
   await card(mode).locator('[data-quest-claim]').tap();
   const after=await p.evaluate(id=>{
    const h=Auralis.game.scene.getScene('world').hero,saved=Auralis.Save.load();
    return {gold:h.gold,potions:h.potions,saved:saved.quests['viper-bounty-'+id]?.state};
   },mode);
   assert.equal(after.gold-goldBefore,gold);
   for(const resource of ['hp','mp'])assert.equal(after.potions[resource]-before.potions[resource],amount);
   assert.equal(after.saved,'claimed');
   await p.locator('[data-npc-close]').tap();
   console.log('PASS matching snake quest via real NPC, save and actual dungeon completion',mode);
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close();await server.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
