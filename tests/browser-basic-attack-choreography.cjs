const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
const classes=['warrior','archer','mage','paladin','assassin','cannoneer'];
const id='forest-starter-wolf-0';
async function run(){
 const host=process.env.AURALIS_URL?null:await startServer();
 let browser;
 try{
  browser=await chromium.launch(launchOptions);
  for(const classId of classes.filter(id=>!process.env.AURALIS_CLASS||process.env.AURALIS_CLASS.split(',').includes(id))){
   const context=await browser.newContext({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}});
   try{
    const p=await context.newPage(),errors=[];
    p.on('pageerror',e=>{errors.push(e.stack||e.message);console.error(classId,e.stack||e.message);});
    await p.goto(process.env.AURALIS_URL||host.url);
    await p.getByRole('button',{name:'Продолжить',exact:true}).tap();
    await p.getByRole('button',{name:'Создать персонажа',exact:true}).first().tap();
    await p.locator('.class-card:has(.hero-'+classId+')').tap();
    await p.locator('input').fill('Choreography'+classId);
    await p.getByRole('button',{name:'Начать приключение',exact:true}).tap();
    await p.waitForFunction(()=>Auralis.game.scene.getScene('world').rig?.paintedActive);
    await p.evaluate(async({classId,id})=>{
     const s=Auralis.game.scene.getScene('world'),h=s.hero,{ITEM_DEFS}=await import('/js/equipment/items.js');
     const {combatSpec}=await import('/js/combat/skillRuntime.js'),{BASIC_ATTACK_REPERTOIRE}=await import('/js/combat/attackChoreography.js');
     const {screenDirection}=await import('/js/world/projection.js');
     const weapon='weapon_'+classId+'_0',def=ITEM_DEFS[weapon];
     if(!def)throw Error('Missing starter weapon for '+classId);
     const shield=classId==='paladin'&&'shield_1';
     h.equipment={weapon:{id:weapon,rarity:'common'},chest:{id:'leatherVest',rarity:'common'},pants:{id:'leatherPants',rarity:'common'},boots:{id:'leatherBoots',rarity:'common'},...(shield?{shield:{id:shield,rarity:'common'}}:{})};
     s.world.load({region:'forest',x:1330,y:1240});h.hp=h.maxHp=100000;
     const m=s.monsters.monsters.find(m=>m.id===id);if(!m)throw Error('Missing real wolf fixture');
     for(const d of s.monsters.stream.descriptors){const key=s.monsters.stateKey(d);if(d.id!==id)h.worldState.monsters[key]={deadUntil:Date.now()+3600000,killedAt:Date.now()};}
     for(const a of s.monsters.monsters)if(a!==m){a.alive=false;a.respawnAt=Date.now()+3600000;s.monsters.setMonsterVisible(a,false);}
     const options=[];
     const dir=screenDirection(1,0),range=combatSpec(classId).range;
     const walk=(x,y)=>s.world.isWalkable(x,y);
     for(const oy of [0,20,-20,40,-40,70,-70])for(const ox of [0,20,40,-20,-40,90]){
      const x=1330+ox,y=1240+oy,tx=x+Math.min(range*.6,120),ty=y;
      let course=true;
      for(let d=0;d<=38;d+=2)if(!walk(x+dir.x*d,y+dir.y*d)||!s.monsters.sight({x:x+dir.x*d,y:y+dir.y*d},{x:tx,y:ty})){course=false;break;}
      if(course&&walk(tx,ty))options.push({x,y,tx,ty});
     }
     if(!options.length)throw Error('Could not set a collision-clear two-finger test lane');
     const q=options[0];
     h.x=q.x;h.y=q.y;h.speed=28;Object.assign(m,{x:q.tx,y:q.ty,homeX:q.tx,homeY:q.ty,maxHp:50000,hp:50000,alive:true,returning:false});
     m.kind={...m.kind,speed:0,attack:0,detection:0};m.attack=0;
     s.monsters.setMonsterVisible(m,true);
     // Keep a stationary, durable live target. Focus prevents misses, and
     // deterministic damage rolls are scoped below: Phaser also uses the
     // browser RNG for independent text texture IDs.
     s.monsters.buffs.focus=Infinity;
     const p=s.project(h.x,h.y);s.body.setPosition(p.x,p.y);s.cameras.main.centerOn(p.x,p.y);
     s.monsters.update(s.playNow,0);
     if(!s.monsters.basicAttackTarget(s.playNow))throw Error('No viable basic target for '+classId);
     if(classId==='assassin'){
      const {assassinComboPose,ASSASSIN_ELF_COMBO_KEY}=await import('/js/characters/animations/assassinElfCombo.js');
      const {basicAttackMotion}=await import('/js/combat/attackChoreography.js');
      const a=s.rig.painted,equipment=h.equipment;
      for(const [d,dir] of ['e','se','s','sw','w','nw','n','ne'].entries())for(let j=0;j<3;j++){
       const angle=d*Math.PI/4,basic=basicAttackMotion(classId,j,[.63,.65,.70][j],[.63,.65,.70][j]);
       const expected=assassinComboPose(dir,basic);
       a.update('attack',angle,0,{basic,progress:basic.progress});
       if(a.sprite.texture.key!==ASSASSIN_ELF_COMBO_KEY||a.currentFrame!==expected.frame||a.sprite.rotation!==0)
        throw Error('Wrong painted assassin frame: '+dir+'/'+j);
       const {primary,secondary}=a.layers.weapon;
       for(const [hand,w] of [primary,secondary].entries()){
        const point=expected.anchors[hand?'leftHand':'rightHand'];
        if(Math.hypot(w.x-point.x*a.entry.scale,w.y-point.y*a.entry.scale)>.001||
         Math.abs(w.rotation-expected.daggerAngles[hand])>.001||!w.commandBuffer.length)
         throw Error('Dagger missed its fist: '+dir+'/'+j+'/'+hand);
       }
       if(j===2){
        h.equipment={...equipment,weapon:null};
        a.update('attack',angle,0,{basic,progress:basic.progress});
        if(a.layers.hasWeapon||primary.commandBuffer.length||secondary.commandBuffer.length)
         throw Error('Unequipped daggers still rendered: '+dir);
        h.equipment=equipment;
       }
      }
      a.update('idle',0,0);
     }
     window.testAttacks={moves:BASIC_ATTACK_REPERTOIRE[classId].map(m=>m.id),observations:[],rolls:[]};
     if(classId==='cannoneer'){
      const launch=s.monsters.launch?.bind(s.monsters);
      // A regular class attack should launch once from the animated muzzle.
      if(launch)s.monsters.launch=(...args)=>{
       const tip=s.rig.weaponMuzzleScreen(),before=s.monsters.projectiles.length,ok=launch(...args);
       if(ok&&s.monsters.projectiles.length>before){
        const p=s.monsters.projectiles.at(-1),q=s.project(p.x,p.y);
        if(Math.hypot(q.x+p.visualOffset.x-tip.x,q.y-18+p.visualOffset.y-tip.y)>.01)
         throw Error('Cannon projectile separates from painted muzzle');
       }
       return ok;
      };
     }
     const damage=s.monsters.damage.bind(s.monsters);
     s.monsters.damage=(...args)=>{
      const random=Math.random;let roll;
      try{Math.random=()=>.99;roll=damage(...args);}
      finally{Math.random=random;}
      if(args[0]!==.5)window.testAttacks.rolls.push({moving:s.heroMovedThisFrame,damage:roll.damage});
      return roll;
     };
     s.events.on('postupdate',()=>{
      const rig=s.rig,g=rig.basicEffects,seq=s.attackCycle.sequence;
      const sword=rig.painted?.swordsmanGreatsword;
      const verified=classId==='warrior'?sword?.move===((seq-1)%3)&&!g?.visible:sword==null&&g?.visible&&g.commandBuffer.length>4;
      if(rig.basicAttackMove&&verified&&seq>0&&!window.testAttacks.observations.find(row=>row.seq===seq)){
       window.testAttacks.observations.push({seq,move:rig.basicAttackMove,commands:g?.commandBuffer.length??0,painted:sword?.move??null});
      }
     });
    },{classId,id});
    const cdp=await context.newCDPSession(p),center=async selector=>{
     const b=await p.locator(selector).boundingBox();return {x:b.x+b.width/2,y:b.y+b.height/2,width:b.width};
    };
    const atk=await center('#attack'),joy=await center('#joy');
    const attack={id:2,x:atk.x,y:atk.y},stick={id:1,x:joy.x+joy.width*(classId==='archer'?.15:.026),y:joy.y};
    const length=await p.evaluate(()=>testAttacks.moves.length);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[attack]});
    const repeat=classId==='cannoneer'?3:['warrior','assassin'].includes(classId)?length+1:length;
    await p.waitForFunction(length=>{const s=Auralis.game.scene.getScene('world');return testAttacks.observations.length>=length&&s.attackCycle.impactDone&&testAttacks.rolls.length>=length;},repeat,{timeout:35000});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    const standing=await p.evaluate(()=>testAttacks);
    assert.deepEqual(standing.observations.slice(0,length).map(r=>r.move),standing.moves);
    if(['warrior','assassin'].includes(classId)){
     assert.equal(length,3);
     assert.equal(standing.observations[3].move,standing.moves[0]);
     assert.equal(standing.rolls.slice(0,repeat).length,repeat);
     assert.ok(standing.rolls.slice(0,repeat).every(r=>r.damage===standing.rolls[0].damage));
    }
    if(classId==='cannoneer')assert.deepEqual(standing.observations.slice(0,3).map(r=>r.move),Array(3).fill('cannon-braced'));
    if(classId==='warrior')assert.deepEqual(standing.observations.slice(0,4).map(r=>r.painted),[0,1,2,0]);
    else assert.ok(standing.observations.every(r=>r.commands>4));
    assert.ok(standing.rolls.slice(0,length).every(r=>!r.moving));
    await p.waitForFunction(()=>!Auralis.game.scene.getScene('world').rig.basicAttackMove);
    const origin=await p.evaluate(()=>{const s=Auralis.game.scene.getScene('world');return {x:s.hero.x,y:s.hero.y,rolls:testAttacks.rolls.length,hp:s.monsters.basicAttackTarget(s.playNow).hp,stun:s.monsters.basicAttackTarget(s.playNow).stunUntil||0};});
    if(classId==='paladin')assert.ok(origin.stun>0,'Paladin third contact still causes actual shield stun');
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[stick]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[stick,attack]});
    await p.waitForFunction(origin=>{
     const s=Auralis.game.scene.getScene('world'),h=s.hero,m=s.monsters.basicAttackTarget(s.playNow);
     return testAttacks.rolls.length>origin.rolls&&testAttacks.rolls.at(-1).moving&&m?.hp<origin.hp&&Math.hypot(h.x-origin.x,h.y-origin.y)>2&&s.controls.pointerId!==null&&s.controls.attackPointerId!==null;
    },origin,{timeout:10000});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    const moving=await p.evaluate(origin=>testAttacks.rolls.slice(origin.rolls),origin);
    const multiplier={archer:.8,mage:.7}[classId]||1;
    const standard=standing.rolls[0].damage;
    assert.ok(Math.abs(moving[0].damage-standard*multiplier)<=1,classId+' damage '+JSON.stringify({moving,standing:standard,multiplier}));
    assert.deepEqual(errors,[]);
    console.log('PASS',classId,length+' rendered basic attacks, actual two-finger damage while moving, damage multiplier '+multiplier);
   }finally{await context.close();}
  }
 }finally{if(browser)await browser.close();await host?.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
