const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
const key='actor-archer-starter-bow-a';
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 const browser=await chromium.launch(launchOptions);
 try{
  const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(process.env.AURALIS_URL||host.url);
  await p.getByRole('button',{name:'Продолжить',exact:true}).tap();
  await p.getByRole('button',{name:'Создать персонажа',exact:true}).first().tap();
  await p.locator('.class-card:has(.hero-archer)').tap();await p.locator('input').fill('ShortbowQA');
  await p.getByRole('button',{name:'Начать приключение',exact:true}).tap();
  const ready=k=>Auralis.game.scene.getScene('world').rig?.paintedActive&&Auralis.game.textures.exists(k);
  await p.waitForFunction(ready,key,{timeout:35000});
  const result=await p.evaluate(async key=>{
   const s=Auralis.game.scene.getScene('world'),p=s.rig.painted,l=p.layers;
   const {basicAttackMotion}=await import('/js/combat/attackChoreography.js');
   const {STARTER_BOW_ID,starterBowPose}=await import('/js/characters/animations/archerStarterBow.js');
   const results=[];
   s.hero.equipment.weapon={id:STARTER_BOW_ID,rarity:'common'};
   const angles=[['e',0],['se',Math.PI/4],['s',Math.PI/2],['sw',Math.PI*.75],['w',Math.PI],['nw',-Math.PI*.75],['n',-Math.PI/2],['ne',-Math.PI/4]];
   for(const [direction,angle] of angles){
    const test=(state,props)=>{
     p.update(state,angle,0,props);
     const f=l.starterBowArt,primary=l.weapon.primary;
     const expected=starterBowPose({direction,state,gait:p.archerGaitPace?{pace:p.archerGaitPace,phase:p.gaitPhase,originX:p.sprite.x}:null,anchors:l.anchors,scale:p.entry.scale,basic:props.basic});
     results.push({direction,state,frame:+f.frame.name,expected:expected.frame,visible:f.visible,tx:f.texture.key,xy:Math.abs(f.x-expected.grip.x)+Math.abs(f.y-expected.grip.y),sameLayer:f.parentContainer===primary.parentContainer,commands:primary.commandBuffer.length,string:expected.showString});
    };
    test('idle',{});
    test('run',{joystickMagnitude:.32,travelDistance:8});
    for(let i=0;i<5;i++)test('run',{joystickMagnitude:.97,travelDistance:6});
    for(const [i,impact] of [.63,.65,.70].entries())test('attack',{progress:.58,basic:basicAttackMotion('archer',i,.58,impact)});
   }
   s.hero.equipment.weapon={id:'weapon_archer_1',rarity:'common'};
   p.update('idle',0,0,{});
   const otherUnchanged=!l.starterBowArt.visible&&l.weapon.primary.commandBuffer.length>0;
   s.hero.equipment.weapon={id:STARTER_BOW_ID,rarity:'common'};
   const saved=s.save();
   return {results,otherUnchanged,saved};
  },key);
  assert.equal(result.results.length,80);
  assert.ok(result.otherUnchanged&&result.saved);
  for(const a of result.results){
   assert.ok(a.frame===a.expected&&a.visible&&a.tx===key&&a.xy<.001&&a.sameLayer,JSON.stringify(a));
   if(!a.string)assert.equal(a.commands,0);
  }
  await p.reload();
  await p.getByRole('button',{name:'Продолжить',exact:true}).tap();
  await p.locator('.slot-row').filter({hasText:'ShortbowQA'}).getByRole('button',{name:'Продолжить',exact:true}).tap();
  await p.waitForFunction(ready,key,{timeout:35000});
  await p.waitForFunction(()=>{const s=Auralis.game.scene.getScene('world');return s.hero.equipment.weapon?.id==='weapon_archer_0'&&s.rig.painted.layers.starterBowArt?.visible;});
  assert.deepEqual(errors,[]);
  console.log('PASS Android landscape: 80 Phaser poses, starter vs higher-tier item, equipped save and reload.');
 }finally{await browser.close();await host?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
