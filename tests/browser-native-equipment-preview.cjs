const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');
const {openPausePanel}=require('./panelNavigation.cjs');
const fs=require('node:fs/promises');
const classes=['cannoneer','warrior','archer','assassin','mage','paladin'];
const expectedNative={cannoneer:[['actor-cannoneer-base','192x256'],['actor-equipment-preview-native','192x262']],warrior:[['actor-warrior-base','192x256'],['actor-equipment-preview-native','440x310']]};
(async()=>{
 const external=process.env.AURALIS_URL,host=external?null:await startServer();
 const browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  for(const id of classes.filter(id=>!process.env.AURALIS_PREVIEW_CLASS||id===process.env.AURALIS_PREVIEW_CLASS)){
   const page=await browser.newPage({...devices['Pixel 7'],deviceScaleFactor:2,viewport:{width:844,height:290},screen:{width:844,height:290}});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(external||host.url);
   await page.locator('[data-menu-action=new]').tap();
   await page.locator('.class-card:has(.hero-'+id+')').tap();
   await page.locator('input').fill('QualityPreview');
   await page.locator('.menu-content>button.primary').tap();
   await page.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.rig?.paintedActive&&document.querySelector('#world-loading')?.hidden,{},{timeout:65000});
   await openPausePanel(page,'equipment');
   const panel=page.locator('#equipment-panel'),avatar=panel.locator('.equipment-avatar');
   const ready=()=>page.waitForFunction(()=>{
    const img=document.querySelector('#equipment-panel .equipment-avatar');return img?.dataset.previewStatus==='ready'&&img.complete&&img.naturalWidth===640;
   });
   const capture=async (tag,tier)=>{
    await page.evaluate(async({id,tier})=>{
     const s=Auralis.game.scene.getScene('world');
     s.hero.equipment=tier===null?{}:Object.fromEntries(['weapon','chest','pants','gloves','boots',...(id==='paladin'?['shield']:[])].map(slot=>[slot,{
      id:(slot==='weapon'?'weapon_'+id:slot)+'_'+tier,
      rarity:tier===0?'common':'legendary',quantity:1,refinement:tier===0?0:8
     }]));
     s.equipmentPanel.render();
    },{id,tier});
    await ready();
    const [key,size,gear,height]=await avatar.evaluate(n=>[n.dataset.previewSource,n.dataset.previewSourceSize,JSON.parse(n.dataset.previewEquipment),n.naturalHeight]);
    assert.equal(height,520);
    if(expectedNative[id])assert.deepEqual([key,size],expectedNative[id][tier===null?0:1]);
    else assert.ok(size.split('x').map(Number).every(v=>v>=190),key+' '+size);
    assert.equal(gear.weapon?.id,tier===null?undefined:'weapon_'+id+'_'+tier);
    assert.ok(await page.evaluate(()=>Auralis.game.scene.getScene('world').equipmentPanel.preview.resources===null));
    if(process.env.AURALIS_PREVIEW_CAPTURES){
     const path=process.env.AURALIS_PREVIEW_CAPTURES;await fs.mkdir(path,{recursive:true});
     await panel.screenshot({path:path+'/'+id+'-'+tag+'.png'});
    }
    const hash=await avatar.getAttribute('src');
    console.log(id,tag,key,size);
    return hash;
   };
   const bare=await capture('bare',null),starter=await capture('starter',0),tier=await capture('tier',11);
   assert.notEqual(bare,starter);assert.notEqual(starter,tier);
   assert.ok(await panel.locator('[data-refinement-slot=weapon]').count());
   assert.deepEqual(errors,[]);
   await page.close();
  }
 }finally{await browser.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
