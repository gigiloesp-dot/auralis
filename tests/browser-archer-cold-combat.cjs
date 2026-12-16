const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {launchOptions,startServer}=require('./browserHarness.cjs');
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 const browser=await chromium.launch({...launchOptions,args:[...launchOptions.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}});
  const errors=[];p.on('pageerror',err=>errors.push(err.message));
  const root=process.env.AURALIS_URL||host.url;
  if(process.env.ARCHER_BASELINE)for(const name of ['ArcherTierEquipment.js','ArcherStarterWardrobe.js','CharacterEquipmentLayers.js']){
   const file='js/characters/'+name,body=require('node:child_process').execFileSync('git',['show','69ecced:'+file],{encoding:'utf8'});
   await p.route('**/'+file,r=>r.fulfill({contentType:'text/javascript',body}));
  }
  await p.goto(root);
  await p.locator('[data-menu-action=new]').tap();
  await p.locator('.class-card:has(.hero-archer)').tap();
  await p.locator('input').fill('ColdCombatQA');
  await p.locator('.menu-content>button.primary').tap();
  await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.rig?.paintedActive);
  await p.evaluate(()=>{
   const s=Auralis.game.scene.getScene('world'),h=s.hero;h.level=28;
   h.equipment={};
   for(const [slot,id] of Object.entries({chest:'chest_4',pants:'pants_4',weapon:'weapon_archer_5',ring:'ring_4',amulet:'amulet_4'}))h.equipment[slot]={id,rarity:'epic',quantity:1};
   if(!s.save())throw Error('save');
  });
  await p.reload();await p.locator('[data-menu-action=continue]').tap();
  await p.locator('.slot-row').filter({hasText:'ColdCombatQA'}).locator('button.primary').tap();
  await p.waitForFunction(()=>window.Auralis?.game.scene.getScene('world')?.rig?.paintedActive);
  const cdp=await p.context().newCDPSession(p);
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
  await p.evaluate(()=>{
   const s=Auralis.game.scene.getScene('world'),T=Phaser.Textures.TextureManager.prototype,configure=T.addImage,mon=s.monsters,hit=mon.hit;
   const o=window.coldCombat={added:0,hits:0,air:0,time:0},cl=s.rig.painted.wardrobe;
   T.addImage=function(key,...a){if(key.startsWith('archer-fit-'))o.added++;return configure.call(this,key,...a);};
   mon.hit=function(...v){o.hits++;return hit.apply(this,v);};
   const arm=s.rig.update;
   s.rig.update=function(...args){
    const t=performance.now(),ret=arm.apply(this,args);o.time=Math.max(o.time,performance.now()-t);
    if(args[2]?.active)o.air++;return ret;
   };
  });
  const button=await p.locator('#attack').boundingBox();
  const press=()=>cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:button.x+button.width/2,y:button.y+button.height/2,id:1}]});
  const release=()=>cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  // Cancel incidental candidate targeting for the air control only; the
  // second phase uses the real target search and projectile impact path.
  await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world');const m=s.monsters;window.pickCombat=m.basicAttackTarget;m.basicAttackTarget=()=>null;});
  await press();
  await p.waitForFunction(()=>coldCombat.air>=20,null,{timeout:10000});
  await release();
  const air=await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world');s.monsters.basicAttackTarget=window.pickCombat;return {...coldCombat};});
  assert.equal(air.hits,0);
  await p.evaluate(()=>{
   const s=Auralis.game.scene.getScene('world'),h=s.hero,system=s.monsters;
   const points=[...Array.from({length:8},(_,j)=>j)].map(j=>{
    const a=-(j+2)*Math.PI/4;return {x:h.x+Math.cos(a)*110,y:h.y+Math.sin(a)*110};
   });
   const point=points.find(p=>s.world.isWalkable(p.x,p.y)&&system.sight(h,p,5));
   if(!point)throw Error('No visible open target point');
   const m=system.spawn({...point,id:'archer-cold-combat-fixture',type:'forestWolf',level:4});
   m.hp=m.maxHp=50000;m.rootUntil=1e8;
   if(!system.select(m))throw Error('Real target selection rejected');
   window.coldCombatTarget=m;
   coldCombat.time=0;
  });
  await press();
  await p.waitForFunction(()=>coldCombat.hits>=4,null,{timeout:18000});
  await release();
  const fought=await p.evaluate(()=>({...coldCombat,hp:coldCombatTarget.hp}));
  assert.ok(fought.hp<50000);
  if(!process.env.ARCHER_BASELINE)assert.equal(fought.added,0,JSON.stringify({air,fought}));
  assert.deepEqual(errors,[]);
  console.log('PASS attack air + real wolf after cold save load; sampled at 4x CPU throttle',JSON.stringify({air,fought}));
 }finally{await browser.close();await host?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
