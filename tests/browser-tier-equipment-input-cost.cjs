const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');
const {openPausePanel,resumeGame}=require('./panelNavigation.cjs');
const classes=['archer','warrior'];
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 const browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
 for(const classId of classes){
  const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(process.env.AURALIS_URL||host.url);
  await p.locator('[data-menu-action=new]').tap();
  await p.locator('.class-card:has(.hero-'+classId+')').tap();
  await p.locator('input').fill(classId==='archer'?'ArcherGearQA':'WarriorGearQA');
  await p.locator('.menu-content>button.primary').tap();
  await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.rig?.paintedActive);
  const checks=[];
  for(let tier=1;tier<=11;tier++){
   checks.push(await p.evaluate(({tier,classId})=>{
    const scene=Auralis.game.scene.getScene('world'),h=scene.hero,a=scene.rig.painted,gl=scene.game.renderer.gl;
    h.level=56;
    if(!gl)throw Error('WebGL renderer required');
    const slots=['chest','pants','gloves','boots','weapon'];
    const piece=(slot,n)=>({id:(slot==='weapon'?'weapon_'+classId:slot)+'_'+n,rarity:n>5?'legendary':'epic',quantity:1});
    const same=Object.fromEntries(slots.map(slot=>[slot,piece(slot,tier)]));
    const mixed=Object.fromEntries(slots.map((slot,i)=>[slot,piece(slot,1+(tier-1+i*3)%11)]));
    const rings={ring:{id:'ring_'+tier,rarity:'epic',quantity:1},amulet:{id:'amulet_'+tier,rarity:'epic',quantity:1}};
    const orig=gl.texImage2D,sub=gl.texSubImage2D;
    let uploads=0,poses=0;
    gl.texImage2D=function(...v){uploads++;return orig.apply(this,v);};
    gl.texSubImage2D=function(...v){uploads++;return sub.apply(this,v);};
    function check(ok,why){if(!ok)throw Error(classId+' tier '+tier+': '+why);}
    function valid(slot){
     if(slot==='weapon')return a.layers.hasWeapon&&(classId==='archer'?a.layers.starterBowArt?.visible:a.tierSword?.blade?.visible);
     return classId==='archer'?a.wardrobe.drawn.has(slot):a.layers.reference.replaces(slot);
    }
    function step(state,d,pace=0,n=0){
     if(classId==='archer')a.refreshPhase=(n+.55)/24;
     else a.swordsmanPhase=(n+.55)/24;
     a.update(state,d*Math.PI/4,.016,{joystickMagnitude:pace,travelDistance:0});
     poses++;
    }
    const sweep=()=>{
     for(let d=0;d<8;d++)for(const pace of [.35,1])for(let n=0;n<24;n++)step('run',d,pace,n);
    };
    function runSet(items){
     h.equipment={...items};step('idle',2);
     check(Object.keys(items).filter(slot=>slots.includes(slot)).every(valid),'missing equipped art at idle');
     const coldStart=uploads;sweep();const cold=uploads-coldStart;
     const warmStart=uploads;sweep();sweep();const warm=uploads-warmStart;
     check(warm===0,'re-uploading warm gait textures: '+warm);
     if(classId==='warrior')check(cold===0,'runtime texture during Swordsman gait: '+cold);
     return cold;
    }
    try{
     const mixCold=runSet({...mixed,...rings});
     // Each item alone still uses the selected slot; don't infer coverage
     // just from seeing a matching costume with all five pieces on.
     for(const slot of slots){
      h.equipment={[slot]:same[slot]};step('idle',2);check(valid(slot),'standalone '+slot);
      for(const d of [0,2,4,6]){step('run',d,.35,8);step('run',d,1,13);check(valid(slot),'moving standalone '+slot);}
      check(!slots.some(other=>other!==slot&&valid(other)),'unequipped piece remains '+slot);
     }
     const sameCold=runSet({...same,...rings});
     return {tier,sameCold,mixCold,poses};
    }finally{gl.texImage2D=orig;gl.texSubImage2D=sub;}
   },{tier,classId}));
   await openPausePanel(p,'equipment');
   await p.waitForFunction(()=>document.querySelector('.equipment-avatar')?.dataset.previewStatus==='ready',null,{timeout:10000});
   const e=p.locator('#equipment-panel');const html=await e.locator('.equipment-avatar').getAttribute('data-preview-equipment');
   assert.equal(Object.keys(JSON.parse(html)).length,7);
   assert.equal(JSON.parse(html).weapon.id,'weapon_'+classId+'_'+tier);
   await e.locator('header button').tap();await resumeGame(p);
  }
  assert.deepEqual(errors,[]);
  console.log(classId,JSON.stringify({tiers:checks.length,totalPoses:checks.reduce((s,n)=>s+n.poses,0),singlePieces:55,mixed:11,menus:11,repeatedUploads:0,maxColdUploads:Math.max(...checks.flatMap(x=>[x.sameCold,x.mixCold]))}));
  await p.close();
 }
 }finally{await browser.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
