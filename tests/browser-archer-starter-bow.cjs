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
   const {STARTER_BOW_ID,ARCHER_BOW_LIMB_LENGTH}=await import('/js/characters/animations/archerStarterBow.js');
   const {archerStarterBowData}=await import('/js/characters/animations/archerStarterBowData.js');
   const angles=[['e',0],['se',Math.PI/4],['s',Math.PI/2],['sw',Math.PI*.75],['w',Math.PI],['nw',-Math.PI*.75],['n',-Math.PI/2],['ne',-Math.PI/4]];
   let samples=0;
   for(let tier=0;tier<=11;tier++){
    s.hero.equipment.weapon={id:'weapon_archer_'+tier,rarity:'common'};
    let atlas=null;
    for(const [direction,angle] of angles){
     const test=(state,props)=>{
      p.update(state,angle,.016,props);
      const f=l.starterBowArt,primary=l.weapon.primary,bow=l.refinementBow;
      const hand=l.anchors[state==='attack'?'leftHand':'rightHand'];
      if(!bow||!f.visible||f.x!==hand.x||f.y!==hand.y||f.parentContainer!==primary.parentContainer)throw Error('Grip or depth mismatch '+tier+'/'+direction+'/'+state);
      if(Math.abs(f.scaleX-bow.scaleX)+Math.abs(f.scaleY-bow.scaleY)+Math.abs(Math.sin((f.rotation-bow.rotation)/2))>1e-6)throw Error('Bow pose lost length or angle '+JSON.stringify([tier,direction,state,f.scaleX,f.scaleY,f.rotation,bow.scaleX,bow.scaleY,bow.rotation]));
      if(tier===0&&f.texture.key!==key)throw Error('Starter art replaced');
      if(tier>0){
       atlas??=f.texture.key;
       if(f.texture.key!==atlas||!atlas.startsWith('archer-fit-bow-atlas-'))throw Error('Tier art was regenerated rather than reused');
      }
      const thickness=state==='attack'?1:.82;
      const base=state==='attack'?archerStarterBowData[direction].tips[10]:archerStarterBowData[bow.frame===88?'e':'w'].tips[0];
      const factor=state==='attack'?(Math.abs(base[2]-base[0])>Math.abs(base[3]-base[1])?1:ARCHER_BOW_LIMB_LENGTH):thickness;
      if(Math.abs(bow.tips[0][1]-(base[1]*p.entry.scale*factor))>1e-5)throw Error('Limb or string misaligned '+direction+'/'+state);
      if(bow.carry&&(bow.tips[0][1]>=0||bow.tips[1][1]>=0))throw Error('Bowstring flipped below hand');
      samples++;
     };
     test('idle',{});
     test('run',{joystickMagnitude:.32,travelDistance:8});
     test('run',{joystickMagnitude:.97,travelDistance:6});
     for(const [i,impact] of [.63,.65,.70].entries())test('attack',{progress:.58,basic:basicAttackMotion('archer',i,.58,impact)});
    }
   }
   s.hero.equipment.weapon={id:STARTER_BOW_ID,rarity:'common'};
   return {samples,saved:s.save()};
  },key);
  assert.equal(result.samples,576);
  assert.ok(result.saved);
  await p.reload();
  await p.getByRole('button',{name:'Продолжить',exact:true}).tap();
  await p.locator('.slot-row').filter({hasText:'ShortbowQA'}).getByRole('button',{name:'Продолжить',exact:true}).tap();
  await p.waitForFunction(ready,key,{timeout:35000});
  await p.waitForFunction(()=>{const s=Auralis.game.scene.getScene('world');return s.hero.equipment.weapon?.id==='weapon_archer_0'&&s.rig.painted.layers.starterBowArt?.visible;});
  assert.deepEqual(errors,[]);
  console.log('PASS Android landscape: 576 Phaser poses, all 12 bow looks and exact grip, equipped save and reload.');
 }finally{await browser.close();await host?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
