const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 let browser;
 try{
  browser=await chromium.launch(launchOptions);
  const page=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(process.env.AURALIS_URL||host.url);
  await page.getByRole('button',{name:'Продолжить',exact:true}).tap();
  await page.getByRole('button',{name:'Создать персонажа',exact:true}).first().tap();
  await page.locator('input').fill('BossBalanceQA');
  await page.getByRole('button',{name:'Начать приключение',exact:true}).tap();
  await page.waitForFunction(()=>Auralis.game.scene.getScene('world')?.hero?.name==='BossBalanceQA');
  const data=await page.evaluate(async()=>{
   const s=Auralis.game.scene.getScene('world');
   const {DUNGEONS}=await import('/js/dungeons/dungeonData.js');
   const read=m=>[m.maxHp,m.attack,m.hp];
   // Disposable QA descriptors at the current hero; the real spawn and HUD
   // path supplies stats. Then use the actual first dungeon entrance.
   const refs=[[9,null],[10,null],[1,'mini'],[1,'world']].map(([level,bossType],i)=>{
    const m=s.monsters.spawn({id:'qa-'+i,type:'forestWolf',level,bossType,x:s.hero.x+50+i*15,y:s.hero.y+70});
    return read(m);
   });
   const first=DUNGEONS[0];s.hero.level=first.level;s.world.load({region:first.region,x:first.x,y:first.y});
   const result=s.enterDungeon(first.id,'easy');
   if(!result.ok)throw Error('Dungeon entry: '+result.reason);
   const desc=s.regionContent.bosses[0];
   const boss=s.monsters.monsters.find(m=>m.id===desc.id)||s.monsters.spawn(desc);
   return {refs,inside:s.regionContent.dungeon?.id??s.hero.region,dungeon:read(boss),bossType:boss.kind.bossType};
  });
  assert.deepEqual(data.refs,[[193,20,193],[657,22,657],[1800,12,1800],[3600,12,3600]]);
  assert.equal(data.bossType,'dungeon');assert.ok(data.dungeon[0]>=1000&&data.dungeon[0]===data.dungeon[2]);
  assert.deepEqual(errors,[]);
  console.log('PASS mobile world and dungeon spawned unchanged boss HP and halved boss attack',JSON.stringify(data));
 }finally{if(browser)await browser.close();if(host)await host.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
