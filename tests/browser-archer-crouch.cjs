const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const {startServer,launchOptions}=require('./browserHarness.cjs');
const newTexture='actor-archer-crouch-shot';
(async()=>{
 const host=process.env.AURALIS_URL?null:await startServer();
 const browser=await chromium.launch(launchOptions);
 try{
  const p=await browser.newPage({...devices['Pixel 7'],viewport:{width:844,height:390},screen:{width:844,height:390}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(process.env.AURALIS_URL||host.url);
  await p.getByRole('button',{name:'Продолжить',exact:true}).tap();
  await p.getByRole('button',{name:'Создать персонажа',exact:true}).first().tap();
  await p.locator('.class-card:has(.hero-archer)').tap();await p.locator('input').fill('CrouchQA');
  await p.getByRole('button',{name:'Начать приключение',exact:true}).tap();
  await p.waitForFunction(k=>Auralis.game.scene.getScene('world').rig?.paintedActive&&Auralis.game.textures.exists(k),newTexture,{timeout:35000});
  const cdp=await p.context().newCDPSession(p);
  const a=await p.locator('#attack').boundingBox(),j=await p.locator('#joy').boundingBox();
  const fire={id:2,x:a.x+a.width/2,y:a.y+a.height/2};
  const move={id:1,x:j.x+j.width*.5+j.width*.195,y:j.y+j.height*.5};
  await p.evaluate(async()=>{
   const s=Auralis.game.scene.getScene('world'),r=s.rig,p=r.painted;
   window.shots=[];
   s.hero.equipment.weapon={id:'weapon_archer_0',rarity:'common'};
   s.monsters.basicAttackTarget=()=>null; // leave normal controls and animation running; this fixture isolates air shots
   s.monsters.buffs.guard=Infinity;
   const update=p.update.bind(p);
   p.update=(state,angle,dt,props)=>{
    update(state,angle,dt,props);
    if(state==='attack'){
     const b=props.basic,c=b?.crouch;
     window.shots.push({dt,p:b.progress,seq:s.attackCycle.sequence,id:b.move.id,tx:p.sprite.texture.key,frame:c?.frame??null,draw:c?.draw??null,arrow:c?.hasArrow??null,impact:b.impact,moving:s.heroMovedThisFrame,bow:p.layers.hasWeapon});
    }
   };
  });
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[fire]});
  await p.waitForFunction(()=>window.shots.some(s=>s.seq===3&&s.p>.82),undefined,{timeout:12000});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  let rows=await p.evaluate(()=>window.shots.slice());
  const distills=(r)=>Array.from(new Map(r.map(x=>[x.seq,x.id])));
  assert.deepEqual(distills(rows).slice(0,3),[[1,'bow-long-draw'],[2,'bow-crouch-shot'],[3,'bow-long-draw']]);
  assert.ok(rows.filter(r=>r.seq===1||r.seq===3).every(r=>r.tx==='actor-archer-base'));
  const crouch=rows.filter(r=>r.seq===2);
  assert.ok(crouch.length>15&&crouch.every(r=>r.tx===newTexture&&r.bow));
  assert.ok(crouch.some(r=>r.frame===2&&r.draw===0&&!r.arrow));
  assert.ok(crouch.some(r=>r.frame===3&&r.draw>.25&&r.arrow));
  assert.ok(crouch.some(r=>r.frame===3&&r.p>=r.impact&&r.draw===0&&!r.arrow));
  assert.ok(crouch.some(r=>r.p>.9&&r.frame<=1));
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[move]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[move,fire]});
  await p.waitForFunction(()=>window.shots.some(s=>s.seq>=4&&s.moving&&s.id==='bow-crouch-shot'&&s.p>.7),undefined,{timeout:12000});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  rows=await p.evaluate(()=>window.shots.slice());
  assert.deepEqual(distills(rows).slice(0,4),[[1,'bow-long-draw'],[2,'bow-crouch-shot'],[3,'bow-long-draw'],[4,'bow-crouch-shot']]);
  await p.waitForFunction(()=>{const s=Auralis.game.scene.getScene('world');return s.rig.animationState==='idle'&&s.rig.painted.sprite.texture.key==='actor-archer-base';});
  assert.deepEqual(errors,[]);
  console.log('PASS on Android touch: standing / crouch / standing / moving crouch; low before draw, one release, rise and idle');
 }finally{await browser.close();await host?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
