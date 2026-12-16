const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');
(async()=>{
 const external=process.env.AURALIS_URL,server=external?null:await startServer();
 let browser;
 try{
  browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(external||server.url,{waitUntil:'domcontentloaded'});
  await p.locator('[data-menu-action=new]').tap();
  await p.locator('input').fill('PvEBalanceQA');
  await p.locator('.menu-content>button.primary').tap();
  await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.world && document.querySelector('#world-loading')?.hidden,null,{timeout:85000});
  const result=await p.evaluate(async()=>{
   const s=Auralis.game.scene.getScene('world');
   const {getRegionContent}=await import('/js/world/regionContent.js');
   const {createCharacter}=await import('/js/characters/Character.js');
   const {equipmentSummary}=await import('/js/ui/equipmentUiActions.js');
   const desc=getRegionContent('desert').camps.flatMap(c=>c.spawns).find(m=>m.speciesId==='desert-species-023'&&m.level===56);
   if(!desc)throw Error('Missing Lv56 mantis spawn');
   const epic=id=>({id,quantity:1,rarity:'epic'});
   const test=(classId,level,tier)=>{
    const equip=Object.fromEntries(['chest','pants','boots','gloves',...(classId==='paladin'?['shield']:[])].map(k=>[k,epic(k+'_'+tier)]));
    equip.weapon=epic('weapon_'+classId+'_'+tier);
    Object.assign(s.hero,createCharacter({classId,level,region:'desert',x:desc.x,y:desc.y,equipment:equip}));
    s.world.load();
    s.monsters.stream.update();
    const m=s.monsters.monsters.find(x=>x.id===desc.id);
    if(!m)throw Error('No actual mantis in streamed camp');
    const before=s.hero.hp;
    s.monsters.hurtHero(m.kind.attack,s.playNow,false,m);
    const damage=before-s.hero.hp,armor=equipmentSummary(s.hero).defense;
    return {classId,damage,armor};
   };
   return [test('paladin',56,11),test('cannoneer',56,11)];
  });
  assert.deepEqual(result.map(x=>x.damage),[100,190]);assert.deepEqual(errors,[]);
  console.log('PASS actual deployed-style runtime, real desert camp and physical hit handler',result);
 }finally{await browser?.close();await server?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
