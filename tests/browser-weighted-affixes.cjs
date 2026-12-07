const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
(async()=>{
 const server=await startServer();
 const browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390}}),errors=[];
  p.on('pageerror',err=>errors.push(err.message));
  await p.goto(server.url);await p.locator('[data-menu-action=new]').tap();
  await p.locator('input').fill('AffixQA');await p.locator('.menu-content>button.primary').tap();
  await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.inventoryPanel&&document.querySelector('#world-loading')?.hidden,undefined,{timeout:55000});
  const generated=await p.evaluate(async()=>{
   const s=Auralis.game.scene.getScene('world'),h=s.hero,{testGearPatch}=await import('/js/systems/testGear.js');
   h.level=56;h.inventory=[];
   for(const [id,draw] of [['weapon_warrior_11',.49],['weapon_warrior_11',.95],['chest_11',.9]]){
    const {patch}=testGearPatch(h,id,'legendary',()=>draw);
    if(!patch)throw Error('Missing fixture item '+id);
    Object.assign(h,patch);
   }
   s.save();return h.inventory.map(x=>x.affix);
  });
  assert.match(generated[0],/^attack3[0-9]$/);assert.equal(generated[1],'speed5');assert.match(generated[2],/^defense[67][0-9]$/);
  for(const [i,bonus] of ['Атака +'+generated[0].slice(6),'Скорость атаки +5%','Защита +'+generated[2].slice(7)].entries()){
   await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world');s.inventoryPanel.close();s.inventoryPanel.show();});
   await p.locator(`[data-bag-slot="${i}"]`).tap();
   const detail=p.locator('#inventory-panel .item-detail');
   assert.ok((await detail.innerText()).includes(bonus));
   assert.ok((await detail.innerText()).includes('Доп. бонус'));
  }
  assert.deepEqual(errors,[]);
  console.log('PASS three rolled affixes shown in actual mobile item details',generated.join(','));
 }finally{await browser.close();await server.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
