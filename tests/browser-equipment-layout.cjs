const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');
const {openPausePanel,resumeGame}=require('./panelNavigation.cjs');

(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 const browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
 for(const [classId,width,height] of [['warrior',520,290],['paladin',844,390]]){
  const ctx=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true});
  await ctx.addInitScript(()=>localStorage.setItem('auralis_language','ru'));
  const p=await ctx.newPage();await p.goto(process.env.AURALIS_URL||host.url);
  await p.locator('[data-menu-action=new]').tap();
  await p.locator('.class-card:has(.hero-'+classId+')').tap();
  await p.locator('input').fill('EquipmentQA');
  await p.getByRole('button',{name:'Начать приключение',exact:true}).tap();
  const ready=()=>p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.equipmentPanel&&document.querySelector('#world-loading')?.hidden);
  await ready();
  let slots=p.locator('#potions .quick-item-slot');
  await slots.first().waitFor();
  assert.equal(await slots.count(),2);
  for(const slot of await slots.all()){
   const style=await slot.evaluate(el=>{const s=getComputedStyle(el),r=el.getBoundingClientRect();return [s.borderTopWidth,s.backgroundColor,s.boxShadow,r.width,r.height];});
   assert.deepEqual(style.slice(0,3),['0px','rgba(0, 0, 0, 0)','none']);assert.ok(style[3]>=44&&style[4]>=44);
  }
  await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world');Object.assign(s.hero,{level:56,inventory:['ring_0','ring_1','ring_2','shield_1'].map(id=>({id,rarity:'epic'})),equipment:{}});s.save();});
  const open=()=>openPausePanel(p,'equipment');
  const cell=s=>p.locator('[data-equipment-slot='+s+']');
  await open();
  const cols=[['chest','pants','gloves','boots'],['weapon'],['amulet','ring','ring2','shield']];
  assert.equal(await p.locator('[data-equipment-slot]').count(),9);
  let prevX=-1;
  for(const col of cols){
   let prevBottom=-1, x;
   for(const name of col){
    const rect=await cell(name).boundingBox();x=rect.x;
    assert.ok(x>prevX&&x+rect.width<=width&&rect.y>=prevBottom&&rect.y+rect.height<=height&&rect.height>=44,JSON.stringify({name,rect}));
    prevBottom=rect.y+rect.height;
   }
   prevX=x;
  }
  assert.equal(await cell('shield').isDisabled(),classId!=='paladin');
  const equip=async (slot,index)=>{await cell(slot).tap();if(await p.locator('.equipment-change').count())await p.locator('.equipment-change').tap();await p.locator('[data-equipment-candidate="'+index+'"]').tap();await p.getByRole('button',{name:'Надеть',exact:true}).tap();};
  await equip('ring2',1);await equip('ring',0);await equip('ring2',0);
  if(classId==='paladin')await equip('shield',0);
  const state=()=>p.evaluate(()=>Object.fromEntries(Object.entries(Auralis.game.scene.getScene('world').hero.equipment).map(([k,v])=>[k,v.id])));
  assert.deepEqual(await state(),{ring:'ring_0',ring2:'ring_2',...(classId==='paladin'?{shield:'shield_1'}:{})});
  await p.locator('.equipment-close').tap();await resumeGame(p);
  await p.reload();await p.locator('[data-menu-action=continue]').tap();await p.locator('.slot-row button.primary').first().tap();await ready();
  assert.deepEqual(await state(),{ring:'ring_0',ring2:'ring_2',...(classId==='paladin'?{shield:'shield_1'}:{})});
  await open();await cell('ring2').tap();await p.getByRole('button',{name:'Снять',exact:true}).tap();
  assert.equal((await state()).ring,'ring_0');assert.equal((await state()).ring2,undefined);
  await ctx.close();console.log('PASS',classId,width,height);
 }
 }finally{await browser.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
