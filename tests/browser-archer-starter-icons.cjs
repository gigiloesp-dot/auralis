const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');
const keys=['archer-chest','archer-cuffs','archer-pants','archer-boots','archer-shortbow-a'];
const slots=['chest','gloves','pants','boots','weapon'];
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 const browser=await chromium.launch(launchOptions);
 try{
  const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}});
  const errors=[];p.on('pageerror',err=>errors.push(err.message));
  await p.goto(process.env.AURALIS_URL||host.url);
  await p.locator('[data-menu-action=new]').tap();
  await p.locator('.class-card:has(.hero-archer)').tap();
  await p.locator('input').fill('StarterIconQA');
  await p.getByRole('button',{name:'Начать приключение',exact:true}).tap();
  await p.waitForFunction(()=>!!window.Auralis?.game.scene.getScene('world').inventoryPanel);
  await p.locator('#pause-btn').tap();await p.locator('[data-pause-action=inventory]').tap();
  const bag=p.locator('#inventory-panel');
  await bag.locator('[data-starter-gift]').tap();
  await bag.locator('[data-starter-gift-claim]').tap();
  const portraits=[];
  for(const key of keys){
   const icon=bag.locator('.inventory-cell svg[data-fitted-art="'+key+'"]');
   assert.equal(await icon.count(),1,key);
   portraits.push(await icon.evaluate(n=>n.innerHTML));
   await icon.locator('..').locator('..').tap();
   assert.equal(await bag.locator('.item-detail svg[data-fitted-art="'+key+'"]').evaluate(n=>n.innerHTML),portraits.at(-1));
   await bag.getByRole('button',{name:'Надеть',exact:true}).tap();
  }
  await p.locator('.inventory-heading button').tap();
  if(!await p.locator('[data-pause-action=equipment]').isVisible())await p.locator('#pause-btn').tap();
  await p.locator('[data-pause-action=equipment]').tap();
  const panel=p.locator('#equipment-panel');
  await p.waitForFunction(()=>document.querySelector('.equipment-avatar')?.dataset.previewStatus==='ready');
  for(const [i,slot] of slots.entries()){
   const icon=panel.locator('[data-equipment-slot="'+slot+'"] svg');
   assert.equal(await icon.getAttribute('data-fitted-art'),keys[i],slot);
   assert.equal(await icon.evaluate(n=>n.innerHTML),portraits[i],slot);
  }
  assert.deepEqual(errors,[]);
  console.log('PASS Android landscape, real starter chest, five matching icons across inventory, item details, and equipped Character slots');
 }finally{await browser.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
